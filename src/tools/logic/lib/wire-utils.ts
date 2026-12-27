/**
 * Utility functions for wire manipulation and calculation
 */

import type {
  Point,
  WireSegment,
  WireId,
  Junction,
  JunctionId,
  DeviceId,
  PinConfiguration,
  DeviceTransform,
} from "@/tools/logic/lib/types";
import { formatId } from "@/tools/logic/lib/id-generators";
import { transformPinPosition } from "@/tools/logic/lib/transform-utils";

/** Default grid size for snapping */
export const GRID_SIZE = 10;

/** Hit radius for pin detection */
export const PIN_HIT_RADIUS = 8;

/** Wire stroke width */
export const WIRE_STROKE_WIDTH = 2;

/**
 * Snap a coordinate to the grid
 */
export function snapToGrid(value: number, gridSize: number = GRID_SIZE): number {
  return Math.round(value / gridSize) * gridSize;
}

/**
 * Snap a point to the grid
 */
export function snapPointToGrid(point: Point, gridSize: number = GRID_SIZE): Point {
  return {
    x: snapToGrid(point.x, gridSize),
    y: snapToGrid(point.y, gridSize),
  };
}

/**
 * Create an orthogonal path from start to end
 * Uses 2-segment L-shape routing when endpoints differ in both X and Y:
 * - H-then-V pattern when horizontal distance is larger
 * - V-then-H pattern when vertical distance is larger
 */
export function createOrthogonalPath(start: Point, end: Point): Point[] {
  // If points are the same, return just the point
  if (start.x === end.x && start.y === end.y) {
    return [start];
  }

  // If already aligned horizontally or vertically, just two points
  if (start.x === end.x || start.y === end.y) {
    return [start, end];
  }

  // Both X and Y differ - use 2-segment L-shape routing
  const dx = Math.abs(end.x - start.x);
  const dy = Math.abs(end.y - start.y);

  if (dx >= dy) {
    // Horizontal is longer: H then V pattern
    // Goes horizontal first to end.x, then vertical to end.y
    const midPoint: Point = { x: end.x, y: start.y };
    return [start, midPoint, end];
  } else {
    // Vertical is longer: V then H pattern
    // Goes vertical first to end.y, then horizontal to end.x
    const midPoint: Point = { x: start.x, y: end.y };
    return [start, midPoint, end];
  }
}

/**
 * Calculate the distance between two points
 */
export function distance(p1: Point, p2: Point): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Check if a point is near a line segment (for hit detection)
 */
export function pointNearLineSegment(
  point: Point,
  lineStart: Point,
  lineEnd: Point,
  threshold: number = PIN_HIT_RADIUS
): boolean {
  const lineLength = distance(lineStart, lineEnd);
  if (lineLength === 0) {
    return distance(point, lineStart) <= threshold;
  }

  // Calculate projection of point onto line segment
  const t = Math.max(
    0,
    Math.min(
      1,
      ((point.x - lineStart.x) * (lineEnd.x - lineStart.x) +
        (point.y - lineStart.y) * (lineEnd.y - lineStart.y)) /
        (lineLength * lineLength)
    )
  );

  const projection: Point = {
    x: lineStart.x + t * (lineEnd.x - lineStart.x),
    y: lineStart.y + t * (lineEnd.y - lineStart.y),
  };

  return distance(point, projection) <= threshold;
}

/**
 * Check if a point is near any segment of a wire
 */
export function isPointNearWire(point: Point, wire: WireSegment, threshold: number = PIN_HIT_RADIUS): boolean {
  for (let i = 0; i < wire.points.length - 1; i++) {
    if (pointNearLineSegment(point, wire.points[i], wire.points[i + 1], threshold)) {
      return true;
    }
  }
  return false;
}

/**
 * Get the absolute position of a pin on a device
 *
 * @param devicePosition - The device's position (x, y)
 * @param pinConfig - The pin configuration for the device
 * @param pinName - The name of the pin to get the position of
 * @param deviceWidth - Optional device width (required for transform)
 * @param deviceHeight - Optional device height (required for transform)
 * @param transform - Optional device transform (rotation/flip)
 * @returns The absolute position of the pin, or null if pin not found
 */
