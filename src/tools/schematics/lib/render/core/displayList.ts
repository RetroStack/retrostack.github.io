import { pointsBounds, ringsBounds, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";

/** World-space geometry in millimetres. Arcs are tessellated by the painters. */
export type Shape =
  | { kind: "polyline"; points: Vec2[]; closed?: boolean }
  /** Rings of one outline: a ring inside another is a hole in it, and a ring inside a hole is filled again. */
  | { kind: "polygon"; rings: Vec2[][] }
  | { kind: "circle"; center: Vec2; radius: number };

export interface BatchStyle {
  /** Painter layer; the render policy orders and toggles layers. */
  layer: string;
  /** Colour role the render policy resolves (usually a theme key). */
  role: string;
  /** View-local net index; items without a net use -1. */
  net?: number;
  /** Zoom (CSS px per mm) below which the batch is not drawn. */
  minScale?: number;
}

/**
 * Shapes sharing layer, colour role, net, paint mode and width. Highlighting a
 * net only changes the colour a batch resolves to, never its geometry.
 */
export interface DisplayBatch {
  layer: string;
  role: string;
  net: number;
  mode: "stroke" | "fill";
  /** Stroke width in millimetres; 0 for fills. */
  width: number;
  minScale: number;
  shapes: Shape[];
  bounds: Bounds;
  /** The same shapes split by tile, for batches that span several: a view can draw just the tiles it shows. */
  tiles?: DisplayBatch[];
}

/** A picture of the sheet, drawn under everything else. */
export interface DisplayImage {
  /** Base64 PNG, as the file carries it. */
  data: string;
  /** Where it lies, in millimetres. */
  bounds: Bounds;
}

export interface DisplayList {
  /** Batches per layer in the order they were first used. */
  layers: Map<string, DisplayBatch[]>;
  /** The sheet's pictures; absent when it has none. */
  images?: DisplayImage[];
  bounds?: Bounds;
}

function shapeBounds(shape: Shape): Bounds | undefined {
  switch (shape.kind) {
    case "polyline":
      return pointsBounds(shape.points);
    case "polygon":
      return ringsBounds(shape.rings);
    case "circle":
      return {
        minX: shape.center[0] - shape.radius,
        minY: shape.center[1] - shape.radius,
        maxX: shape.center[0] + shape.radius,
        maxY: shape.center[1] + shape.radius,
      };
  }
}

/** Grows `into` to cover `b` widened by `margin` on every side. */
function grow(into: Bounds, b: Bounds, margin: number): void {
  if (b.minX - margin < into.minX) into.minX = b.minX - margin;
  if (b.minY - margin < into.minY) into.minY = b.minY - margin;
  if (b.maxX + margin > into.maxX) into.maxX = b.maxX + margin;
  if (b.maxY + margin > into.maxY) into.maxY = b.maxY + margin;
}

const emptyBatch = (layer: string, role: string, net: number, mode: DisplayBatch["mode"], width: number, minScale: number): DisplayBatch => ({
  layer,
  role,
  net,
  mode,
  width,
  minScale,
  shapes: [],
  bounds: { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
});

export class DisplayListBuilder {
  private readonly batches = new Map<string, DisplayBatch>();
  private readonly layers = new Map<string, DisplayBatch[]>();
  /** Each batch's tile parts, by tile. */
  private readonly parts = new Map<DisplayBatch, Map<string, DisplayBatch>>();
  private bounds: Bounds | undefined;
  private readonly images: DisplayImage[] = [];
  /** Painters add runs of shapes with one style object: skip the key lookup for those, and keep each run in one tile. */
  private last: { style: BatchStyle; mode: DisplayBatch["mode"]; width: number; batch: DisplayBatch; part: DisplayBatch | undefined } | undefined;

  /**
   * With `tileSize` (mm) above 0, each batch is also split by square tiles: a run of shapes goes to the
   * tile under its first shape, so the strokes of one text are never split.
   */
  constructor(private readonly tileSize = 0) {}

  stroke(style: BatchStyle, width: number, shape: Shape): void {
    this.add(style, "stroke", width, shape);
  }

  fill(style: BatchStyle, shape: Shape): void {
    this.add(style, "fill", 0, shape);
  }

  /** A picture, at `bounds`. */
  image(data: string, bounds: Bounds): void {
    this.images.push({ data, bounds: { ...bounds } });
    if (this.bounds) grow(this.bounds, bounds, 0);
    else this.bounds = { ...bounds };
  }

  build(): DisplayList {
    for (const [batch, parts] of this.parts) if (parts.size > 1) batch.tiles = [...parts.values()];
    return { layers: this.layers, ...(this.images.length > 0 && { images: this.images }), bounds: this.bounds };
  }

  private add(style: BatchStyle, mode: DisplayBatch["mode"], width: number, shape: Shape): void {
    const raw = shapeBounds(shape);
    if (!raw) return;
    const margin = width > 0 ? width / 2 : 0;
    const last = this.last;
    const run = last && last.style === style && last.mode === mode && last.width === width ? last : this.startRun(style, mode, width, raw);
    grow(run.batch.bounds, raw, margin);
    run.batch.shapes.push(shape);
    if (run.part) {
      grow(run.part.bounds, raw, margin);
      run.part.shapes.push(shape);
    }
    if (this.bounds) grow(this.bounds, raw, margin);
    else this.bounds = { ...run.batch.bounds };
  }

  /** A new run of shapes: its batch, and the tile part its first shape (with bounds `first`) falls in. */
  private startRun(style: BatchStyle, mode: DisplayBatch["mode"], width: number, first: Bounds): NonNullable<DisplayListBuilder["last"]> {
    const batch = this.batchFor(style, mode, width);
    let part: DisplayBatch | undefined;
    if (this.tileSize > 0) {
      const tile = `${Math.floor((first.minX + first.maxX) / 2 / this.tileSize)},${Math.floor((first.minY + first.maxY) / 2 / this.tileSize)}`;
      let parts = this.parts.get(batch);
      if (!parts) this.parts.set(batch, (parts = new Map()));
      part = parts.get(tile);
      if (!part) parts.set(tile, (part = emptyBatch(batch.layer, batch.role, batch.net, mode, width, batch.minScale)));
    }
    return (this.last = { style, mode, width, batch, part });
  }

  private batchFor(style: BatchStyle, mode: DisplayBatch["mode"], width: number): DisplayBatch {
    const net = style.net ?? -1;
    const minScale = style.minScale ?? 0;
    const key = `${style.layer}\u0000${style.role}\u0000${net}\u0000${mode}\u0000${width}\u0000${minScale}`;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = emptyBatch(style.layer, style.role, net, mode, width, minScale);
      this.batches.set(key, batch);
      const layer = this.layers.get(style.layer);
      if (layer) layer.push(batch);
      else this.layers.set(style.layer, [batch]);
    }
    return batch;
  }
}

/** The subset of `Path2D` a batch is traced into. */
export type PathSink = Pick<Path2D, "moveTo" | "lineTo" | "arc" | "closePath">;

/** Twice a ring's signed area: positive where it runs the way `arc` traces a circle. */
function signedArea2(ring: Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i]!;
    const [x2, y2] = ring[(i + 1) % ring.length]!;
    sum += x1 * y2 - x2 * y1;
  }
  return sum;
}

