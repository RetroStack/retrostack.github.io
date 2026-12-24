import type { BoardShape, ChamferCorner, Pad } from "@/tools/schematics/lib/kicad/board/boardTypes";
import { bezierPoints, circlePoints, rotatePoint, segmentDistance, segmentsDistance } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { tessellateArc } from "@/tools/schematics/lib/kicad/common/parseCommon";
import type { Shape } from "@/tools/schematics/lib/render/core/displayList";

/** Filled areas plus round-capped strokes that together cover a pad (KiCad's compound pad shape). */
export interface PadGeometry {
  fills: Shape[];
  strokes: { width: number; points: Vec2[]; closed: boolean }[];
}

/** Round-capped slot or disc: KiCad's `SHAPE_SEGMENT` for holes. */
export interface Slot {
  a: Vec2;
  b: Vec2;
  width: number;
}

const MIN_HALF_LENGTH = 0.0001;
const MAX_ERROR = 0.005;

const CORNERS: { name: ChamferCorner; sign: Vec2; incoming: Vec2 }[] = [
  { name: "top_left", sign: [-1, -1], incoming: [0, -1] },
  { name: "top_right", sign: [1, -1], incoming: [1, 0] },
  { name: "bottom_right", sign: [1, 1], incoming: [0, 1] },
  { name: "bottom_left", sign: [-1, 1], incoming: [-1, 0] },
];

/** `TransformRoundChamferedRectToPolygon` in the pad's own frame. */
export function chamferedRectOutline(size: Vec2, radius: number, chamferRatio: number, chamfered: readonly ChamferCorner[]): Vec2[] {
  const [hx, hy] = [size[0] / 2, size[1] / 2];
  const chamfer = Math.max(0, chamferRatio * Math.min(size[0], size[1]));
  const points: Vec2[] = [];
  CORNERS.forEach(({ name, sign: [sx, sy], incoming }, k) => {
    const corner: Vec2 = [sx * hx, sy * hy];
    const outgoing = CORNERS[(k + 1) % 4]!.incoming;
    if (chamfered.includes(name) && chamfer > 0) {
      points.push([corner[0] - incoming[0] * chamfer, corner[1] - incoming[1] * chamfer]);
      points.push([corner[0] + outgoing[0] * chamfer, corner[1] + outgoing[1] * chamfer]);
    } else if (!chamfered.includes(name) && radius > 0) {
      const center: Vec2 = [sx * (hx - radius), sy * (hy - radius)];
      const at = (degrees: number): Vec2 => [center[0] + radius * Math.cos((degrees * Math.PI) / 180), center[1] + radius * Math.sin((degrees * Math.PI) / 180)];
      points.push(...tessellateArc(at(180 + 90 * k), at(225 + 90 * k), at(270 + 90 * k), MAX_ERROR));
    } else {
      points.push(corner);
    }
  });
  return points;
}

function signedArea(points: readonly Vec2[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i]!;
    const [x2, y2] = points[(i + 1) % points.length]!;
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

/** Moves every edge of a convex polygon inwards by `distance` (a deflate with sharp corners). */
export function insetConvex(points: readonly Vec2[], distance: number): Vec2[] | undefined {
  const turn = Math.sign(signedArea(points));
  if (turn === 0) return undefined;
  const edges = points
    .map((a, i) => {
      const b = points[(i + 1) % points.length]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length === 0) return undefined;
      const normal: Vec2 = [(-(b[1] - a[1]) / length) * turn, ((b[0] - a[0]) / length) * turn];
      return { p: [a[0] + normal[0] * distance, a[1] + normal[1] * distance] as Vec2, d: [b[0] - a[0], b[1] - a[1]] as Vec2 };
    })
    .filter((edge) => edge !== undefined);
  const corners = edges.map((l2, i) => {
    const l1 = edges[(i + edges.length - 1) % edges.length]!;
    const cross = l1.d[0] * l2.d[1] - l1.d[1] * l2.d[0];
    if (Math.abs(cross) < 1e-12) return l2.p;
    const t = ((l2.p[0] - l1.p[0]) * l2.d[1] - (l2.p[1] - l1.p[1]) * l2.d[0]) / cross;
    return [l1.p[0] + l1.d[0] * t, l1.p[1] + l1.d[1] * t] as Vec2;
  });
  // An edge that flipped direction means the polygon collapsed.
  const collapsed = edges.some((edge, i) => {
    const [a, b] = [corners[i]!, corners[(i + 1) % corners.length]!];
    return (b[0] - a[0]) * edge.d[0] + (b[1] - a[1]) * edge.d[1] <= 0;
  });
  return collapsed || corners.length < 3 ? undefined : corners;
}

