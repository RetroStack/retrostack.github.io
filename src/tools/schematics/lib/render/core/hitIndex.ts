import Flatbush from "flatbush";
import { inflateBounds, pointsBounds, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";

/** KiCad's selection tools accept clicks this many screen pixels away from an item. */
export const HIT_TOLERANCE_PX = 5;

export type HitShape =
  /** Stroked polyline; `width` is the drawn stroke width. */
  | { kind: "polyline"; points: Vec2[]; width: number; closed?: boolean }
  | { kind: "circle"; center: Vec2; radius: number }
  /** Even-odd filled rings. */
  | { kind: "polygon"; rings: Vec2[][] }
  | { kind: "box"; bounds: Bounds };

export interface HitItem<T> {
  shape: HitShape;
  /** Lower wins among candidates that are otherwise equal. */
  priority: number;
  /** Large areas such as zones or symbol bodies lose to any other nearby item. */
  area?: boolean;
  data: T;
}

/** Pick tolerance in world units: 5 CSS px, but at least `floor` (e.g. half the schematic grid). */
export function hitTolerance(scale: number, floor = 0): number {
  return Math.max(HIT_TOLERANCE_PX / scale, floor);
}

function segmentDistance([px, py]: Vec2, [ax, ay]: Vec2, [bx, by]: Vec2): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function ringEdgesDistance(p: Vec2, ring: Vec2[], closed: boolean): number {
  if (ring.length === 1) return Math.hypot(p[0] - ring[0]![0], p[1] - ring[0]![1]);
  let best = Infinity;
  const count = closed ? ring.length : ring.length - 1;
  for (let i = 0; i < count; i++) best = Math.min(best, segmentDistance(p, ring[i]!, ring[(i + 1) % ring.length]!));
  return best;
}

function insideRings([px, py]: Vec2, rings: Vec2[][]): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]!;
      const [xj, yj] = ring[j]!;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Distance from the point to the item's drawn area; zero or less means the point is on it. */
function shapeDistance(shape: HitShape, p: Vec2): number {
  switch (shape.kind) {
    case "polyline":
      return ringEdgesDistance(p, shape.points, shape.closed === true) - shape.width / 2;
    case "circle":
      return Math.hypot(p[0] - shape.center[0], p[1] - shape.center[1]) - shape.radius;
    case "polygon":
      return insideRings(p, shape.rings) ? 0 : Math.min(...shape.rings.map((ring) => ringEdgesDistance(p, ring, true)));
    case "box": {
      const dx = Math.max(shape.bounds.minX - p[0], 0, p[0] - shape.bounds.maxX);
      const dy = Math.max(shape.bounds.minY - p[1], 0, p[1] - shape.bounds.maxY);
      return Math.hypot(dx, dy);
    }
  }
}

function shapeBounds(shape: HitShape): Bounds | undefined {
  switch (shape.kind) {
    case "polyline": {
      const bounds = pointsBounds(shape.points);
      return bounds && inflateBounds(bounds, shape.width / 2);
    }
    case "circle":
      return inflateBounds({ minX: shape.center[0], minY: shape.center[1], maxX: shape.center[0], maxY: shape.center[1] }, shape.radius);
    case "polygon":
      return pointsBounds(shape.rings.flat());
    case "box":
      return shape.bounds;
  }
}

/** Spatial index answering "what is under the cursor" for one view. */
export class HitIndex<T> {
  private readonly index: Flatbush | undefined;
  private readonly items: HitItem<T>[] = [];
  private readonly boxes: Bounds[] = [];

  constructor(items: Iterable<HitItem<T>>) {
    for (const item of items) {
      const bounds = shapeBounds(item.shape);
      if (!bounds) continue;
      this.items.push(item);
      this.boxes.push(bounds);
    }
    if (this.boxes.length === 0) return;
    this.index = new Flatbush(this.boxes.length);
    for (const b of this.boxes) this.index.add(b.minX, b.minY, b.maxX, b.maxY);
    this.index.finish();
  }

  /** Bounds of the first item whose data matches, to bring it into view. */
  locate(match: (data: T) => boolean): Bounds | undefined {
    const i = this.items.findIndex((item) => match(item.data));
    return i < 0 ? undefined : this.boxes[i];
  }

  /** The first item whose data matches, with its shape. */
  find(match: (data: T) => boolean): HitItem<T> | undefined {
    return this.items.find((item) => match(item.data));
  }

  /**
   * The best item within `tolerance` of `point`: non-area items before areas,
   * items under the point before nearby ones, then by priority and distance.
   * `accept` leaves out items that cannot be picked, such as those on hidden layers.
   */
  pick(point: Vec2, tolerance: number, accept?: (data: T) => boolean): HitItem<T> | undefined {
    if (!this.index) return undefined;
    let best: { item: HitItem<T>; rank: number[] } | undefined;
    const [x, y] = point;
    for (const i of this.index.search(x - tolerance, y - tolerance, x + tolerance, y + tolerance)) {
      const item = this.items[i]!;
      if (accept && !accept(item.data)) continue;
      const distance = shapeDistance(item.shape, point);
      if (distance > tolerance) continue;
      const rank = [item.area ? 1 : 0, distance <= 0 ? 0 : 1, item.priority, Math.max(distance, 0)];
      if (!best || compareRanks(rank, best.rank) < 0) best = { item, rank };
    }
    return best?.item;
  }
}

function compareRanks(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
  return 0;
}
