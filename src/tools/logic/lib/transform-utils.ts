/**
 * Transform utilities for device rotation and flipping
 *
 * Transform order (important for correctness):
 * 1. Apply flips first (in device's local coordinate space)
 * 2. Then apply rotation
 */

import type {
  Point,
  PinOrientation,
  DeviceRotation,
  DeviceTransform,
} from "@/tools/logic/lib/types";
import { DEFAULT_DEVICE_TRANSFORM } from "@/tools/logic/lib/types";

// ============================================================================
// Basic Transform Operations
// ============================================================================

/**
 * Rotate a point around the origin by the given angle
 * Rotation matches SVG's rotate() transform.
 *
 * SVG uses standard trigonometric rotation:
 * x' = x·cos(θ) - y·sin(θ)
 * y' = x·sin(θ) + y·cos(θ)
 *
 * This gives (in SVG's Y-down coordinate system):
 * - 90°:  (x, y) → (-y, x)   [rotates clockwise visually]
 * - 180°: (x, y) → (-x, -y)
 * - 270°: (x, y) → (y, -x)   [rotates counter-clockwise visually]
 */
export function rotatePoint(point: Point, rotation: DeviceRotation): Point {
  switch (rotation) {
    case 0:
      return { x: point.x, y: point.y };
    case 90:
      // 90°: (x, y) -> (-y, x)
      return { x: -point.y, y: point.x };
    case 180:
      // 180°: (x, y) -> (-x, -y)
      return { x: -point.x, y: -point.y };
    case 270:
      // 270°: (x, y) -> (y, -x)
      return { x: point.y, y: -point.x };
    default:
      return point;
  }
}

/**
 * Rotate a point around a center point by the given angle
 */
export function rotatePointAroundCenter(
  point: Point,
  center: Point,
  rotation: DeviceRotation
): Point {
  // Translate to origin
  const translated = { x: point.x - center.x, y: point.y - center.y };
  // Rotate around origin
  const rotated = rotatePoint(translated, rotation);
  // Translate back
  return { x: rotated.x + center.x, y: rotated.y + center.y };
}

/**
 * Flip a point horizontally (mirror around Y-axis at x=width/2)
 */
export function flipPointHorizontal(point: Point, width: number): Point {
  return { x: width - point.x, y: point.y };
}

/**
 * Flip a point vertically (mirror around X-axis at y=height/2)
 * Note: height is the full height, and y=0 is at the center of the device
 */
export function flipPointVertical(point: Point, height: number): Point {
  return { x: point.x, y: -point.y };
}

// ============================================================================
// Pin Orientation Transforms
// ============================================================================

/**
 * Rotate a pin orientation clockwise by the given angle
 * Pin orientations rotate: left -> down -> right -> up -> left (clockwise)
 */
export function rotatePinOrientation(
  orientation: PinOrientation,
  rotation: DeviceRotation
): PinOrientation {
  const orientations: PinOrientation[] = ["left", "down", "right", "up"];
  const currentIndex = orientations.indexOf(orientation);
  if (currentIndex === -1) return orientation;

  // Calculate rotation steps (each step is 90°)
  const steps = rotation / 90;
  const newIndex = (currentIndex + steps) % 4;
  return orientations[newIndex];
}

/**
 * Flip a pin orientation horizontally (left <-> right)
 */
export function flipPinOrientationH(orientation: PinOrientation): PinOrientation {
  switch (orientation) {
    case "left":
      return "right";
    case "right":
      return "left";
    default:
      return orientation;
  }
}

/**
 * Flip a pin orientation vertically (up <-> down)
 */
export function flipPinOrientationV(orientation: PinOrientation): PinOrientation {
  switch (orientation) {
    case "up":
      return "down";
    case "down":
      return "up";
    default:
      return orientation;
  }
}

// ============================================================================
// Combined Transform Functions
// ============================================================================

/**
 * Transform a pin's relative position within a device
 *
 * This must match exactly what the SVG transform does:
 * `translate(x,y) translate(cx,0) rotate(r) scale(sx,sy) translate(-cx,0)`
 *
 * For a point P, the SVG transform applies (in order):
 * 1. P' = P - (cx, 0)           [translate(-cx, 0)]
 * 2. P'' = scale(P')            [scale]
 * 3. P''' = rotate(P'')         [rotate]
 * 4. P'''' = P''' + (cx, 0)     [translate(cx, 0)]
 * 5. Final = P'''' + (x, y)     [translate(x,y) - done in getPinAbsolutePosition]
 *
 * @param relativePin - Pin position relative to device origin (0, 0)
 * @param width - Device width
 * @param height - Device height (not used, kept for API consistency)
 * @param transform - Device transform to apply
 * @returns Transformed pin position relative to the transformed device origin
 */