/**
 * Custom-pad primitives, drawn in the pad's frame with their own widths, each
 * grown by `grow` on every side: a line is that much wider either way, and a
 * filled area gains an outline of twice that width.
 */
function addPrimitive(geometry: PadGeometry, shape: BoardShape, place: (p: Vec2) => Vec2, grow: number): void {
  const stroke = (points: Vec2[], closed: boolean, filled = false) => {
    // A line of no width covers nothing, so there is nothing of it to grow.
    const width = shape.width > 0 || filled ? shape.width + 2 * grow : 0;
    if (width > 0) geometry.strokes.push({ width, points: points.map(place), closed });
  };
  switch (shape.kind) {
    case "line":
      stroke([shape.start, shape.end], false);
      break;
    case "arc":
      stroke(tessellateArc(shape.start, shape.mid, shape.end, MAX_ERROR), false);
      break;
    case "curve":
      stroke(bezierPoints(shape.points), false);
      break;
    case "circle":
      if (shape.fill) geometry.fills.push({ kind: "circle", center: place(shape.center), radius: shape.radius + shape.width / 2 + grow });
      else stroke(circlePoints(shape.center, shape.radius), true);
      break;
    case "rect":
    case "poly": {
      const points: Vec2[] = shape.kind === "rect" ? [shape.start, [shape.end[0], shape.start[1]], shape.end, [shape.start[0], shape.end[1]]] : shape.points;
      if (shape.fill) geometry.fills.push({ kind: "polygon", rings: [points.map(place)] });
      stroke(points, true, shape.fill);
    }
  }
}

/**
 * The pad's shape on one layer grown by `margin` (mask/paste expansion), in board
 * coordinates. Mirrors `PAD::buildEffectiveShape` plus the painter's margin rules:
 * uneven or negative round-rect margins resize the pad, positive margins add round-capped edges.
 * A custom pad grows by `margin[0]`, and is not shrunk by a negative one.
 */