export function getPinAbsolutePosition(
  devicePosition: Point,
  pinConfig: PinConfiguration,
  pinName: string,
  deviceWidth?: number,
  deviceHeight?: number,
  transform?: DeviceTransform
): Point | null {
  // A name every object answers to, 'toString' or 'constructor', is no pin:
  // it was read as one, and the point that came back was not a number.
  if (!Object.hasOwn(pinConfig, pinName)) return null;
  const pin = pinConfig[pinName];
  if (!pin) return null;

  // Get the relative pin position
  let relativePos = { x: pin.x, y: pin.y };

  // Apply transform if provided (requires width/height)
  if (transform && deviceWidth !== undefined && deviceHeight !== undefined) {
    relativePos = transformPinPosition(
      relativePos,
      deviceWidth,
      deviceHeight,
      transform
    );
  }

  return {
    x: devicePosition.x + relativePos.x,
    y: devicePosition.y + relativePos.y,
  };
}

/**
 * Generate a path string for SVG from wire points
 */
export function generateWirePath(points: Point[]): string {
  if (points.length < 2) return "";

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    path += ` L ${points[i].x} ${points[i].y}`;
  }
  return path;
}

/**
 * Generate a new wire ID
 */
export function generateWireId(nextId: number): WireId {
  return formatId("W", nextId);
}

/**
 * Simplify a wire path by removing collinear intermediate points
 * Used after device dragging to clean up wire paths
 */
export function simplifyWirePath(points: Point[]): Point[] {
  if (points.length <= 2) return points;

  const simplified: Point[] = [points[0]];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = simplified[simplified.length - 1];
    const curr = points[i];
    const next = points[i + 1];

    // Check if points are collinear
    const isHorizontalLine = prev.y === curr.y && curr.y === next.y;
    const isVerticalLine = prev.x === curr.x && curr.x === next.x;

    // Only keep the point if it's a bend (not collinear)
    if (!isHorizontalLine && !isVerticalLine) {
      simplified.push(curr);
    }
  }

  simplified.push(points[points.length - 1]);
  return simplified;
}

/**
 * Update wire endpoints when a device is moved
 * Returns updated wire points maintaining orthogonal routing, for a path of
 * any length
 */