export function transformPinPosition(
  relativePin: Point,
  width: number,
  height: number,
  transform: DeviceTransform
): Point {
  // Device center is at (width/2, 0) since devices are drawn with y centered
  const centerX = width / 2;

  // Step 1: Translate to origin (subtract center)
  let point = {
    x: relativePin.x - centerX,
    y: relativePin.y,
  };

  // Step 2: Apply scale (flips)
  if (transform.flipH) {
    point = { x: -point.x, y: point.y };
  }
  if (transform.flipV) {
    point = { x: point.x, y: -point.y };
  }

  // Step 3: Apply rotation
  point = rotatePoint(point, transform.rotation);

  // Step 4: Translate back (add center)
  point = {
    x: point.x + centerX,
    y: point.y,
  };

  return point;
}

/**
 * Transform a pin orientation based on device transform
 * Transform order: flip first, then rotate
 */
export function transformPinOrientation(
  orientation: PinOrientation,
  transform: DeviceTransform
): PinOrientation {
  let result = orientation;

  // Step 1: Apply flips
  if (transform.flipH) {
    result = flipPinOrientationH(result);
  }
  if (transform.flipV) {
    result = flipPinOrientationV(result);
  }

  // Step 2: Apply rotation
  result = rotatePinOrientation(result, transform.rotation);

  return result;
}

/**
 * Get the offset needed to keep the transformed device at the correct position
 * When rotating, the bounding box corner shifts
 */
export function getRotationOffset(
  width: number,
  height: number,
  rotation: DeviceRotation
): { offsetX: number; offsetY: number } {
  switch (rotation) {
    case 0:
      return { offsetX: 0, offsetY: 0 };
    case 90:
      // After 90° CW rotation, the device's top-left corner moves
      return { offsetX: (width - height) / 2, offsetY: -(width - height) / 2 };
    case 180:
      return { offsetX: 0, offsetY: 0 };
    case 270:
      return { offsetX: (width - height) / 2, offsetY: -(width - height) / 2 };
    default:
      return { offsetX: 0, offsetY: 0 };
  }
}

/**
 * Get the dimensions of a device after rotation
 * 90° and 270° rotations swap width and height
 */
export function getTransformedDimensions(
  width: number,
  height: number,
  rotation: DeviceRotation
): { width: number; height: number } {
  if (rotation === 90 || rotation === 270) {
    return { width: height, height: width };
  }
  return { width, height };
}

// ============================================================================
// SVG Transform Generation
// ============================================================================

/**
 * Generate an SVG transform string for rendering a transformed device
 *
 * The transform is applied to the device group and positions the device
 * at the correct location while applying rotation and flip.
 *
 * @param x - Device X position (top-left corner)
 * @param y - Device Y position (center Y)
 * @param width - Original device width
 * @param height - Original device height
 * @param transform - Device transform to apply
 * @returns SVG transform string
 */
export function generateDeviceSVGTransform(
  x: number,
  y: number,
  width: number,
  height: number,
  transform: DeviceTransform
): string {
  const parts: string[] = [];

  // First translate to position
  parts.push(`translate(${x}, ${y})`);

  // Move to center of device for rotation/flip
  const centerX = width / 2;
  const centerY = 0; // Device is drawn centered vertically

  // Apply transforms around center
  if (transform.rotation !== 0 || transform.flipH || transform.flipV) {
    parts.push(`translate(${centerX}, ${centerY})`);

    // Apply rotation
    if (transform.rotation !== 0) {
      parts.push(`rotate(${transform.rotation})`);
    }

    // Apply flips as scale
    if (transform.flipH || transform.flipV) {
      const scaleX = transform.flipH ? -1 : 1;
      const scaleY = transform.flipV ? -1 : 1;
      parts.push(`scale(${scaleX}, ${scaleY})`);
    }

    // Move back from center
    parts.push(`translate(${-centerX}, ${-centerY})`);
  }

  return parts.join(" ");
}

/**
 * Generate a counter-transform for keeping text upright
 *
 * This transform should be applied to text elements within a rotated/flipped
 * device to keep the text readable (right-side up).
 *
 * @param transform - The device transform that needs to be countered
 * @returns SVG transform string that counters the device transform
 */
export function generateTextCounterTransform(transform: DeviceTransform): string {
  const parts: string[] = [];

  // Counter the flip first (scale)
  if (transform.flipH || transform.flipV) {
    const scaleX = transform.flipH ? -1 : 1;
    const scaleY = transform.flipV ? -1 : 1;
    parts.push(`scale(${scaleX}, ${scaleY})`);
  }

  // Counter the rotation
  if (transform.rotation !== 0) {
    parts.push(`rotate(${-transform.rotation})`);
  }

  return parts.join(" ");
}

