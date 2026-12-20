import type { Fill, FillType, HJustify, Paper, Rgba, Stroke, StrokeType, TextEffects, TitleBlock, Vec2, VJustify } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { paperSizeMm } from "@/tools/schematics/lib/kicad/common/paperSizes";
import { SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

export interface Placement {
  at: Vec2;
  angle: number;
}

export function parseXY(node: SNode | undefined): Vec2 | undefined {
  if (!node) return undefined;
  const x = node.num(0);
  const y = node.num(1);
  return x === undefined || y === undefined ? undefined : [x, y];
}

export function parsePlacement(node: SNode | undefined): Placement | undefined {
  const at = parseXY(node);
  return at ? { at, angle: node?.num(2) ?? 0 } : undefined;
}

/** Circle centre through three points, or undefined when they are collinear. */
export function arcCenter(start: Vec2, mid: Vec2, end: Vec2): Vec2 | undefined {
  const [ax, ay] = start;
  const [bx, by] = mid;
  const [cx, cy] = end;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-12) return undefined;
  const a2 = ax * ax + ay * ay;
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  return [(a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d, (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d];
}

/** The most steps an arc is drawn in. Enough for a full circle a hundred metres across at the board's accuracy. */
export const MAX_ARC_STEPS = 10_000;

/**
 * Points of an arc through start → mid → end, including both ends. Steps are
 * chosen so the chord deviates from the true arc by at most `maxError` mm, up
 * to `MAX_ARC_STEPS` of them: the count follows the radius, which is the
 * file's, and past the point where a step cannot be told from none it had no
 * end.
 */
export function tessellateArc(start: Vec2, mid: Vec2, end: Vec2, maxError = 0.001): Vec2[] {
  const center = arcCenter(start, mid, end);
  if (!center) return [start, end];
  const r = Math.hypot(start[0] - center[0], start[1] - center[1]);
  const angleOf = (p: Vec2) => Math.atan2(p[1] - center[1], p[0] - center[0]);
  const a0 = angleOf(start);
  const norm = (a: number) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const toMid = norm(angleOf(mid) - a0);
  const toEnd = norm(angleOf(end) - a0);
  const sweep = toMid <= toEnd ? toEnd : toEnd - 2 * Math.PI;
  const maxStep = r > maxError ? 2 * Math.acos(1 - maxError / r) : Math.PI / 2;
  const steps = Math.min(MAX_ARC_STEPS, Math.max(2, Math.ceil(Math.abs(sweep) / Math.min(maxStep, Math.PI / 18))));
  const points: Vec2[] = [start];
  for (let i = 1; i < steps; i++) {
    const a = a0 + (sweep * i) / steps;
    points.push([center[0] + r * Math.cos(a), center[1] + r * Math.sin(a)]);
  }
  points.push(end);
  return points;
}

/** Reads `(pts (xy x y) … (arc (start)(mid)(end)) …)`; arcs are tessellated. */
export function parsePts(node: SNode | undefined): Vec2[] {
  if (!node) return [];
  const points: Vec2[] = [];
  for (const child of node.children()) {
    if (child.head === "xy") {
      const p = parseXY(child);
      if (p) points.push(p);
    } else if (child.head === "arc") {
      const s = parseXY(child.child("start"));
      const m = parseXY(child.child("mid"));
      const e = parseXY(child.child("end"));
      if (s && m && e) {
        const arc = tessellateArc(s, m, e);
        const last = points[points.length - 1];
        points.push(...(last && last[0] === s[0] && last[1] === s[1] ? arc.slice(1) : arc));
      }
    }
  }
  return points;
}

export function parseColor(node: SNode | undefined): Rgba | undefined {
  if (!node) return undefined;
  const [r, g, b, a] = [node.num(0), node.num(1), node.num(2), node.num(3)];
  if (r === undefined || g === undefined || b === undefined) return undefined;
  const color: Rgba = [r, g, b, a ?? 1];
  return color.every((c) => c === 0) ? undefined : color;
}

const STROKE_TYPES = new Set<StrokeType>(["default", "solid", "dash", "dot", "dash_dot", "dash_dot_dot"]);

export function parseStroke(node: SNode | undefined): Stroke {
  const typeName = node?.childStr("type") as StrokeType | undefined;
  return {
    width: node?.childNum("width") ?? 0,
    type: typeName && STROKE_TYPES.has(typeName) ? typeName : "default",
    color: parseColor(node?.child("color")),
  };
}

export function parseFill(node: SNode | undefined): Fill {
  if (!node) return { type: "none" };
  const raw = node.childStr("type");
  const type: FillType = raw === "outline" || raw === "background" || raw === "color" ? raw : "none";
  const color = parseColor(node.child("color"));
  if (!node.child("type") && color) return { type: "color", color };
  return color ? { type, color } : { type };
}

/**
 * Parses `(effects (font …) (justify …) hide (href …))`. Without `justify`, text
 * is centred both ways, as KiCad's parser presets before reading.
 */
export function parseEffects(node: SNode | undefined, defaultSize = 1.27): TextEffects {
  const font = node?.child("font");
  const size = font?.child("size");
  const justify = node?.child("justify");
  let hJustify: HJustify = "center";
  let vJustify: VJustify = "center";
  let mirror: boolean | undefined;
  for (const value of justify?.atoms() ?? []) {
    if (value === "left" || value === "right") hJustify = value;
    else if (value === "top" || value === "bottom") vJustify = value;
    else if (value === "mirror") mirror = true;
  }
  const effects: TextEffects = {
    height: size?.num(0) ?? defaultSize,
    width: size?.num(1) ?? size?.num(0) ?? defaultSize,
    hJustify,
    vJustify,
  };
  const thickness = font?.childNum("thickness");
  if (thickness !== undefined) effects.thickness = thickness;
  if (font?.flag("bold")) effects.bold = true;
  if (font?.flag("italic")) effects.italic = true;
  const face = font?.childStr("face");
  if (face) effects.face = face;
  const color = parseColor(font?.child("color"));
  if (color) effects.color = color;
  const lineSpacing = font?.childNum("line_spacing");
  if (lineSpacing !== undefined) effects.lineSpacing = lineSpacing;
  if (mirror) effects.mirror = true;
  if (node?.flag("hide")) effects.hidden = true;
  const href = node?.childStr("href");
  if (href) effects.href = href;
  return effects;
}

export function parsePaper(node: SNode | undefined): Paper {
  const name = node?.str(0) ?? "A4";
  if (name === "User") {
    const width = node?.num(1) ?? 431.8;
    const height = node?.num(2) ?? 279.4;
    return { name, width, height, portrait: false };
  }
  const [w, h] = paperSizeMm(name) ?? paperSizeMm("A4")!;
  const portrait = node?.hasAtom("portrait") ?? false;
  return portrait ? { name, width: h, height: w, portrait } : { name, width: w, height: h, portrait };
}

export function parseTitleBlock(node: SNode | undefined): TitleBlock {
  const block: TitleBlock = { comments: {} };
  if (!node) return block;
  const title = node.childStr("title");
  const date = node.childStr("date");
  const rev = node.childStr("rev");
  const company = node.childStr("company");
  if (title) block.title = title;
  if (date) block.date = date;
  if (rev) block.rev = rev;
  if (company) block.company = company;
  for (const comment of node.children("comment")) {
    const index = comment.num(0);
    const text = comment.str(1);
    if (index !== undefined && text) block.comments[index] = text;
  }
  return block;
}

export function parseUuid(node: SNode): string | undefined {
  return node.childStr("uuid") ?? node.childStr("tstamp");
}