export function updateWireForDeviceMove(
  wire: WireSegment,
  movedDeviceId: DeviceId,
  newPinPosition: Point,
  isFromPin: boolean
): Point[] {
  const points = [...wire.points];
  const end = points[points.length - 1];
  const start = points[0];

  // For 4-point (3-segment) paths, recalculate the midpoints
  if (points.length === 4) {
    const mid1 = points[1];
    const isHVH = start.y === mid1.y; // H-V-H pattern

    if (isFromPin) {
      // Moving start point
      const newStart = newPinPosition;
      const newEnd = end;
      const midX = isHVH ? snapToGrid((newStart.x + newEnd.x) / 2) : mid1.x;
      const midY = isHVH ? mid1.y : snapToGrid((newStart.y + newEnd.y) / 2);

      if (isHVH) {
        // H-V-H pattern
        points[0] = newStart;
        points[1] = { x: midX, y: newStart.y };
        points[2] = { x: midX, y: newEnd.y };
      } else {
        // V-H-V pattern
        points[0] = newStart;
        points[1] = { x: newStart.x, y: midY };
        points[2] = { x: newEnd.x, y: midY };
      }
    } else {
      // Moving end point
      const newEnd = newPinPosition;
      const newStart = start;
      const midX = isHVH ? snapToGrid((newStart.x + newEnd.x) / 2) : mid1.x;
      const midY = isHVH ? mid1.y : snapToGrid((newStart.y + newEnd.y) / 2);

      if (isHVH) {
        // H-V-H pattern
        points[1] = { x: midX, y: newStart.y };
        points[2] = { x: midX, y: newEnd.y };
        points[3] = newEnd;
      } else {
        // V-H-V pattern
        points[1] = { x: newStart.x, y: midY };
        points[2] = { x: newEnd.x, y: midY };
        points[3] = newEnd;
      }
    }

    return simplifyWirePath(points);
  }

  // Handle 3-point paths, and every longer one: the end goes to the pin, and
  // the corner next to it goes with it along the end stretch's fixed axis.
  // Past four points only the end was moved, and the stretch from the pin to
  // the next corner ran askew.
  if (points.length >= 3) {
    if (isFromPin) {
      // Update start of wire
      const oldStart = points[0];
      points[0] = newPinPosition;

      // Determine if original was H-then-V or V-then-H
      const wasHorizontalFirst = oldStart.y === points[1].y;
      if (wasHorizontalFirst) {
        // Keep horizontal first: update mid Y to new start Y
        points[1] = { x: points[1].x, y: newPinPosition.y };
      } else {
        // Keep vertical first: update mid X to new start X
        points[1] = { x: newPinPosition.x, y: points[1].y };
      }
    } else {
      // Update end of wire
      const oldEnd = points[points.length - 1];
      points[points.length - 1] = newPinPosition;

      const midIdx = points.length - 2;
      const wasHorizontalLast = oldEnd.y === points[midIdx].y;
      if (wasHorizontalLast) {
        // Keep horizontal last: update mid Y to new end Y
        points[midIdx] = { x: points[midIdx].x, y: newPinPosition.y };
      } else {
        // Keep vertical last: update mid X to new end X
        points[midIdx] = { x: newPinPosition.x, y: points[midIdx].y };
      }
    }

    return simplifyWirePath(points);
  }

  // Handle 2-point paths - need to add intermediate point to keep orthogonal
  if (points.length === 2) {
    const otherEnd = isFromPin ? end : start;
    const newPos = newPinPosition;

    // Check if already aligned (no intermediate point needed)
    if (newPos.x === otherEnd.x || newPos.y === otherEnd.y) {
      if (isFromPin) {
        return [newPos, otherEnd];
      } else {
        return [otherEnd, newPos];
      }
    }

    // Need to add a corner point to maintain orthogonal routing
    // Determine the original orientation
    const wasHorizontal = start.y === end.y;
    const wasVertical = start.x === end.x;

    if (isFromPin) {
      // Moving the start point
      if (wasHorizontal) {
        // Original was horizontal, keep H-then-V pattern
        const corner: Point = { x: otherEnd.x, y: newPos.y };
        return [newPos, corner, otherEnd];
      } else if (wasVertical) {
        // Original was vertical, keep V-then-H pattern
        const corner: Point = { x: newPos.x, y: otherEnd.y };
        return [newPos, corner, otherEnd];
      } else {
        // Original was already diagonal (shouldn't happen), use H-then-V
        const corner: Point = { x: otherEnd.x, y: newPos.y };
        return [newPos, corner, otherEnd];
      }
    } else {
      // Moving the end point
      if (wasHorizontal) {
        // Original was horizontal, keep H-then-V pattern
        const corner: Point = { x: newPos.x, y: otherEnd.y };
        return [otherEnd, corner, newPos];
      } else if (wasVertical) {
        // Original was vertical, keep V-then-H pattern
        const corner: Point = { x: otherEnd.x, y: newPos.y };
        return [otherEnd, corner, newPos];
      } else {
        // Original was already diagonal (shouldn't happen), use H-then-V
        const corner: Point = { x: newPos.x, y: otherEnd.y };
        return [otherEnd, corner, newPos];
      }
    }
  }

  // Fallback for a wire of one point - just update the endpoint
  if (isFromPin) {
    points[0] = newPinPosition;
  } else {
    points[points.length - 1] = newPinPosition;
  }

  return simplifyWirePath(points);
}

/**
 * Calculate the bounding box of a device including its pins
 * Note: Devices are drawn centered vertically (y from -height/2 to +height/2)
 */
export function getDeviceBoundsWithPins(
  position: Point,
  width: number,
  height: number,
  pinConfiguration: PinConfiguration
): { minX: number; minY: number; maxX: number; maxY: number } {
  // Devices are drawn centered vertically around position.y
  let minX = position.x;
  let minY = position.y - height / 2;
  let maxX = position.x + width;
  let maxY = position.y + height / 2;

  // Extend bounds to include pin positions
  for (const pinDef of Object.values(pinConfiguration)) {
    const pinX = position.x + pinDef.x;
    const pinY = position.y + pinDef.y;
    minX = Math.min(minX, pinX);
    minY = Math.min(minY, pinY);
    maxX = Math.max(maxX, pinX);
    maxY = Math.max(maxY, pinY);
  }

  return { minX, minY, maxX, maxY };
}

