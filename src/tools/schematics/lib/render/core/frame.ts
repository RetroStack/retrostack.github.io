import { boundsIntersect, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Rgba } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { viewBounds, type Camera } from "@/tools/schematics/lib/render/core/camera";
import type { DisplayBatch, DisplayList } from "@/tools/schematics/lib/render/core/displayList";

/** How a batch relates to the current net highlight. */
export type HighlightState = "normal" | "highlighted" | "dimmed";

export interface Halo {
  color: Rgba;
  /** Width added to the stroke, in millimetres plus screen pixels. */
  extraWidth: number;
  extraPixels: number;
}

/** View-specific styling: KiCad's schematic and board painters differ here. */
export interface RenderPolicy {
  background: Rgba;
  /** Layers from bottom to top; unlisted layers are not drawn. */
  layerOrder: readonly string[];
  /** Colour for a batch, or null to hide it. */
  color(batch: DisplayBatch, state: HighlightState): Rgba | null;
  /** Halo for highlighted batches, drawn above everything else. */
  halo?(batch: DisplayBatch): Halo | null;
}

export interface DrawOp {
  batch: DisplayBatch;
  mode: "stroke" | "fill";
  color: Rgba;
  /** World units; already clamped to at least one device pixel. */
  lineWidth: number;
}

/** How much of `bounds` lies in `view`, as a share of its area; a side without extent counts as inside. */
function shareInView(bounds: Bounds, view: Bounds): number {
  const along = (min: number, max: number, from: number, to: number) => (max > min ? Math.max(0, Math.min(max, to) - Math.max(min, from)) / (max - min) : 1);
  return along(bounds.minX, bounds.maxX, view.minX, view.maxX) * along(bounds.minY, bounds.maxY, view.minY, view.maxY);
}

/** A batch mostly out of view is drawn by its tiles in view; otherwise whole, in one call. */
function partsToDraw(batch: DisplayBatch, view: Bounds): readonly DisplayBatch[] {
  if (!batch.tiles || shareInView(batch.bounds, view) >= 0.5) return [batch];
  return batch.tiles.filter((tile) => boundsIntersect(tile.bounds, view));
}

/**
 * Decides what one frame draws: layer order, zoom-dependent detail, viewport
 * culling (by tile for board-wide batches mostly out of view), highlight colours,
 * a one-device-pixel minimum stroke and halos last.
 */
export function planFrame(
  list: DisplayList,
  camera: Camera,
  dpr: number,
  policy: RenderPolicy,
  highlight: ReadonlySet<number>,
): DrawOp[] {
  const view = viewBounds(camera);
  const minWidth = 1 / (camera.scale * dpr);
  const active = highlight.size > 0;
  const ops: DrawOp[] = [];
  const halos: DrawOp[] = [];
  for (const layer of policy.layerOrder) {
    for (const batch of list.layers.get(layer) ?? []) {
      if (camera.scale < batch.minScale || !boundsIntersect(batch.bounds, view)) continue;
      const lit = active && batch.net >= 0 && highlight.has(batch.net);
      const color = policy.color(batch, active ? (lit ? "highlighted" : "dimmed") : "normal");
      if (!color) continue;
      const stroked = batch.mode === "stroke" ? Math.max(batch.width, minWidth) : 0;
      const halo = lit ? policy.halo?.(batch) : null;
      for (const part of partsToDraw(batch, view)) {
        ops.push({ batch: part, mode: batch.mode, color, lineWidth: stroked });
        if (halo) halos.push({ batch: part, mode: "stroke", color: halo.color, lineWidth: stroked + halo.extraWidth + halo.extraPixels / camera.scale });
      }
    }
  }
  return ops.concat(halos);
}
