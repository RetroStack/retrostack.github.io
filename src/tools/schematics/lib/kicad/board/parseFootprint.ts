import { expandLayers } from "@/tools/schematics/lib/kicad/board/boardLayers";
import type { BoardShape, ChamferCorner, Footprint, Pad, PadShape, PadType, UnusedLayerRemoval, Zone } from "@/tools/schematics/lib/kicad/board/boardTypes";
import { parseBoardShape, parseBoardText, type NetResolver } from "@/tools/schematics/lib/kicad/board/parseBoardShapes";
import { parseUuid, parseXY } from "@/tools/schematics/lib/kicad/common/parseCommon";
import { SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

const PAD_TYPES = new Set<PadType>(["thru_hole", "smd", "connect", "np_thru_hole"]);
const PAD_SHAPES = new Set<PadShape>(["circle", "rect", "oval", "trapezoid", "roundrect", "custom"]);
const CHAMFER_CORNERS = new Set<ChamferCorner>(["top_left", "top_right", "bottom_left", "bottom_right"]);

export interface FootprintContext {
  nets: NetResolver;
  copper: string[];
  parseZone?: (node: SNode) => Zone | undefined;
}

function parseDrill(node: SNode | undefined): Pad["drill"] {
  if (!node) return undefined;
  const oval = node.hasAtom("oval");
  const numbers = node.atoms().filter((a): a is number => typeof a === "number");
  const offset = parseXY(node.child("offset"));
  if (numbers.length === 0) return undefined;
  const d1 = numbers[0]!;
  const d2 = oval ? (numbers[1] ?? d1) : d1;
  const drill: NonNullable<Pad["drill"]> = { oval, size: [d1, d2] };
  if (offset && (offset[0] !== 0 || offset[1] !== 0)) drill.offset = offset;
  return drill;
}

/** `(remove_unused_layers yes)` with `keep_end_layers` and `zone_layer_connections`, shared by pads and vias. */
export function parseUnusedLayers(node: SNode): UnusedLayerRemoval | undefined {
  if (node.flag("remove_unused_layers") !== true) return undefined;
  return {
    keepEndLayers: node.flag("keep_end_layers") === true,
    zoneLayers: node.child("zone_layer_connections")?.atoms().map(String) ?? [],
  };
}

export function parsePad(node: SNode, ctx: FootprintContext): Pad | undefined {
  const atNode = node.child("at");
  const at = parseXY(atNode);
  const size = parseXY(node.child("size"));
  if (!at || !size) return undefined;
  const rawType = node.atom(1) as PadType;
  const rawShape = node.atom(2) as PadShape;
  const chamfer = (node.child("chamfer")?.atoms() ?? []).filter((c): c is ChamferCorner => CHAMFER_CORNERS.has(c as ChamferCorner));
  const chamferRatio = node.childNum("chamfer_ratio");
  let shape: PadShape = PAD_SHAPES.has(rawShape) ? rawShape : "rect";
  if (shape === "roundrect" && (chamfer.length > 0 || (chamferRatio ?? 0) > 0)) shape = "chamfered_rect";

  const pad: Pad = {
    number: node.str(0) ?? "",
    type: PAD_TYPES.has(rawType) ? rawType : "smd",
    shape,
    at,
    angle: atNode?.num(2) ?? 0,
    size,
    layers: expandLayers(node.child("layers")?.atoms().map(String) ?? [], ctx.copper),
    net: ctx.nets.resolve(node.child("net")),
  };
  const drill = parseDrill(node.child("drill"));
  if (drill) pad.drill = drill;
  const pinFunction = node.childStr("pinfunction");
  if (pinFunction) pad.pinFunction = pinFunction;
  const pinType = node.childStr("pintype");
  if (pinType) pad.pinType = pinType;
  const rratio = node.childNum("roundrect_rratio");
  if (shape === "roundrect" || shape === "chamfered_rect") pad.roundrectRatio = rratio ?? 0.25;
  if (shape === "chamfered_rect") {
    pad.chamferRatio = chamferRatio ?? 0.2;
    pad.chamfer = chamfer;
  }
  const delta = parseXY(node.child("rect_delta"));
  if (delta && (delta[0] !== 0 || delta[1] !== 0)) pad.rectDelta = delta;
  if (shape === "custom") {
    pad.customAnchor = node.child("options")?.childStr("anchor") === "rect" ? "rect" : "circle";
    pad.primitives = (node.child("primitives")?.children() ?? []).flatMap((p): BoardShape[] => {
      const primitive = parseBoardShape(p);
      return primitive ? [primitive] : [];
    });
  }
  const maskMargin = node.childNum("solder_mask_margin");
  if (maskMargin !== undefined) pad.solderMaskMargin = maskMargin;
  const pasteMargin = node.childNum("solder_paste_margin");
  if (pasteMargin !== undefined) pad.solderPasteMargin = pasteMargin;
  const pasteRatio = node.childNum("solder_paste_margin_ratio");
  if (pasteRatio !== undefined) pad.solderPasteMarginRatio = pasteRatio;
  const unusedLayers = parseUnusedLayers(node);
  if (unusedLayers && pad.type === "thru_hole") pad.unusedLayers = unusedLayers;
  const uuid = parseUuid(node);
  if (uuid) pad.uuid = uuid;
  return pad;
}

/** Parses `(footprint …)` (or legacy `(module …)`) with its texts, graphics, pads and zones. */
export function parseFootprint(node: SNode, ctx: FootprintContext): Footprint | undefined {
  const atNode = node.child("at");
  const at = parseXY(atNode);
  if (!at) return undefined;
  const footprint: Footprint = {
    uuid: parseUuid(node) ?? "",
    libId: node.str(0) ?? "",
    at,
    angle: atNode?.num(2) ?? 0,
    layer: node.childStr("layer") ?? "F.Cu",
    reference: "",
    value: "",
    attributes: node.child("attr")?.atoms().map(String) ?? [],
    properties: {},
    texts: [],
    graphics: [],
    pads: [],
    zones: [],
  };
  if (node.flag("locked")) footprint.locked = true;
  const path = node.childStr("path");
  if (path) footprint.path = path;
  const maskMargin = node.childNum("solder_mask_margin");
  if (maskMargin !== undefined) footprint.solderMaskMargin = maskMargin;
  const pasteMargin = node.childNum("solder_paste_margin");
  if (pasteMargin !== undefined) footprint.solderPasteMargin = pasteMargin;
  // Up to KiCad 7 a footprint's ratio was written as solder_paste_ratio; KiCad still reads both.
  const pasteRatio = node.childNum("solder_paste_margin_ratio") ?? node.childNum("solder_paste_ratio");
  if (pasteRatio !== undefined) footprint.solderPasteMarginRatio = pasteRatio;

  for (const child of node.children()) {
    switch (child.head) {
      case "property": {
        const name = child.str(0);
        const value = child.str(1) ?? "";
        if (!name) break;
        footprint.properties[name] = value;
        const text = parseBoardText(child, true);
        if (text) footprint.texts.push(text);
        break;
      }
      case "fp_text": {
        const text = parseBoardText(child, true);
        if (!text) break;
        footprint.texts.push(text);
        if (text.kind === "reference" && !footprint.properties.Reference) footprint.properties.Reference = text.text;
        if (text.kind === "value" && !footprint.properties.Value) footprint.properties.Value = text.text;
        break;
      }
      case "pad": {
        const pad = parsePad(child, ctx);
        if (pad) footprint.pads.push(pad);
        break;
      }
      case "zone": {
        const zone = ctx.parseZone?.(child);
        if (zone) footprint.zones.push(zone);
        break;
      }
      default: {
        const shape = parseBoardShape(child, ctx.nets);
        if (shape) footprint.graphics.push(shape);
      }
    }
  }
  footprint.reference = footprint.properties.Reference ?? "";
  footprint.value = footprint.properties.Value ?? "";
  const sheetName = node.childStr("sheetname") ?? footprint.properties.Sheetname;
  const sheetFile = node.childStr("sheetfile") ?? footprint.properties.Sheetfile;
  if (sheetName) footprint.sheetName = sheetName;
  if (sheetFile) footprint.sheetFile = sheetFile;
  return footprint;
}