/** The most edge tests spent on finding how the rings of one shape are nested: a glyph takes hundreds. */
export const MAX_NESTING_WORK = 5_000_000;

/** Whether a point is inside a ring, by the edges a ray from it crosses. */
function ringContains(ring: Vec2[], [px, py]: Vec2): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * The rings of one shape as a fill traces them: each wound by how deep it
 * is nested among the others, an outer ring the way a circle is traced and
 * a hole against it.
 *
 * A batch is one path, filled with the non-zero rule, so that a point under
 * two shapes is filled. It was filled with the even-odd rule, by which such
 * a point is under neither: the two pies of an OR gate's body left holes
 * where they overlap, and a custom pad's anchor and its primitives did the
 * same. Under the non-zero rule a hole is a ring that runs against the ring
 * around it, which no file promises, so the direction is given here.
 */
function woundForFill(rings: Vec2[][]): Vec2[][] {
  // Each ring is tested against every other's edges, and a file can hold a shape of any
  // number of both. Past this much work the rings are traced as the file winds them.
  if (rings.length > 1 && rings.length * rings.reduce((points, ring) => points + ring.length, 0) > MAX_NESTING_WORK) return rings;
  return rings.map((ring, index) => {
    if (ring.length < 3) return ring;
    let depth = 0;
    for (let other = 0; other < rings.length; other++) {
      if (other !== index && rings[other]!.length >= 3 && ringContains(rings[other]!, ring[0]!)) depth += 1;
    }
    return signedArea2(ring) > 0 === (depth % 2 === 0) ? ring : [...ring].reverse();
  });
}

export function tracePath(batch: DisplayBatch, path: PathSink): void {
  for (const shape of batch.shapes) {
    if (shape.kind === "circle") {
      const [x, y] = shape.center;
      path.moveTo(x + shape.radius, y);
      path.arc(x, y, shape.radius, 0, 2 * Math.PI);
      continue;
    }
    const given = shape.kind === "polygon" ? shape.rings : [shape.points];
    // The direction of a ring matters to a fill alone; a stroke is traced as it was drawn.
    const rings = batch.mode === "fill" ? woundForFill(given) : given;
    const closed = shape.kind === "polygon" || shape.closed === true;
    for (const ring of rings) {
      if (ring.length === 0) continue;
      path.moveTo(ring[0]![0], ring[0]![1]);
      // A lone point still draws as a round dot with round caps.
      if (ring.length === 1) path.lineTo(ring[0]![0], ring[0]![1]);
      for (let i = 1; i < ring.length; i++) path.lineTo(ring[i]![0], ring[i]![1]);
      if (closed) path.closePath();
    }
  }
}
