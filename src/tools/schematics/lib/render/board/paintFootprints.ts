import { isCopperLayer } from "@/tools/schematics/lib/kicad/board/boardLayers";
import type { Board, Footprint, Pad } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { boundsIntersect, inflateBounds, mergeBounds, pointsBounds, rotatePoint, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import { printableCharCount, unescapeKicadString, type VariableResolver } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { tessellateArc } from "@/tools/schematics/lib/kicad/common/parseCommon";
import { addBoardHit, batchNet, bitmapText, flashesOn, type BoardHit, type BoardPaintContext, type CopperLink } from "@/tools/schematics/lib/render/board/boardPaintContext";
import { HOLE_WALL_THICKNESS, netnameLayer, netnameRole, padLayer, PX_PER_MM } from "@/tools/schematics/lib/render/board/boardStyle";
import { displayNetName, MAX_LABEL_SIZE, paintZones } from "@/tools/schematics/lib/render/board/paintCopper";
import { paintBoardShape, paintBoardText } from "@/tools/schematics/lib/render/board/paintGraphics";
import { geometryTouches, padGeometry, padHole, type PadGeometry, type Slot } from "@/tools/schematics/lib/render/board/padGeometry";
import type { BatchStyle } from "@/tools/schematics/lib/render/core/displayList";

/** Non-copper layers KiCad draws pads on (`PAD::ViewGetLayers`). */
const PAD_TECH_LAYERS = new Set(["F.Mask", "B.Mask", "F.Paste", "B.Paste", "F.Adhes", "B.Adhes", "F.SilkS", "B.SilkS", "Dwgs.User", "Eco1.User", "Eco2.User"]);

/** `PAD::GetSolderMaskExpansion` (the pad's value, else its footprint's, else the board's), never shrinking below nothing. */
function maskMargin(board: Board, footprint: Footprint, pad: Pad): number {
  const margin = pad.solderMaskMargin ?? footprint.solderMaskMargin ?? board.setup.padToMaskClearance;
  return Math.max(margin, -Math.min(pad.size[0], pad.size[1]) / 2);
}

/** `PAD::GetSolderPasteMargin`: absolute plus relative margin per axis, each from the pad, else its footprint, else the board. */
function pasteMargin(board: Board, footprint: Footprint, pad: Pad): Vec2 {
  const margin = pad.solderPasteMargin ?? footprint.solderPasteMargin ?? board.setup.padToPasteClearance;
  const ratio = pad.solderPasteMarginRatio ?? footprint.solderPasteMarginRatio ?? board.setup.padToPasteClearanceRatio;
  const mx = margin + pad.size[0] * ratio;
  const my = margin + pad.size[1] * ratio;
  return pad.shape === "custom" ? [mx, my] : [Math.max(mx, -pad.size[0] / 2), Math.max(my, -pad.size[1] / 2)];
}

function layerMargin(board: Board, footprint: Footprint, pad: Pad, layer: string): Vec2 {
  if (layer.endsWith(".Mask")) return [maskMargin(board, footprint, pad), maskMargin(board, footprint, pad)];
  if (layer.endsWith(".Paste")) return pasteMargin(board, footprint, pad);
  return [0, 0];
}

/** `PAD::FlashLayer` for NPTH pads: no copper when the hole swallows the pad. */
function npthWithoutCopper(pad: Pad): boolean {
  if (!pad.drill || pad.drill.offset) return false;
  if (pad.shape === "circle" && !pad.drill.oval) return pad.drill.size[0] >= pad.size[0];
  if (pad.shape === "oval" && pad.drill.oval) return pad.drill.size[0] >= pad.size[0] && pad.drill.size[1] >= pad.size[1];
  return false;
}

function addGeometry(ctx: BoardPaintContext, style: BatchStyle, geometry: PadGeometry): void {
  for (const shape of geometry.fills) ctx.builder.fill(style, shape);
  for (const stroke of geometry.strokes) ctx.builder.stroke(style, stroke.width, { kind: "polyline", points: stroke.points, closed: stroke.closed });
}

function geometryBounds(geometry: PadGeometry): Bounds | undefined {
  let bounds: Bounds | undefined;
  for (const shape of geometry.fills) {
    const b = shape.kind === "circle" ? pointsBounds([[shape.center[0] - shape.radius, shape.center[1] - shape.radius], [shape.center[0] + shape.radius, shape.center[1] + shape.radius]]) : shape.kind === "polygon" ? pointsBounds(shape.rings.flat()) : undefined;
    if (b) bounds = mergeBounds(bounds, b);
  }
  for (const stroke of geometry.strokes) {
    const b = pointsBounds(stroke.points);
    if (b) bounds = mergeBounds(bounds, { minX: b.minX - stroke.width / 2, minY: b.minY - stroke.width / 2, maxX: b.maxX + stroke.width / 2, maxY: b.maxY + stroke.width / 2 });
  }
  return bounds;
}

function addSlot(ctx: BoardPaintContext, style: BatchStyle, slot: Slot, grow: number): void {
  const width = slot.width + 2 * grow;
  if (slot.a[0] === slot.b[0] && slot.a[1] === slot.b[1]) ctx.builder.fill(style, { kind: "circle", center: slot.a, radius: width / 2 });
  else ctx.builder.stroke(style, width, { kind: "polyline", points: [slot.a, slot.b] });
}

/** Where a pad's number and net name go, and in which colour (`PAD::ViewGetLayers`). */
function labelStyle(pad: Pad, copper: string[]): { layer: string; role: string } {
  if (copper.length > 1 || pad.type === "thru_hole") return { layer: "pad_netnames", role: "track_netnames" };
  const only = copper[0] ?? "F.Cu";
  if (only === "F.Cu") return { layer: "pad_fr_netnames", role: netnameRole(only) };
  if (only === "B.Cu") return { layer: "pad_bk_netnames", role: netnameRole(only) };
  return { layer: netnameLayer(only), role: netnameRole(only) };
}

/** Pad number and net name centred on the pad (`PCB_PAINTER::draw(PAD)` netname layer). */
function padLabels(ctx: BoardPaintContext, pad: Pad, bounds: Bounds, copper: string[]): void {
  const number = unescapeKicadString(pad.number);
  const shortName = ctx.board.nets[pad.net]?.name ?? "";
  const free = shortName.slice(shortName.lastIndexOf("/") + 1).startsWith("unconnected-(");
  let netname = displayNetName(shortName);
  if (free && (pad.pinType === "no_connect" || pad.pinType?.endsWith("+no_connect"))) netname = "x";
  else if (free && pad.pinType === "free") netname = "*";
  if (!netname && !number) return;
  const center: Vec2 = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2];
  let box: Vec2 = [bounds.maxX - bounds.minX, bounds.maxY - bounds.minY];
  const minBox = Math.min(box[0], box[1]);
  if (pad.shape !== "custom") {
    const limit = Math.min(pad.size[0], pad.size[1]) * 1.1;
    if (box[0] > limit && box[1] > limit) box = [limit, limit];
  }
  let size = box[1];
  let angle = 0;
  if (box[0] < box[1] * 0.95) {
    angle = 90;
    size = box[0];
    box = [box[1], box[0]];
  }
  size = Math.min(size, MAX_LABEL_SIZE);
  let netOffset = 0;
  let numberOffset = 0;
  if (netname && number) {
    size /= 2.5;
    netOffset = size / 1.4;
    numberOffset = size / 1.7;
  }
  const style = { ...labelStyle(pad, copper), net: batchNet(pad.net), minScale: (0.5 * PX_PER_MM) / minBox };
  const at = (y: number): Vec2 => {
    const [dx, dy] = rotatePoint([0, y], [0, 0], angle);
    return [center[0] + dx, center[1] + dy];
  };
  if (netname) {
    let tsize = Math.min((1.5 * box[0]) / Math.max(printableCharCount(netname) + 1, 5), size) * 0.85;
    if (pad.shape === "circle" || pad.shape === "oval") tsize *= 0.9;
    bitmapText(ctx, style, netname, at(Math.min(tsize * 1.4, netOffset)), [tsize * 0.9, tsize], (tsize * 0.9) / 6, angle);
  }
  if (number) {
    const tsize = Math.min(Math.min((1.5 * box[0]) / Math.max(printableCharCount(number), 3), size) * 0.85, size);
    bitmapText(ctx, style, number, at(-numberOffset), [tsize * 0.9, tsize], (tsize * 0.9) / 6, angle);
  }
}

