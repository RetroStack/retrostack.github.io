import { copperLayers, expandLayers, isCopperLayer, parseLayerTable } from "@/tools/schematics/lib/kicad/board/boardLayers";
import type { Board, BoardNet, Dimension, Track, Via, Zone } from "@/tools/schematics/lib/kicad/board/boardTypes";
import { parseBoardShape, parseBoardText, type NetResolver } from "@/tools/schematics/lib/kicad/board/parseBoardShapes";
import { parseFootprint, parseUnusedLayers, type FootprintContext } from "@/tools/schematics/lib/kicad/board/parseFootprint";
import { parsePaper, parsePts, parseTitleBlock, parseUuid, parseXY } from "@/tools/schematics/lib/kicad/common/parseCommon";
import { parseSexpr, SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

/** Tokens without drawable content for a read-only viewer. */
const IGNORED_TOKENS = new Set([
  "version",
  "generator",
  "generator_version",
  "host",
  "general",
  "paper",
  "page",
  "title_block",
  "layers",
  "setup",
  "net",
  "net_class",
  "property",
  "group",
  "generated",
  "embedded_fonts",
  "embedded_files",
]);

/** Net table that also registers names first seen on items (KiCad 10 writes no codes). */
export function createBoardNets(root: SNode): { nets: BoardNet[]; resolver: NetResolver } {
  const nets: BoardNet[] = [{ name: "" }];
  const byCode = new Map<number, number>([[0, 0]]);
  const byName = new Map<string, number>([["", 0]]);
  for (const node of root.children("net")) {
    const code = node.num(0);
    const name = node.str(1) ?? "";
    if (code === 0 || name === "") continue;
    let index = byName.get(name);
    if (index === undefined) {
      index = nets.length;
      nets.push(code === undefined ? { name } : { code, name });
      byName.set(name, index);
    }
    if (code !== undefined) byCode.set(code, index);
  }
  const resolver: NetResolver = {
    resolve(node) {
      if (!node) return 0;
      const first = node.atom(0);
      const second = node.atom(1);
      const name = typeof second === "string" ? second : typeof first === "string" ? first : undefined;
      if (name !== undefined) {
        const known = byName.get(name);
        if (known !== undefined) return known;
        if (name === "") return 0;
        nets.push({ name });
        byName.set(name, nets.length - 1);
        return nets.length - 1;
      }
      return typeof first === "number" ? (byCode.get(first) ?? 0) : 0;
    },
  };
  return { nets, resolver };
}

function parseTrack(node: SNode, nets: NetResolver): Track | undefined {
  const start = parseXY(node.child("start"));
  const end = parseXY(node.child("end"));
  if (!start || !end) return undefined;
  const layer = node.childStr("layer") ?? node.child("layers")?.atoms().map(String).find(isCopperLayer) ?? "";
  if (!isCopperLayer(layer)) return undefined;
  const track: Track = {
    kind: node.head === "arc" ? "arc" : "segment",
    start,
    end,
    width: node.childNum("width") ?? 0.25,
    layer,
    net: nets.resolve(node.child("net")),
  };
  if (track.kind === "arc") {
    const mid = parseXY(node.child("mid"));
    if (!mid) return undefined;
    track.mid = mid;
  }
  const uuid = parseUuid(node);
  if (uuid) track.uuid = uuid;
  return track;
}

function parseVia(node: SNode, nets: NetResolver): Via | undefined {
  const at = parseXY(node.child("at"));
  if (!at) return undefined;
  const layers = node.child("layers")?.atoms().map(String) ?? ["F.Cu", "B.Cu"];
  const via: Via = {
    at,
    size: node.childNum("size") ?? 0.8,
    drill: node.childNum("drill") ?? 0.4,
    layers: [layers[0] ?? "F.Cu", layers[layers.length - 1] ?? "B.Cu"],
    viaType: node.hasAtom("micro") ? "micro" : node.hasAtom("blind") || node.hasAtom("buried") ? "blind" : "through",
    net: nets.resolve(node.child("net")),
  };
  if (node.flag("free")) via.free = true;
  const unusedLayers = parseUnusedLayers(node);
  if (unusedLayers) via.unusedLayers = unusedLayers;
  const uuid = parseUuid(node);
  if (uuid) via.uuid = uuid;
  return via;
}

export function parseZone(node: SNode, nets: NetResolver, copper: string[]): Zone {
  const netName = node.childStr("net_name");
  const net = netName !== undefined ? nets.resolve(new SNode("net", [netName])) : nets.resolve(node.child("net"));
  const layerNames = node.child("layers")?.atoms().map(String) ?? [node.childStr("layer") ?? ""];
  const layers = expandLayers(layerNames, copper);
  const hatch = node.child("hatch");
  const hatchStyle = hatch?.str(0);
  const zone: Zone = {
    net,
    netName: netName ?? "",
    layers,
    hatch: {
      style: hatchStyle === "full" || hatchStyle === "none" ? hatchStyle : "edge",
      pitch: hatch?.num(1) ?? 0.508,
    },
    keepout: node.child("keepout") !== undefined,
    outline: node.children("polygon").map((polygon) => parsePts(polygon.child("pts"))).filter((ring) => ring.length >= 3),
    fills: node.children("filled_polygon").flatMap((fill) => {
      const points = parsePts(fill.child("pts"));
      return points.length >= 3 ? [{ layer: fill.childStr("layer") ?? layers[0] ?? "", points }] : [];
    }),
  };
  const name = node.childStr("name");
  if (name) zone.name = name;
  const priority = node.childNum("priority");
  if (priority !== undefined) zone.priority = priority;
  const filledThickness = node.childStr("filled_areas_thickness");
  if (filledThickness !== "no" && zone.fills.length > 0) zone.fillOutlineWidth = node.childNum("min_thickness") ?? 0.25;
  const uuid = parseUuid(node);
  if (uuid) zone.uuid = uuid;
  return zone;
}

function parseDimension(node: SNode): Dimension | undefined {
  const points = parsePts(node.child("pts"));
  if (points.length < 2) return undefined;
  const style = node.child("style");
  const textNode = node.child("gr_text");
  const text = textNode ? parseBoardText(textNode, false) : undefined;
  const dimension: Dimension = {
    kind: node.childStr("type") ?? "aligned",
    layer: node.childStr("layer") ?? "",
    points,
    width: style?.childNum("thickness") ?? 0.1,
  };
  const height = node.childNum("height");
  if (height !== undefined) dimension.height = height;
  const orientation = node.childNum("orientation");
  if (orientation !== undefined) dimension.orientation = orientation === 1 ? "vertical" : "horizontal";
  if (text) dimension.text = text;
  const arrowLength = style?.childNum("arrow_length");
  if (arrowLength !== undefined) dimension.arrowLength = arrowLength;
  const extensionHeight = style?.childNum("extension_height");
  if (extensionHeight !== undefined) dimension.extensionHeight = extensionHeight;
  const extensionOffset = style?.childNum("extension_offset");
  if (extensionOffset !== undefined) dimension.extensionOffset = extensionOffset;
  const uuid = parseUuid(node);
  if (uuid) dimension.uuid = uuid;
  return dimension;
}

/** Parses a `.kicad_pcb` file. */
export function parseBoard(text: string, file?: string): Board {
  const root = parseSexpr(text);
  // By its name, as a schematic that is not one is refused: where the caller knows it.
  if (root.head !== "kicad_pcb") throw new Error(file ? `${file}: not a KiCad board (found '${root.head}')` : `Not a KiCad board (found '${root.head}')`);
  const layers = parseLayerTable(root.child("layers"));
  const copper = copperLayers(layers);
  const { nets, resolver } = createBoardNets(root);
  const setup = root.child("setup");
  const board: Board = {
    version: root.childNum("version") ?? 0,
    generator: root.childStr("generator"),
    generatorVersion: root.childStr("generator_version"),
    thickness: root.child("general")?.childNum("thickness") ?? 1.6,
    setup: {
      padToMaskClearance: setup?.childNum("pad_to_mask_clearance") ?? 0,
      solderMaskMinWidth: setup?.childNum("solder_mask_min_width") ?? 0,
      padToPasteClearance: setup?.childNum("pad_to_paste_clearance") ?? 0,
      padToPasteClearanceRatio: setup?.childNum("pad_to_paste_clearance_ratio") ?? 0,
    },
    paper: parsePaper(root.child("paper") ?? root.child("page")),
    titleBlock: parseTitleBlock(root.child("title_block")),
    layers,
    nets,
    footprints: [],
    tracks: [],
    vias: [],
    zones: [],
    graphics: [],
    texts: [],
    dimensions: [],
    skipped: {},
  };
  const ctx: FootprintContext = { nets: resolver, copper, parseZone: (node) => parseZone(node, resolver, copper) };
  const skip = (token: string) => {
    board.skipped[token] = (board.skipped[token] ?? 0) + 1;
  };

  for (const node of root.children()) {
    switch (node.head) {
      case "footprint":
      case "module": {
        const footprint = parseFootprint(node, ctx);
        if (footprint) board.footprints.push(footprint);
        break;
      }
      case "segment":
      case "arc": {
        const track = parseTrack(node, resolver);
        if (track) board.tracks.push(track);
        else skip(node.head);
        break;
      }
      case "via": {
        const via = parseVia(node, resolver);
        if (via) board.vias.push(via);
        break;
      }
      case "zone":
        board.zones.push(parseZone(node, resolver, copper));
        break;
      case "gr_text": {
        const text = parseBoardText(node, false);
        if (text) board.texts.push(text);
        break;
      }
      case "dimension": {
        const dimension = parseDimension(node);
        if (dimension) board.dimensions.push(dimension);
        break;
      }
      default: {
        const shape = parseBoardShape(node, resolver);
        if (shape) board.graphics.push(shape);
        else if (!IGNORED_TOKENS.has(node.head)) skip(node.head);
      }
    }
  }
  return board;
}
