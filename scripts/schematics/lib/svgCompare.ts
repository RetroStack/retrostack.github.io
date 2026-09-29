import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { dashPath } from "@/tools/schematics/lib/render/core/dashes";
import type { DisplayBatch, DisplayList } from "@/tools/schematics/lib/render/core/displayList";

/** Drawn geometry reduced to three primitives: round-capped segments, discs and even-odd polygons. */
export type Primitive = { kind: "capsule"; a: Vec2; b: Vec2; r: number } | { kind: "disc"; c: Vec2; r: number } | { kind: "poly"; rings: Vec2[][] };

export type PrimitivesByColor = Map<string, Primitive[]>;

const RING_STEPS = 64;

function push(map: PrimitivesByColor, color: string, primitive: Primitive): void {
  const list = map.get(color);
  if (list) list.push(primitive);
  else map.set(color, [primitive]);
}

function ringPoints(c: Vec2, r: number): Vec2[] {
  return Array.from({ length: RING_STEPS + 1 }, (_, i) => {
    const a = (i / RING_STEPS) * 2 * Math.PI;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as Vec2;
  });
}

function capsules(points: Vec2[], r: number): Primitive[] {
  if (points.length === 1) return [{ kind: "disc", c: points[0]!, r }];
  return points.slice(1).map((b, i) => ({ kind: "capsule", a: points[i]!, b, r }));
}

/** SVG elliptical arc with equal radii (all KiCad plots) as points, endpoints included. */
function arcPoints(from: Vec2, r: number, large: boolean, sweep: boolean, to: Vec2): Vec2[] {
  const [mx, my] = [(from[0] - to[0]) / 2, (from[1] - to[1]) / 2];
  const d2 = mx * mx + my * my;
  if (d2 === 0 || r === 0) return [to];
  const f = Math.sqrt(Math.max(0, (r * r) / d2 - 1)) * (large === sweep ? -1 : 1);
  const c: Vec2 = [(from[0] + to[0]) / 2 + f * my, (from[1] + to[1]) / 2 - f * mx];
  const radius = Math.hypot(from[0] - c[0], from[1] - c[1]);
  const a0 = Math.atan2(from[1] - c[1], from[0] - c[0]);
  let delta = Math.atan2(to[1] - c[1], to[0] - c[0]) - a0;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  const steps = Math.max(2, Math.ceil(Math.abs(delta) / (Math.PI / 32)));
  return Array.from({ length: steps }, (_, i) => {
    const a = a0 + (delta * (i + 1)) / steps;
    return [c[0] + radius * Math.cos(a), c[1] + radius * Math.sin(a)] as Vec2;
  });
}

/** Sub-paths of an SVG path using the M, L, A and Z commands KiCad's plotter writes. */
export function pathRings(d: string): { points: Vec2[]; closed: boolean }[] {
  const tokens = d.match(/[MLAZ]|-?[\d.]+(?:e-?\d+)?/gi) ?? [];
  const rings: { points: Vec2[]; closed: boolean }[] = [];
  let current: { points: Vec2[]; closed: boolean } | undefined;
  let i = 0;
  let command = "";
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/^[MLAZ]$/i.test(tokens[i]!)) command = tokens[i++]!.toUpperCase();
    if (command === "Z") {
      if (current) current.closed = true;
      command = "";
      continue;
    }
    if (command === "M") {
      current = { points: [[num(), num()]], closed: false };
      rings.push(current);
      command = "L";
    } else if (command === "L") {
      current?.points.push([num(), num()]);
    } else if (command === "A") {
      const [r] = [num(), num(), num()];
      const large = num() === 1;
      const sweep = num() === 1;
      const to: Vec2 = [num(), num()];
      const from = current?.points[current.points.length - 1];
      if (current && from) current.points.push(...arcPoints(from, r!, large, sweep, to));
    } else {
      i++;
    }
  }
  return rings;
}

interface SvgStyle {
  fill?: string;
  stroke?: string;
  width: number;
  dashes?: number[];
}

function readStyle(style: string, base: SvgStyle): SvgStyle {
  const color = (key: string) => {
    const match = new RegExp(`(?:^|;)\\s*${key}:\\s*(#[0-9A-Fa-f]{6}|none)`).exec(style)?.[1];
    return match === undefined ? undefined : match === "none" ? "" : match.toUpperCase();
  };
  const fill = color("fill");
  const stroke = color("stroke");
  const width = /stroke-width:\s*([\d.]+)/.exec(style)?.[1];
  const dashes = /stroke-dasharray:\s*([\d.,\s]+)/.exec(style)?.[1]?.split(/[,\s]+/).filter(Boolean).map(Number);
  return { fill: fill ?? base.fill, stroke: stroke ?? base.stroke, width: width !== undefined ? Number(width) : base.width, dashes: dashes ?? base.dashes };
}

