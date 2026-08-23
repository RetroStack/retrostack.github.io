/**
 * Content bounds: the smallest box around everything drawn on a schematic -
 * devices (with their pins, under their transforms), wires, junctions and
 * decorations. Used for fit-to-content and for export, which must show the
 * whole schematic regardless of how the canvas happens to be panned.
 */

import type { Decoration, DevicePosition, Point } from "@/tools/logic/lib/types";
import { getDecorationBounds } from "@/tools/logic/lib/decoration-geometry";
import { getDeviceBounds, type DeviceBoundsLayout } from "@/tools/logic/lib/transform-utils";

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface ContentItems {
  devices: Iterable<{ position: DevicePosition; layout: DeviceBoundsLayout }>;
  wires: Iterable<{ points: Point[] }>;
  junctions: Iterable<{ position: Point }>;
  /** Half the size of a drawn junction dot. */
  junctionRadius: number;
  decorations: Iterable<Decoration>;
}

function extend(bounds: Bounds, x: number, y: number): void {
  bounds.minX = Math.min(bounds.minX, x);
  bounds.minY = Math.min(bounds.minY, y);
  bounds.maxX = Math.max(bounds.maxX, x);
  bounds.maxY = Math.max(bounds.maxY, y);
}

/** The box around every item; null when there is nothing on the schematic. */
export function computeContentBounds(items: ContentItems): Bounds | null {
  const bounds: Bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };

  for (const { position, layout } of items.devices) {
    const device = getDeviceBounds(position, layout, position.transform);
    extend(bounds, device.minX, device.minY);
    extend(bounds, device.maxX, device.maxY);
  }
  for (const wire of items.wires) {
    for (const point of wire.points) extend(bounds, point.x, point.y);
  }
  for (const junction of items.junctions) {
    extend(bounds, junction.position.x - items.junctionRadius, junction.position.y - items.junctionRadius);
    extend(bounds, junction.position.x + items.junctionRadius, junction.position.y + items.junctionRadius);
  }
  for (const decoration of items.decorations) {
    const box = getDecorationBounds(decoration);
    extend(bounds, box.x, box.y);
    extend(bounds, box.x + box.width, box.y + box.height);
  }

  return Number.isFinite(bounds.minX) ? bounds : null;
}

/** The SVG viewBox that shows `bounds` with `padding` on every side, at scale 1. */
export function exportViewBox(bounds: Bounds, padding: number): { x: number; y: number; width: number; height: number } {
  return {
    x: bounds.minX - padding,
    y: bounds.minY - padding,
    width: bounds.maxX - bounds.minX + padding * 2,
    height: bounds.maxY - bounds.minY + padding * 2,
  };
}