// ============================================================================
// Junction-related utilities
// ============================================================================

/**
 * Generate a new junction ID
 */
export function generateJunctionId(nextId: number): JunctionId {
  return formatId("J", nextId);
}

/**
 * Find the nearest point on a line segment to a given point
 * Returns the projection of the point onto the segment, clamped to segment bounds
 */
export function findNearestPointOnLineSegment(
  point: Point,
  segmentStart: Point,
  segmentEnd: Point
): Point {
  const dx = segmentEnd.x - segmentStart.x;
  const dy = segmentEnd.y - segmentStart.y;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    // Segment is a point
    return { ...segmentStart };
  }

  // Calculate projection parameter (0-1 along segment)
  const t = Math.max(
    0,
    Math.min(
      1,
      ((point.x - segmentStart.x) * dx + (point.y - segmentStart.y) * dy) / lengthSquared
    )
  );

  return {
    x: segmentStart.x + t * dx,
    y: segmentStart.y + t * dy,
  };
}

/**
 * A point of a segment, brought to the grid without leaving the segment.
 *
 * Where the grid point nearest to it is on the segment, that is the answer,
 * as it always was. It is not on a wire that is itself off the grid, which
 * is every wire seeded between two pins: there the point is brought to the
 * grid along the wire only, and kept between the segment's ends. Snapped
 * both ways it left the wire, and a junction dropped on such a wire could
 * not be placed.
 */
/** How far from a segment a point may be and still be on it, for a point that is to be on the wire. */
export const ON_SEGMENT = 0.01;

function snapOntoSegment(point: Point, start: Point, end: Point): Point {
  const snapped = snapPointToGrid(point);
  // On the segment, not within 2 of it: a wire 2 off the grid, the row of a
  // two-input gate's pin, was given the grid point beside it.
  if (pointNearLineSegment(snapped, start, end, ON_SEGMENT)) return snapped;
  const between = (value: number, a: number, b: number) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), value));
  if (start.y === end.y) return { x: between(snapped.x, start.x, end.x), y: start.y };
  if (start.x === end.x) return { x: start.x, y: between(snapped.y, start.y, end.y) };
  return findNearestPointOnLineSegment(point, start, end);
}

/**
 * Find the nearest point on a wire to a given click point
 * Returns the point on the wire, snapped to the grid along it, and the segment index
 */
export function findNearestPointOnWire(
  clickPoint: Point,
  wire: WireSegment
): { point: Point; segmentIndex: number; distance: number } | null {
  if (wire.points.length < 2) return null;

  let bestPoint: Point | null = null;
  let bestSegmentIndex = -1;
  let bestDistance = Infinity;

  for (let i = 0; i < wire.points.length - 1; i++) {
    const nearestOnSegment = findNearestPointOnLineSegment(
      clickPoint,
      wire.points[i],
      wire.points[i + 1]
    );
    const dist = distance(clickPoint, nearestOnSegment);

    if (dist < bestDistance) {
      bestDistance = dist;
      bestPoint = nearestOnSegment;
      bestSegmentIndex = i;
    }
  }

  if (bestPoint === null) return null;

  const snappedPoint = snapOntoSegment(bestPoint, wire.points[bestSegmentIndex], wire.points[bestSegmentIndex + 1]);

  return {
    point: snappedPoint,
    segmentIndex: bestSegmentIndex,
    distance: bestDistance,
  };
}

// ============================================================================
// Wire Segment Dragging Utilities
// ============================================================================

/**
 * Determine the axis of a wire segment (horizontal or vertical)
 */
export function getSegmentAxis(
  start: Point,
  end: Point
): "horizontal" | "vertical" | "diagonal" {
  const dx = Math.abs(end.x - start.x);
  const dy = Math.abs(end.y - start.y);

  if (dy < 1) return "horizontal";
  if (dx < 1) return "vertical";
  return "diagonal";
}

