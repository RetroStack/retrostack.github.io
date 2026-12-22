import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { parseEffects, parseFill, parsePts, parseStroke, parseXY } from "@/tools/schematics/lib/kicad/common/parseCommon";
import type { SchShape, SchTable, SchTableCell, SchText, SchTextBox } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

/** Library symbols are stored Y-up; sheets are Y-down. */
export type YFlip = 1 | -1;

const flip = (p: Vec2, fy: YFlip): Vec2 => [p[0], fy * p[1] + 0];

function legacyArcPoints(radius: SNode, fy: YFlip): [Vec2, Vec2, Vec2] | undefined {
  const center = parseXY(radius.child("at"));
  const r = radius.childNum("length");
  const angles = radius.child("angles");
  const a1 = angles?.num(0);
  const a2 = angles?.num(1);
  if (!center || r === undefined || a1 === undefined || a2 === undefined) return undefined;
  const point = (deg: number): Vec2 => [center[0] + r * Math.cos((deg * Math.PI) / 180), center[1] + r * Math.sin((deg * Math.PI) / 180)];
  return [flip(point(a1), fy), flip(point((a1 + a2) / 2), fy), flip(point(a2), fy)];
}

/** Parses arc / circle / rectangle / polyline / bezier; returns undefined for other tokens. */
export function parseSchShape(node: SNode, fy: YFlip): SchShape | undefined {
  const stroke = parseStroke(node.child("stroke"));
  const fill = parseFill(node.child("fill"));
  switch (node.head) {
    case "arc": {
      const legacy = node.child("radius");
      if (legacy) {
        const pts = legacyArcPoints(legacy, fy);
        return pts ? { kind: "arc", start: pts[0], mid: pts[1], end: pts[2], stroke, fill } : undefined;
      }
      const start = parseXY(node.child("start"));
      const mid = parseXY(node.child("mid"));
      const end = parseXY(node.child("end"));
      if (!start || !mid || !end) return undefined;
      return { kind: "arc", start: flip(start, fy), mid: flip(mid, fy), end: flip(end, fy), stroke, fill };
    }
    case "circle": {
      const center = parseXY(node.child("center"));
      const radius = node.childNum("radius");
      if (!center || radius === undefined) return undefined;
      return { kind: "circle", center: flip(center, fy), radius, stroke, fill };
    }
    case "rectangle": {
      const start = parseXY(node.child("start"));
      const end = parseXY(node.child("end"));
      if (!start || !end) return undefined;
      return { kind: "rectangle", start: flip(start, fy), end: flip(end, fy), stroke, fill };
    }
    case "polyline":
    case "bezier": {
      const points = parsePts(node.child("pts")).map((p) => flip(p, fy));
      if (points.length < 2) return undefined;
      return { kind: node.head, points, stroke, fill };
    }
    default:
      return undefined;
  }
}

/** `(text "s" (at x y a) (effects …))`. Library text angles are in tenths of a degree. */
export function parseSchText(node: SNode, fy: YFlip, angleInTenths: boolean): SchText | undefined {
  const at = parseXY(node.child("at"));
  if (!at) return undefined;
  const rawAngle = node.child("at")?.num(2) ?? 0;
  return {
    text: node.str(0) ?? "",
    at: flip(at, fy),
    angle: angleInTenths ? rawAngle / 10 : rawAngle,
    effects: parseEffects(node.child("effects")),
  };
}

export function parseSchTextBox(node: SNode, fy: YFlip): SchTextBox | undefined {
  let at = parseXY(node.child("at"));
  let size = parseXY(node.child("size"));
  if (!at || !size) {
    const start = parseXY(node.child("start"));
    const end = parseXY(node.child("end"));
    if (!start || !end) return undefined;
    at = start;
    size = [end[0] - start[0], end[1] - start[1]];
  }
  let [x, y] = flip(at, fy);
  let [w, h] = [size[0], fy * size[1] + 0];
  if (w < 0) {
    x += w;
    w = -w;
  }
  if (h < 0) {
    y += h;
    h = -h;
  }
  const margins = node.child("margins");
  const effects = parseEffects(node.child("effects"));
  // Text boxes start out left and top aligned; justify names only what differs.
  const named = node.child("effects")?.child("justify")?.atoms() ?? [];
  if (!named.includes("left") && !named.includes("right")) effects.hJustify = "left";
  if (!named.includes("top") && !named.includes("bottom")) effects.vJustify = "top";
  const box: SchTextBox = {
    text: node.str(0) ?? "",
    at: [x, y],
    size: [w, h],
    angle: node.child("at")?.num(2) ?? 0,
    stroke: parseStroke(node.child("stroke")),
    fill: parseFill(node.child("fill")),
    effects,
  };
  if (margins) box.margins = [margins.num(0) ?? 0, margins.num(1) ?? 0, margins.num(2) ?? 0, margins.num(3) ?? 0];
  return box;
}

/** `(table (column_count n) (border …) (separators …) (cells (table_cell …) …))`; lines are on unless turned off. */
export function parseSchTable(node: SNode, fy: YFlip): SchTable | undefined {
  const columnCount = node.childNum("column_count") ?? 0;
  const cells = (node.child("cells")?.children("table_cell") ?? []).flatMap((cell): SchTableCell[] => {
    const box = parseSchTextBox(cell, fy);
    const span = cell.child("span");
    return box ? [{ ...box, colSpan: span?.num(0) ?? 1, rowSpan: span?.num(1) ?? 1 }] : [];
  });
  // A whole number of columns: 1.5 divides three cells too, and the cell at
  // place 1.5, which drawing the table asks for, is no cell.
  if (!Number.isInteger(columnCount) || columnCount < 1 || cells.length === 0 || cells.length % columnCount !== 0) return undefined;
  const border = node.child("border");
  const separators = node.child("separators");
  return {
    columnCount,
    cells,
    border: { external: border?.flag("external") ?? true, header: border?.flag("header") ?? true, stroke: parseStroke(border?.child("stroke")) },
    separators: { rows: separators?.flag("rows") ?? true, columns: separators?.flag("cols") ?? true, stroke: parseStroke(separators?.child("stroke")) },
  };
}

/** KiCad 9 marks editor-only items with a bare `private` atom. */
export function isPrivate(node: SNode): boolean {
  return node.hasAtom("private");
}
