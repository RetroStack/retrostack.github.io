import type { Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";

/** View of the world (millimetres, y down) in a viewport measured in CSS pixels. */
export interface Camera {
  /** World point shown at the viewport centre. */
  center: Vec2;
  /** CSS pixels per millimetre. */
  scale: number;
  /** Mirror the view horizontally (board seen from the bottom). */
  flipX: boolean;
  width: number;
  height: number;
}

export const MIN_SCALE = 0.05;
export const MAX_SCALE = 5000;

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

export function worldToScreen(camera: Camera, [x, y]: Vec2): Vec2 {
  const sx = camera.flipX ? -camera.scale : camera.scale;
  return [(x - camera.center[0]) * sx + camera.width / 2, (y - camera.center[1]) * camera.scale + camera.height / 2];
}

export function screenToWorld(camera: Camera, [x, y]: Vec2): Vec2 {
  const sx = camera.flipX ? -camera.scale : camera.scale;
  return [(x - camera.width / 2) / sx + camera.center[0], (y - camera.height / 2) / camera.scale + camera.center[1]];
}

/** Zooms by `factor` keeping the world point under `screenPoint` in place. */
export function zoomAt(camera: Camera, screenPoint: Vec2, factor: number): Camera {
  const anchor = screenToWorld(camera, screenPoint);
  const zoomed = { ...camera, scale: clampScale(camera.scale * factor) };
  const moved = screenToWorld(zoomed, screenPoint);
  return { ...zoomed, center: [zoomed.center[0] + anchor[0] - moved[0], zoomed.center[1] + anchor[1] - moved[1]] };
}

/** Moves the content by a screen-space drag of (dx, dy) CSS pixels. */
export function panBy(camera: Camera, dx: number, dy: number): Camera {
  const sx = camera.flipX ? -camera.scale : camera.scale;
  return { ...camera, center: [camera.center[0] - dx / sx, camera.center[1] - dy / camera.scale] };
}

/** Centres `bounds` and scales it to fill the viewport, leaving `margin` (a fraction) free on each side. */
export function fitBounds(camera: Camera, bounds: Bounds, margin = 0.04): Camera {
  const w = Math.max(bounds.maxX - bounds.minX, 1e-6);
  const h = Math.max(bounds.maxY - bounds.minY, 1e-6);
  const scale = clampScale(Math.min(camera.width / w, camera.height / h) * (1 - 2 * margin));
  return { ...camera, scale, center: [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2] };
}

/** World rectangle covered by the viewport. */
export function viewBounds(camera: Camera): Bounds {
  const halfW = camera.width / 2 / camera.scale;
  const halfH = camera.height / 2 / camera.scale;
  return { minX: camera.center[0] - halfW, minY: camera.center[1] - halfH, maxX: camera.center[0] + halfW, maxY: camera.center[1] + halfH };
}

/** Canvas `setTransform` arguments mapping world millimetres to device pixels. */
export function deviceTransform(camera: Camera, dpr: number): [number, number, number, number, number, number] {
  const sx = (camera.flipX ? -camera.scale : camera.scale) * dpr;
  const sy = camera.scale * dpr;
  return [sx, 0, 0, sy, (camera.width / 2) * dpr - camera.center[0] * sx, (camera.height / 2) * dpr - camera.center[1] * sy];
}

/** Canvas `setTransform` arguments that move a picture drawn with camera `from` to where camera `to` shows it. */
export function pictureTransform(from: Camera, to: Camera, dpr: number): [number, number, number, number, number, number] {
  const [a0, , , d0, e0, f0] = deviceTransform(from, dpr);
  const [a1, , , d1, e1, f1] = deviceTransform(to, dpr);
  const [sx, sy] = [a1 / a0, d1 / d0];
  return [sx, 0, 0, sy, e1 - sx * e0, f1 - sy * f0];
}