/**
 * Generate a counter-transform for text at a specific position
 *
 * This applies the counter-rotation/flip around the text's position
 * to keep text upright regardless of device orientation.
 *
 * @param textX - Text X position within the device
 * @param textY - Text Y position within the device
 * @param transform - The device transform that needs to be countered
 * @returns SVG transform string
 */
export function generateTextCounterTransformAtPosition(
  textX: number,
  textY: number,
  transform: DeviceTransform
): string {
  if (transform.rotation === 0 && !transform.flipH && !transform.flipV) {
    return "";
  }

  const parts: string[] = [];

  // Translate to text position
  parts.push(`translate(${textX}, ${textY})`);

  // Apply counter-transform
  parts.push(generateTextCounterTransform(transform));

  // Translate back
  parts.push(`translate(${-textX}, ${-textY})`);

  return parts.join(" ");
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if a transform is the identity transform (no rotation or flip)
 */
export function isIdentityTransform(transform: DeviceTransform | undefined): boolean {
  if (!transform) return true;
  return (
    transform.rotation === 0 &&
    !transform.flipH &&
    !transform.flipV
  );
}

/**
 * Normalize a rotation angle to a valid DeviceRotation (0, 90, 180, 270)
 */
export function normalizeRotation(angle: number): DeviceRotation {
  const normalized = ((angle % 360) + 360) % 360;
  // Round to nearest 90 degrees
  const rounded = Math.round(normalized / 90) * 90;
  return (rounded % 360) as DeviceRotation;
}

/**
 * Read a device rotation from file input.
 *
 * Unlike normalizeRotation, which rounds an in-memory angle to the nearest
 * quarter turn, this refuses anything that is not one: a file saying 45 is
 * corrupt, not approximately 90. Negative and over-full angles are brought
 * into range (-90 reads as 270). Returns null for anything unreadable.
 */
export function parseRotation(raw: unknown): DeviceRotation | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = ((raw % 360) + 360) % 360;
  if (normalized % 90 !== 0) return null;
  return normalized as DeviceRotation;
}

/**
 * Add two rotations and return a valid DeviceRotation
 */
export function addRotation(
  current: DeviceRotation,
  delta: 90 | -90
): DeviceRotation {
  return normalizeRotation(current + delta);
}

/**
 * Create a new transform with an added rotation
 */
export function rotateTransform(
  transform: DeviceTransform,
  direction: "cw" | "ccw"
): DeviceTransform {
  const delta = direction === "cw" ? 90 : -90;
  return {
    ...transform,
    rotation: addRotation(transform.rotation, delta as 90 | -90),
  };
}

/**
 * Create a new transform with toggled horizontal flip
 */
export function flipTransformH(transform: DeviceTransform): DeviceTransform {
  return {
    ...transform,
    flipH: !transform.flipH,
  };
}

/**
 * Create a new transform with toggled vertical flip
 */
export function flipTransformV(transform: DeviceTransform): DeviceTransform {
  return {
    ...transform,
    flipV: !transform.flipV,
  };
}

/** The part of a device layout that bounds need: body size and pin offsets. */
export interface DeviceBoundsLayout {
  width: number;
  height: number;
  pins: Record<string, { x: number; y: number }>;
}

/**
 * The axis-aligned box around a placed device - its body (drawn centred
 * vertically on position.y) and every pin end - under its transform. With no
 * transform this is the classic untransformed bounds; rotation turns the body
 * about its middle and moves the pins with it.
 */
export function getDeviceBounds(
  position: Point,
  layout: DeviceBoundsLayout,
  transform?: DeviceTransform
): { minX: number; minY: number; maxX: number; maxY: number } {
  const effective = getEffectiveTransform(transform);
  // The body's four corners go where the pins go: about the middle of the
  // body, which is where the device is drawn turned. Its sides were swapped
  // and its left edge left at the position, so a body turned a quarter was
  // boxed (width - height) / 2 to one side of where it is drawn.
  const halfHeight = layout.height / 2;
  const corners = [
    { x: 0, y: -halfHeight },
    { x: layout.width, y: -halfHeight },
    { x: 0, y: halfHeight },
    { x: layout.width, y: halfHeight },
  ];
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const pin of [...corners, ...Object.values(layout.pins)]) {
    const moved = transformPinPosition({ x: pin.x, y: pin.y }, layout.width, layout.height, effective);
    bounds.minX = Math.min(bounds.minX, position.x + moved.x);
    bounds.minY = Math.min(bounds.minY, position.y + moved.y);
    bounds.maxX = Math.max(bounds.maxX, position.x + moved.x);
    bounds.maxY = Math.max(bounds.maxY, position.y + moved.y);
  }
  return bounds;
}

/**
 * Get the effective transform, using default if undefined
 */
export function getEffectiveTransform(
  transform: DeviceTransform | undefined
): DeviceTransform {
  return transform ?? DEFAULT_DEVICE_TRANSFORM;
}