export function padGeometry(pad: Pad, position: Vec2, margin: Vec2 = [0, 0]): PadGeometry | undefined {
  let size = pad.size;
  const ratio = Math.min(Math.max(pad.roundrectRatio ?? 0, 0), 0.5);
  let radius = pad.shape === "roundrect" || pad.shape === "chamfered_rect" ? ratio * Math.min(size[0], size[1]) : 0;
  let m = margin[0];
  if ((margin[0] !== margin[1] && pad.shape !== "custom") || (pad.shape === "roundrect" && m < 0)) {
    size = [size[0] + 2 * margin[0], size[1] + 2 * margin[1]];
    if (size[0] <= 0 || size[1] <= 0) return undefined;
    // KiCad keeps a corner radius within half the shorter side (`PAD::SetRoundRectRadiusRatio`),
    // and so must this: a larger one made the pad taller than its resized height.
    if (pad.shape === "roundrect") radius = Math.min(Math.max(radius + Math.max(margin[0], margin[1]), 0), Math.min(size[0], size[1]) / 2);
    m = 0;
  }
  const offset = pad.drill?.offset ? rotatePoint(pad.drill.offset, [0, 0], pad.angle) : ([0, 0] as Vec2);
  const center: Vec2 = [position[0] + offset[0], position[1] + offset[1]];
  const place = (p: Vec2): Vec2 => {
    const r = rotatePoint(p, [0, 0], pad.angle);
    return [center[0] + r[0], center[1] + r[1]];
  };
  const geometry: PadGeometry = { fills: [], strokes: [] };
  const circle = (r: number) => {
    if (r > 0) geometry.fills.push({ kind: "circle", center, radius: r });
  };
  const polygon = (local: Vec2[] | undefined, grow: number) => {
    if (!local) return;
    if (grow < 0) local = insetConvex(local, -grow);
    if (!local) return;
    const points = local.map(place);
    geometry.fills.push({ kind: "polygon", rings: [points] });
    if (grow > 0) geometry.strokes.push({ width: 2 * grow, points, closed: true });
  };
  const [hx, hy] = [size[0] / 2, size[1] / 2];
  switch (pad.shape) {
    case "circle":
      circle(hx + m);
      break;
    case "oval": {
      if (size[0] === size[1]) {
        circle(hx + m);
        break;
      }
      const halfWidth = Math.min(hx, hy);
      const half = rotatePoint([hx - halfWidth, hy - halfWidth], [0, 0], pad.angle);
      if (2 * (halfWidth + m) > 0) geometry.strokes.push({ width: 2 * (halfWidth + m), points: [[center[0] - half[0], center[1] - half[1]], [center[0] + half[0], center[1] + half[1]]], closed: false });
      break;
    }
    case "rect":
    case "trapezoid":
    case "roundrect": {
      if (radius > 0 && hx - radius < MIN_HALF_LENGTH && hy - radius < MIN_HALF_LENGTH) {
        circle(radius + m);
        break;
      }
      const [ix, iy] = [hx - radius, hy - radius];
      const [dx, dy] = pad.shape === "trapezoid" && pad.rectDelta ? [pad.rectDelta[0] / 2, pad.rectDelta[1] / 2] : [0, 0];
      const corners: Vec2[] = [
        [-ix - dy, iy + dx],
        [ix + dy, iy - dx],
        [ix - dy, -iy + dx],
        [-ix + dy, -iy - dx],
      ];
      if (radius > 0) {
        const points = corners.map(place);
        geometry.fills.push({ kind: "polygon", rings: [points] });
        geometry.strokes.push({ width: 2 * (radius + m), points, closed: true });
      } else {
        polygon(corners, m);
      }
      break;
    }
    case "chamfered_rect":
      polygon(chamferedRectOutline(size, radius, pad.chamferRatio ?? 0, pad.chamfer ?? []), m);
      break;
    case "custom": {
      // KiCad grows the pad's merged outline by the margin. Growing each part by it covers the
      // same area, as growing a union is the union of its grown parts. Shrinking is not: shrunk
      // apart, two parts that only meet would open a seam. So a negative margin leaves a custom
      // pad at its copper size, a margin's width larger than KiCad draws it.
      const grow = Math.max(m, 0);
      if (pad.customAnchor === "rect") polygon(chamferedRectOutline(size, 0, 0, []), grow);
      else circle(hx + grow);
      for (const primitive of pad.primitives ?? []) addPrimitive(geometry, primitive, place, grow);
      break;
    }
  }
  return geometry.fills.length > 0 || geometry.strokes.length > 0 ? geometry : undefined;
}

/** `PAD::GetEffectiveHoleShape`: a disc or an oblong slot centred on the pad position. */
export function padHole(pad: Pad, position: Vec2): Slot | undefined {
  const drill = pad.drill;
  if (!drill || drill.size[0] <= 0) return undefined;
  const [hx, hy] = [drill.size[0] / 2, drill.size[1] / 2];
  const halfWidth = drill.oval ? Math.min(hx, hy) : hx;
  const half = drill.oval ? rotatePoint([hx - halfWidth, hy - halfWidth], [0, 0], pad.angle) : ([0, 0] as Vec2);
  return { a: [position[0] - half[0], position[1] - half[1]], b: [position[0] + half[0], position[1] + half[1]], width: 2 * halfWidth };
}

/** Whether a round-capped segment (a zero-length one is a disc) overlaps the pad's copper. */
export function geometryTouches(geometry: PadGeometry, a: Vec2, b: Vec2, halfWidth: number): boolean {
  const inFill = geometry.fills.some((shape) => {
    if (shape.kind === "circle") return segmentDistance(shape.center, a, b) <= shape.radius + halfWidth;
    const rings = shape.kind === "polygon" ? shape.rings : [shape.points];
    let inside = false;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i]!;
        const [xj, yj] = ring[j]!;
        if (yi > a[1] !== yj > a[1] && a[0] < ((xj - xi) * (a[1] - yi)) / (yj - yi) + xi) inside = !inside;
        if (segmentsDistance(a, b, ring[j]!, ring[i]!) <= halfWidth) return true;
      }
    }
    return inside;
  });
  return (
    inFill ||
    geometry.strokes.some(({ points, width, closed }) =>
      points.some((p, i) => (i + 1 < points.length || closed) && segmentsDistance(a, b, p, points[(i + 1) % points.length]!) <= width / 2 + halfWidth),
    )
  );
}
