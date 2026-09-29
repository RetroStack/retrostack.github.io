import type { BoardShape, BoardText } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import type { StrokeType, Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { parseEffects, parsePts, parseStroke, parseUuid, parseXY } from "@/tools/schematics/lib/kicad/common/parseCommon";
import { SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

const DEFAULT_BOARD_TEXT_SIZE = 1.524;
const MIN_UNFILLED_WIDTH = 0.1;

/** Maps `(net N "name")`, `(net N)` and KiCad 10's `(net "name")` to an index into Board.nets. */
export interface NetResolver {
  resolve(node: SNode | undefined): number;
}

export function createNetResolver(byCode: Map<number, number>, byName: Map<string, number>): NetResolver {
  return {
    resolve(node) {
      if (!node) return 0;
      const first = node.atom(0);
      const name = node.atom(1);
      if (typeof name === "string" && byName.has(name)) return byName.get(name)!;
      if (typeof first === "number") return byCode.get(first) ?? 0;
      if (typeof first === "string") return byName.get(first) ?? 0;
      return 0;
    },
  };
}

const SHAPE_KINDS: Record<string, BoardShape["kind"]> = {
  line: "line",
  rect: "rect",
  circle: "circle",
  arc: "arc",
  poly: "poly",
  curve: "curve",
};

function readFill(node: SNode): boolean | undefined {
  const fill = node.child("fill");
  if (fill) {
    const value = fill.atom(0) ?? fill.childStr("type");
    return value === "solid" || value === "yes" || value === "true";
  }
  return node.hasAtom("fill") ? true : undefined;
}

function rotateAround(p: Vec2, c: Vec2, degrees: number): Vec2 {
  const a = (degrees * Math.PI) / 180;
  const [dx, dy] = [p[0] - c[0], p[1] - c[1]];
  return [c[0] + dx * Math.cos(a) - dy * Math.sin(a), c[1] + dx * Math.sin(a) + dy * Math.cos(a)];
}

/**
 * Parses `gr_*` / `fp_*` shapes (and custom pad primitives). Returns undefined for
 * non-shape tokens and for proxy primitives such as `gr_bbox`.
 */
export function parseBoardShape(node: SNode, nets?: NetResolver): BoardShape | undefined {
  const kind = SHAPE_KINDS[node.head.replace(/^(gr|fp)_/, "")];
  if (!kind || !/^(gr|fp)_/.test(node.head)) return undefined;
  const stroke = node.child("stroke");
  const width = stroke ? parseStroke(stroke).width : node.childNum("width") ?? 0;
  const strokeType: StrokeType = stroke ? parseStroke(stroke).type : "solid";
  const layer = node.childStr("layer") ?? node.child("layers")?.str(0) ?? "";
  const explicitFill = readFill(node);
  const fill =
    explicitFill ?? ((kind === "rect" || kind === "circle") && width === 0 ? true : kind === "poly" && layer !== "Edge.Cuts");
  const common = {
    width: !fill && width <= 0 ? MIN_UNFILLED_WIDTH : width,
    strokeType,
    layer,
    fill,
    ...(nets && node.child("net") ? { net: nets.resolve(node.child("net")) } : {}),
    ...(parseUuid(node) ? { uuid: parseUuid(node) } : {}),
  };
  switch (kind) {
    case "line":
    case "rect": {
      const start = parseXY(node.child("start"));
      const end = parseXY(node.child("end"));
      return start && end ? { kind, start, end, ...common } : undefined;
    }
    case "circle": {
      const center = parseXY(node.child("center"));
      const end = parseXY(node.child("end"));
      const radius = node.childNum("radius");
      if (!center || (!end && radius === undefined)) return undefined;
      return { kind, center, radius: radius ?? Math.hypot(end![0] - center[0], end![1] - center[1]), ...common };
    }
    case "arc": {
      const start = parseXY(node.child("start"));
      const mid = parseXY(node.child("mid"));
      const end = parseXY(node.child("end"));
      if (start && mid && end) return { kind, start, mid, end, ...common, fill: false };
      const angle = node.childNum("angle");
      if (start && end && angle !== undefined) {
        // Legacy form: start = centre, end = arc start, angle = sweep.
        return { kind, start: end, mid: rotateAround(end, start, angle / 2), end: rotateAround(end, start, angle), ...common, fill: false };
      }
      return undefined;
    }
    case "poly":
    case "curve": {
      const points = parsePts(node.child("pts"));
      return points.length >= 2 ? { kind, points, ...common, fill: kind === "curve" ? false : common.fill } : undefined;
    }
  }
}

function parseRenderCache(node: SNode | undefined): Vec2[][] | undefined {
  if (!node) return undefined;
  const rings: Vec2[][] = [];
  for (const polygon of node.children("polygon")) {
    for (const pts of polygon.children("pts")) {
      const ring = parsePts(pts);
      if (ring.length >= 3) rings.push(ring);
    }
  }
  return rings.length > 0 ? rings : undefined;
}

/**
 * Parses `fp_text`, footprint `property` fields and `gr_text`. Footprint texts
 * keep upright unless `(unlocked yes)` (or the legacy `unlocked` atom in `at`).
 */
export function parseBoardText(node: SNode, inFootprint: boolean): BoardText | undefined {
  const atNode = node.child("at");
  const at = parseXY(atNode);
  if (!at) return undefined;
  let kind: string;
  let text: string;
  if (node.head === "fp_text") {
    kind = node.str(0) ?? "user";
    text = node.str(1) ?? "";
  } else if (node.head === "property") {
    kind = node.str(0) ?? "";
    text = node.str(1) ?? "";
  } else {
    kind = "text";
    text = node.str(0) ?? "";
  }
  const layerNode = node.child("layer");
  const effects = parseEffects(node.child("effects"), DEFAULT_BOARD_TEXT_SIZE);
  const hidden = effects.hidden === true || node.flag("hide") === true;
  delete effects.hidden;
  const result: BoardText = {
    kind,
    text,
    at,
    angle: atNode?.num(2) ?? 0,
    layer: layerNode?.str(0) ?? "",
    effects,
  };
  if (hidden) result.hidden = true;
  if (layerNode?.hasAtom("knockout")) result.knockout = true;
  if (inFootprint) {
    const unlocked = node.flag("unlocked") === true || atNode?.hasAtom("unlocked") === true;
    result.keepUpright = !unlocked;
  }
  const cache = parseRenderCache(node.child("render_cache"));
  if (cache) result.renderCache = cache;
  const uuid = parseUuid(node);
  if (uuid) result.uuid = uuid;
  return result;
}
