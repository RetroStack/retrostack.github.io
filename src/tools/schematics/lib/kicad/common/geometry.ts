import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** KiCad's `RotatePoint` about `origin`: positive degrees turn counter-clockwise on screen (y down). */
export function rotatePoint(p: Vec2, origin: Vec2, degrees: number): Vec2 {
  const angle = ((degrees % 360) + 360) % 360;
  if (angle === 0) return p;
  const dx = p[0] - origin[0];
  const dy = p[1] - origin[1];
  if (angle === 90) return [origin[0] + dy, origin[1] - dx];
  if (angle === 180) return [origin[0] - dx, origin[1] - dy];
  if (angle === 270) return [origin[0] - dy, origin[1] + dx];
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [origin[0] + dx * cos + dy * sin, origin[1] + dy * cos - dx * sin];
}

export function mergeBounds(a: Bounds | undefined, b: Bounds): Bounds {
  if (!a) return { ...b };
  return { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) };
}

export function pointsBounds(points: Iterable<Vec2>): Bounds | undefined {
  if (Array.isArray(points)) return arrayBounds(points);
  let bounds: Bounds | undefined;
  for (const [x, y] of points) {
    if (!bounds) bounds = { minX: x, minY: y, maxX: x, maxY: y };
    else {
      if (x < bounds.minX) bounds.minX = x;
      if (y < bounds.minY) bounds.minY = y;
      if (x > bounds.maxX) bounds.maxX = x;
      if (y > bounds.maxY) bounds.maxY = y;
    }
  }
  return bounds;
}

function arrayBounds(points: readonly Vec2[], into?: Bounds): Bounds | undefined {
  if (points.length === 0) return into;
  const bounds = into ?? { minX: points[0]![0], minY: points[0]![1], maxX: points[0]![0], maxY: points[0]![1] };
  for (let i = 0; i < points.length; i++) {
    const x = points[i]![0];
    const y = points[i]![1];
    if (x < bounds.minX) bounds.minX = x;
    if (y < bounds.minY) bounds.minY = y;
    if (x > bounds.maxX) bounds.maxX = x;
    if (y > bounds.maxY) bounds.maxY = y;
  }
  return bounds;
}

/** Bounds of several point lists at once (polygon rings). */
export function ringsBounds(rings: readonly (readonly Vec2[])[]): Bounds | undefined {
  let bounds: Bounds | undefined;
  for (const ring of rings) bounds = arrayBounds(ring, bounds);
  return bounds;
}

export function inflateBounds(b: Bounds, by: number): Bounds {
  return { minX: b.minX - by, minY: b.minY - by, maxX: b.maxX + by, maxY: b.maxY + by };
}

export function boundsIntersect(a: Bounds, b: Bounds): boolean {
  return a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;
}

const BEZIER_STEPS = 32;
const CIRCLE_STEPS = 720;

/** Points along a cubic Bézier curve given its four control points. */
export function bezierPoints([p0, p1, p2, p3]: readonly Vec2[]): Vec2[] {
  const points: Vec2[] = [];
  for (let i = 0; i <= BEZIER_STEPS; i++) {
    const t = i / BEZIER_STEPS;
    const u = 1 - t;
    const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    points.push([a * p0![0] + b * p1![0] + c * p2![0] + d * p3![0], a * p0![1] + b * p1![1] + c * p2![1] + d * p3![1]]);
  }
  return points;
}

/** A closed ring of points around a circle. */
export function circlePoints(center: Vec2, radius: number): Vec2[] {
  const points: Vec2[] = [];
  for (let i = 0; i <= CIRCLE_STEPS; i++) {
    const a = (i / CIRCLE_STEPS) * 2 * Math.PI;
    points.push([center[0] + radius * Math.cos(a), center[1] + radius * Math.sin(a)]);
  }
  return points;
}

/** Distance from a point to the segment a–b. */
export function segmentDistance([px, py]: Vec2, [ax, ay]: Vec2, [bx, by]: Vec2): number {
  const [dx, dy] = [bx - ax, by - ay];
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Distance between the segments a–b and c–d; zero when they cross. */
export function segmentsDistance(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  const cross = (o: Vec2, p: Vec2, q: Vec2) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const [d1, d2, d3, d4] = [cross(c, d, a), cross(c, d, b), cross(a, b, c), cross(a, b, d)];
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  return Math.min(segmentDistance(a, c, d), segmentDistance(b, c, d), segmentDistance(c, a, b), segmentDistance(d, a, b));
}