/** Primitives per `#RRGGBB` colour from a kicad-cli SVG; invisible text elements are ignored. */
export function parseSvgPrimitives(svg: string): PrimitivesByColor {
  const out: PrimitivesByColor = new Map();
  let group: SvgStyle = { width: 0 };
  const element = /<g\s+style="([^"]*)"|<path\s+(?:style="([^"]*)"\s*)?d="([^"]*)"|<circle\s+cx="([^"]+)"\s+cy="([^"]+)"\s+r="([^"]+)"|<rect\s+x="([^"]+)"\s+y="([^"]+)"\s+width="([^"]+)"\s+height="([^"]+)"/g;
  for (const m of svg.matchAll(element)) {
    if (m[1] !== undefined) {
      group = readStyle(m[1], { width: 0 });
      continue;
    }
    const style = m[2] !== undefined ? readStyle(m[2], group) : group;
    let rings: { points: Vec2[]; closed: boolean }[];
    if (m[3] !== undefined) {
      rings = pathRings(m[3]);
    } else if (m[4] !== undefined) {
      const c: Vec2 = [Number(m[4]), Number(m[5])];
      const r = Number(m[6]);
      if (style.fill) push(out, style.fill, { kind: "disc", c, r: r + (style.stroke === style.fill ? style.width / 2 : 0) });
      if (style.stroke && style.stroke !== style.fill) for (const p of capsules(ringPoints(c, r), style.width / 2)) push(out, style.stroke, p);
      continue;
    } else {
      const [x, y, w, h] = [Number(m[7]), Number(m[8]), Number(m[9]), Number(m[10])];
      rings = [{ points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], closed: true }];
    }
    if (style.fill) push(out, style.fill, { kind: "poly", rings: rings.map((ring) => ring.points) });
    if (style.stroke) {
      for (const ring of rings) {
        const points = ring.closed ? [...ring.points, ring.points[0]!] : ring.points;
        for (const piece of style.dashes ? dashPath(points, style.dashes) : [points]) {
          for (const p of capsules(piece, style.width / 2)) push(out, style.stroke, p);
        }
      }
    }
  }
  return out;
}

/** Our display list as primitives; `colorOf` names a batch's colour or skips it with null. */
export function displayListPrimitives(list: DisplayList, colorOf: (batch: DisplayBatch) => string | null): PrimitivesByColor {
  const out: PrimitivesByColor = new Map();
  for (const batches of list.layers.values()) {
    for (const batch of batches) {
      const color = colorOf(batch);
      if (!color) continue;
      for (const shape of batch.shapes) {
        if (batch.mode === "fill") {
          push(out, color, shape.kind === "circle" ? { kind: "disc", c: shape.center, r: shape.radius } : { kind: "poly", rings: shape.kind === "polygon" ? shape.rings : [shape.points] });
        } else if (shape.kind === "circle") {
          for (const p of capsules(ringPoints(shape.center, shape.radius), batch.width / 2)) push(out, color, p);
        } else {
          const rings = shape.kind === "polygon" ? shape.rings.map((r) => [...r, r[0]!]) : [shape.closed ? [...shape.points, shape.points[0]!] : shape.points];
          for (const ring of rings) for (const p of capsules(ring, batch.width / 2)) push(out, color, p);
        }
      }
    }
  }
  return out;
}

function bounds(p: Primitive): [number, number, number, number] {
  switch (p.kind) {
    case "capsule":
      return [Math.min(p.a[0], p.b[0]) - p.r, Math.min(p.a[1], p.b[1]) - p.r, Math.max(p.a[0], p.b[0]) + p.r, Math.max(p.a[1], p.b[1]) + p.r];
    case "disc":
      return [p.c[0] - p.r, p.c[1] - p.r, p.c[0] + p.r, p.c[1] + p.r];
    case "poly": {
      const xs = p.rings.flat().map((q) => q[0]);
      const ys = p.rings.flat().map((q) => q[1]);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    }
  }
}

function segmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function covers(prim: Primitive, p: Vec2, tolerance: number): boolean {
  switch (prim.kind) {
    case "capsule":
      return segmentDistance(p, prim.a, prim.b) <= prim.r + tolerance;
    case "disc":
      return Math.hypot(p[0] - prim.c[0], p[1] - prim.c[1]) <= prim.r + tolerance;
    case "poly": {
      let inside = false;
      for (const ring of prim.rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i]!;
          const [xj, yj] = ring[j]!;
          if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
          if (segmentDistance(p, ring[i]!, ring[j]!) <= tolerance) return true;
        }
      }
      return inside;
    }
  }
}

/** Grid index over primitives for "is this point drawn?" queries. */
export class Coverage {
  private readonly cells = new Map<string, Primitive[]>();

  constructor(
    primitives: readonly Primitive[],
    private readonly cell = 2,
  ) {
    for (const prim of primitives) {
      const [x0, y0, x1, y1] = bounds(prim);
      for (let x = Math.floor(x0 / cell); x <= Math.floor(x1 / cell); x++) {
        for (let y = Math.floor(y0 / cell); y <= Math.floor(y1 / cell); y++) {
          const key = `${x},${y}`;
          const list = this.cells.get(key);
          if (list) list.push(prim);
          else this.cells.set(key, [prim]);
        }
      }
    }
  }