/**
 * Update wire points when dragging a segment
 * Maintains orthogonal constraint by moving perpendicular to the segment axis
 */
export function updateWirePointsOnDrag(
  originalPoints: Point[],
  segmentIndex: number,
  axis: "horizontal" | "vertical",
  dragDelta: Point
): Point[] {
  const points = originalPoints.map((p) => ({ ...p }));

  if (segmentIndex < 0 || segmentIndex >= points.length - 1) {
    return points;
  }

  // For horizontal segments, only allow vertical movement
  // For vertical segments, only allow horizontal movement
  //
  // The two points of the segment land on the grid, along the drag. Every
  // point of the wire was snapped, both ways: an end on a pin that is off
  // the grid left its pin by up to 5. And nothing moves until the pointer
  // has, or picking a segment up would shift one that is off the grid.
  const along = axis === "horizontal" ? "y" : "x";
  const delta = dragDelta[along];
  if (delta === 0) return points;
  const moved = Math.round((points[segmentIndex][along] + delta) / GRID_SIZE) * GRID_SIZE;
  points[segmentIndex][along] = moved;
  points[segmentIndex + 1][along] = moved;

  return points;
}

/**
 * Simplify wire path by merging collinear segments
 * Removes redundant points where the direction doesn't change
 */
export function simplifyWirePathAfterDrag(points: Point[]): Point[] {
  if (points.length < 3) return points;

  const result: Point[] = [points[0]];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = result[result.length - 1];
    const curr = points[i];
    const next = points[i + 1];

    // Check if prev -> curr -> next are collinear
    const prevAxis = getSegmentAxis(prev, curr);
    const nextAxis = getSegmentAxis(curr, next);

    // If they're on the same axis, skip the middle point
    if (prevAxis === nextAxis && prevAxis !== "diagonal") {
      continue;
    }

    result.push(curr);
  }

  result.push(points[points.length - 1]);

  return result;
}

/**
 * Find which segment of a wire was clicked
 * Returns the segment index and axis, or null if not on any segment
 */
export function findClickedWireSegment(
  point: Point,
  wire: WireSegment,
  tolerance: number = PIN_HIT_RADIUS
): { segmentIndex: number; axis: "horizontal" | "vertical" } | null {
  for (let i = 0; i < wire.points.length - 1; i++) {
    const start = wire.points[i];
    const end = wire.points[i + 1];

    if (pointNearLineSegment(point, start, end, tolerance)) {
      const axis = getSegmentAxis(start, end);
      if (axis !== "diagonal") {
        return { segmentIndex: i, axis };
      }
    }
  }

  return null;
}

/**
 * Check if a point is near a floating wire endpoint: one on no pin, and on
 * no junction where another wire meets it.
 *
 * A wire drawn into empty space ends on a junction of its own, which holds
 * that wire and nothing else. With `junctions` given, such an end is loose
 * too, and the junction it gives up is named: an end on any junction was
 * taken for attached, so the one loose end a user draws was never found.
 */
export function findFloatingWireEndpointNear(
  point: Point,
  wires: Map<WireId, WireSegment>,
  tolerance: number = PIN_HIT_RADIUS,
  junctions?: ReadonlyMap<JunctionId, Pick<Junction, "wireIds">>
): { wireId: WireId; end: "from" | "to"; position: Point; junctionId?: JunctionId } | null {
  for (const [wireId, wire] of wires) {
    if (wire.points.length === 0) continue;
    const ends = [
      { end: "from" as const, pin: wire.fromPin, junctionId: wire.fromJunction, position: wire.points[0] },
      { end: "to" as const, pin: wire.toPin, junctionId: wire.toJunction, position: wire.points[wire.points.length - 1] },
    ];
    for (const { end, pin, junctionId, position } of ends) {
      if (pin || distance(point, position) > tolerance) continue;
      if (!junctionId) return { wireId, end, position };
      // A junction that no other wire meets is a place for this end, and no more.
      const meeting = junctions?.get(junctionId)?.wireIds;
      if (meeting && meeting.every((id) => id === wireId)) return { wireId, end, position, junctionId };
    }
  }

  return null;
}