function paintPad(ctx: BoardPaintContext, footprint: Footprint, pad: Pad, index: number, position: Vec2): void {
  const base = padGeometry(pad, position);
  const ends = [ctx.copper[0]!, ctx.copper[ctx.copper.length - 1]!];
  const copper = pad.layers.filter((l) => ctx.copper.includes(l));
  const extent = base && geometryBounds(base);
  const touches = (link: CopperLink) => {
    if (!base || !extent) return false;
    const reach = pointsBounds([link.a, link.b])!;
    return boundsIntersect(inflateBounds(reach, link.halfWidth), extent) && geometryTouches(base, link.a, link.b, link.halfWidth);
  };
  const flashed = copper.filter((l) => !base || flashesOn(ctx, pad, l, touches, ends, true));
  const net = copper.length > 0 ? batchNet(pad.net) : -1;
  const flashes = !(pad.type === "np_thru_hole" && npthWithoutCopper(pad));
  const hit: BoardHit = { kind: "pad", key: `pad:${footprint.uuid}/${index}`, net: copper.length > 0 ? pad.net : 0, layer: copper[0] ?? pad.layers[0] ?? "", ref: footprint.reference, pin: pad.number };
  for (const layer of pad.layers) {
    if (isCopperLayer(layer)) {
      if (flashes && flashed.includes(layer) && base) addGeometry(ctx, { layer: padLayer(layer), role: layer, net }, base);
    } else if (PAD_TECH_LAYERS.has(layer)) {
      const geometry = padGeometry(pad, position, layerMargin(ctx.board, footprint, pad, layer));
      if (geometry) addGeometry(ctx, { layer, role: layer, net }, geometry);
    }
  }
  const hole = padHole(pad, position);
  if (hole && pad.type === "np_thru_hole") {
    addSlot(ctx, { layer: "npth_holes", role: "npth_holes", net: -1 }, hole, 0);
  } else if (hole) {
    addSlot(ctx, { layer: "pad_holewalls", role: "pad_holewalls", net }, hole, Math.min(HOLE_WALL_THICKNESS, pad.size[0] / 2, pad.size[1] / 2));
    addSlot(ctx, { layer: "pad_platedholes", role: "pad_platedholes", net }, hole, 0);
  }
  let bounds = flashes ? extent : undefined;
  if (hole) bounds = mergeBounds(bounds, { minX: Math.min(hole.a[0], hole.b[0]) - hole.width / 2, minY: Math.min(hole.a[1], hole.b[1]) - hole.width / 2, maxX: Math.max(hole.a[0], hole.b[0]) + hole.width / 2, maxY: Math.max(hole.a[1], hole.b[1]) + hole.width / 2 });
  if (bounds && copper.length > 0) padLabels(ctx, pad, bounds, copper);
  for (const shape of base?.fills ?? []) {
    if (shape.kind !== "polyline") addBoardHit(ctx, hit, shape.kind === "circle" ? shape : { kind: "polygon", rings: shape.rings });
  }
  for (const stroke of base?.strokes ?? []) addBoardHit(ctx, hit, { kind: "polyline", points: stroke.points, width: stroke.width, closed: stroke.closed });
  if (!base && hole) addBoardHit(ctx, hit, { kind: "polyline", points: [hole.a, hole.b], width: hole.width });
}