  covers(p: Vec2, tolerance: number): boolean {
    const x = Math.floor(p[0] / this.cell);
    const y = Math.floor(p[1] / this.cell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (this.cells.get(`${x + dx},${y + dy}`)?.some((prim) => covers(prim, p, tolerance))) return true;
      }
    }
    return false;
  }
}

/** Points that must be drawn if a primitive is: along capsule spines and edges, disc rims, polygon vertices. */
export function samplePoints(prim: Primitive, step = 0.5): Vec2[] {
  switch (prim.kind) {
    case "capsule": {
      const [dx, dy] = [prim.b[0] - prim.a[0], prim.b[1] - prim.a[1]];
      const length = Math.hypot(dx, dy);
      const n = Math.max(1, Math.ceil(length / step));
      const [nx, ny] = length === 0 ? [0, 0] : [(-dy / length) * prim.r * 0.9, (dx / length) * prim.r * 0.9];
      const points: Vec2[] = [];
      for (let i = 0; i <= n; i++) {
        const q: Vec2 = [prim.a[0] + (dx * i) / n, prim.a[1] + (dy * i) / n];
        points.push(q, [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny]);
      }
      return points;
    }
    case "disc":
      return [prim.c, ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => [prim.c[0] + 0.9 * prim.r * Math.cos((k * Math.PI) / 4), prim.c[1] + 0.9 * prim.r * Math.sin((k * Math.PI) / 4)] as Vec2)];
    case "poly":
      return prim.rings.flat();
  }
}

export interface CoverageResult {
  total: number;
  covered: number;
  misses: Vec2[];
}

/** How much of `from` is also drawn by `to`, ignoring points under `mask` (e.g. holes painted over copper). */
export function compareCoverage(from: readonly Primitive[], to: Coverage, tolerance: number, mask?: Coverage): CoverageResult {
  const result: CoverageResult = { total: 0, covered: 0, misses: [] };
  for (const prim of from) {
    for (const p of samplePoints(prim)) {
      if (mask?.covers(p, -tolerance)) continue;
      result.total++;
      if (to.covers(p, tolerance)) result.covered++;
      else if (result.misses.length < 20) result.misses.push(p);
    }
  }
  return result;
}

function shift(prim: Primitive, [dx, dy]: Vec2): Primitive {
  const move = ([x, y]: Vec2): Vec2 => [x + dx, y + dy];
  switch (prim.kind) {
    case "capsule":
      return { ...prim, a: move(prim.a), b: move(prim.b) };
    case "disc":
      return { ...prim, c: move(prim.c) };
    case "poly":
      return { kind: "poly", rings: prim.rings.map((ring) => ring.map(move)) };
  }
}

/**
 * Offset from our coordinates to the SVG's, voted from disc centres (drill holes):
 * the most common difference between our first discs and all of the SVG's.
 */
export function estimateOffset(ours: readonly Primitive[], svg: readonly Primitive[]): Vec2 {
  const centres = (prims: readonly Primitive[]) => prims.flatMap((p) => (p.kind === "disc" ? [p.c] : []));
  const theirs = centres(svg);
  const votes = new Map<string, number>();
  for (const a of centres(ours).slice(0, 40)) {
    for (const b of theirs) {
      const key = `${(b[0] - a[0]).toFixed(3)},${(b[1] - a[1]).toFixed(3)}`;
      votes.set(key, (votes.get(key) ?? 0) + 1);
    }
  }
  const best = [...votes].sort((x, y) => y[1] - x[1])[0]?.[0];
  return best ? (best.split(",").map(Number) as Vec2) : [0, 0];
}

export interface ColorReport {
  color: string;
  /** How much of our drawing KiCad also draws. */
  ours: CoverageResult;
  /** How much of KiCad's drawing we draw. */
  kicad: CoverageResult;
}

/** Coverage both ways for every colour either side draws; `maskColor` (holes) hides what it paints over. */
export function compareColors(ours: PrimitivesByColor, kicad: PrimitivesByColor, tolerance: number, offset: Vec2 = [0, 0], maskColor?: string): ColorReport[] {
  const moved = new Map([...ours].map(([color, prims]) => [color, prims.map((p) => shift(p, offset))]));
  const ourMask = maskColor ? new Coverage(moved.get(maskColor) ?? []) : undefined;
  const kicadMask = maskColor ? new Coverage(kicad.get(maskColor) ?? []) : undefined;
  return [...new Set([...moved.keys(), ...kicad.keys()])].sort().map((color) => {
    const [a, b] = [moved.get(color) ?? [], kicad.get(color) ?? []];
    const masked = maskColor !== undefined && color !== maskColor;
    return {
      color,
      ours: compareCoverage(a, new Coverage(b), tolerance, masked ? kicadMask : undefined),
      kicad: compareCoverage(b, new Coverage(a), tolerance, masked ? ourMask : undefined),
    };
  });
}