/** `FOOTPRINT::ResolveTextVar` with the text's own layer for `${LAYER}`. */
export function footprintResolver(footprint: Footprint, layerName: string, board: VariableResolver): VariableResolver {
  const [library, ...name] = footprint.libId.split(":");
  const fixed: Record<string, string> = {
    LAYER: layerName,
    REFERENCE: footprint.reference,
    VALUE: footprint.value,
    FOOTPRINT_LIBRARY: name.length > 0 ? library! : "",
    FOOTPRINT_NAME: name.length > 0 ? name.join(":") : footprint.libId,
  };
  return (variable) => fixed[variable] ?? footprint.properties[variable] ?? board(variable);
}

/** Footprint graphics, zones, pads and texts; children are stored relative to the un-rotated footprint. */
/** Points spanning a footprint's graphics and pads, texts left out as in `FOOTPRINT::GetBoundingBox(false, false)`. */
function footprintPoints(footprint: Footprint, place: (p: Vec2) => Vec2): Vec2[] {
  const points: Vec2[] = [];
  for (const shape of footprint.graphics) {
    // A circle is the same circle however the footprint is turned: its box
    // is about its placed centre. The two corners of its own box were
    // turned instead, and at 45 degrees those lie on one horizontal line.
    if (shape.kind === "circle") {
      const [x, y] = place(shape.center);
      points.push([x - shape.radius, y - shape.radius], [x + shape.radius, y + shape.radius]);
    }
    else if (shape.kind === "poly" || shape.kind === "curve") points.push(...shape.points.map(place));
    // The arc as it is drawn, and not its three points alone
    else if (shape.kind === "arc") points.push(...tessellateArc(place(shape.start), place(shape.mid), place(shape.end), 0.01));
    else if (shape.kind === "rect") points.push(place(shape.start), place(shape.end), place([shape.start[0], shape.end[1]]), place([shape.end[0], shape.start[1]]));
    else points.push(place(shape.start), place(shape.end));
  }
  for (const pad of footprint.pads) {
    const r = Math.hypot(pad.size[0], pad.size[1]) / 2;
    const [x, y] = place(pad.at);
    points.push([x - r, y - r], [x + r, y + r]);
  }
  return points;
}

export function paintFootprint(ctx: BoardPaintContext, footprint: Footprint, layerName: (layer: string) => string, board: VariableResolver): void {
  const place = (p: Vec2): Vec2 => {
    const [x, y] = rotatePoint(p, [0, 0], footprint.angle);
    return [footprint.at[0] + x, footprint.at[1] + y];
  };
  for (const shape of footprint.graphics) paintBoardShape(ctx, shape, place);
  paintZones(ctx, footprint.zones, `${footprint.uuid}/`);
  footprint.pads.forEach((pad, i) => paintPad(ctx, footprint, pad, i, place(pad.at)));
  for (const text of footprint.texts) paintBoardText(ctx, text, place(text.at), footprintResolver(footprint, layerName(text.layer), board));
  const bounds = pointsBounds(footprintPoints(footprint, place));
  if (bounds) addBoardHit(ctx, { kind: "footprint", key: `fp:${footprint.uuid}`, net: 0, layer: footprint.layer, ref: footprint.reference }, { kind: "box", bounds });
}
