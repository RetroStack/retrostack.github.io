/**
 * The cluster map renderer.
 *
 * Pure drawing over the narrow `Canvas2D` interface rather than a real
 * `CanvasRenderingContext2D`, so a recording fake can stand in under Jest -
 * jsdom has no canvas and this project deliberately does not polyfill one.
 *
 * The renderer holds no state. Everything it needs comes in as arguments,
 * which is what lets a dirty repaint and a full repaint share one code path.
 *
 * @module core/screensaver/lib/renderer
 */

import { CELL_GUTTER_PX, MAX_CELL_PX, MIN_CELL_PX } from "@/core/screensaver/lib/constants";
import { BAD_CLUSTER_CROSS, CLUSTER_STYLES, WIN95 } from "@/core/screensaver/lib/palette";
import { CLUSTER_BAD, type Canvas2D, type ClusterState, type GridLayout } from "@/core/screensaver/lib/types";

/**
 * Fit a grid into a box.
 *
 * The cell pitch is always an integer. A fractional cell puts the one-pixel
 * block edges on half-pixel boundaries, and a blurred bevel is the fastest
 * way to stop something reading as Windows 95.
 */
export function computeLayout(
  cssWidth: number,
  cssHeight: number,
  columns: number,
  rows: number,
): GridLayout {
  const safeColumns = Math.max(1, Math.floor(columns));
  const safeRows = Math.max(1, Math.floor(rows));

  const fitting = Math.min(
    Math.floor(Math.max(0, cssWidth) / safeColumns),
    Math.floor(Math.max(0, cssHeight) / safeRows),
  );
  const cell = Math.max(MIN_CELL_PX, Math.min(MAX_CELL_PX, fitting));

  // A box too small for the minimum cell overflows rather than collapsing to
  // nothing; the overlay clips it, which is better than an invisible map.
  const originX = Math.floor((cssWidth - safeColumns * cell) / 2);
  const originY = Math.floor((cssHeight - safeRows * cell) / 2);

  return {
    columns: safeColumns,
    rows: safeRows,
    cell,
    gutter: CELL_GUTTER_PX,
    originX: Math.max(0, originX),
    originY: Math.max(0, originY),
  };
}

/** Where a cluster index lands, in CSS pixels. */
function cellOrigin(layout: GridLayout, index: number): { x: number; y: number } {
  const column = index % layout.columns;
  const row = Math.floor(index / layout.columns);
  return {
    x: layout.originX + column * layout.cell,
    y: layout.originY + row * layout.cell,
  };
}

/** Paint the sunken client area the map sits in. */
export function drawBackground(ctx: Canvas2D, layout: GridLayout, cssWidth: number, cssHeight: number): void {
  ctx.fillStyle = WIN95.clientBackground;
  ctx.fillRect(0, 0, cssWidth, cssHeight);
}

/** Paint one cluster. */
export function drawCluster(ctx: Canvas2D, layout: GridLayout, index: number, state: ClusterState): void {
  const style = CLUSTER_STYLES[state];
  if (!style) return;

  const { x, y } = cellOrigin(layout, index);
  const size = layout.cell - layout.gutter;
  if (size <= 0) return;

  // Clear first: a dirty repaint draws over whatever the previous state left,
  // and a smaller block would otherwise leave a fringe of the old colour.
  ctx.fillStyle = WIN95.clientBackground;
  ctx.fillRect(x, y, layout.cell, layout.cell);

  ctx.fillStyle = style.fill;
  ctx.fillRect(x, y, size, size);

  if (style.edge) {
    ctx.fillStyle = style.edge;
    ctx.fillRect(x, y, size, 1);
    ctx.fillRect(x, y, 1, size);
  }

  if (state === CLUSTER_BAD) {
    ctx.strokeStyle = BAD_CLUSTER_CROSS;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, y + 0.5);
    ctx.lineTo(x + size - 0.5, y + size - 0.5);
    ctx.moveTo(x + size - 0.5, y + 0.5);
    ctx.lineTo(x + 0.5, y + size - 0.5);
    ctx.stroke();
  }
}

/**
 * Paint the map.
 *
 * `dirty === null` repaints everything - the first frame, a resize, or a new
 * pass. Otherwise only the listed indices are drawn, which is what keeps a
 * steady frame at three `fillRect`s instead of a thousand.
 */
export function drawMap(
  ctx: Canvas2D,
  clusters: Uint8Array,
  layout: GridLayout,
  dirty: readonly number[] | null,
  cssWidth = 0,
  cssHeight = 0,
): void {
  const count = Math.min(clusters.length, layout.columns * layout.rows);

  if (dirty === null) {
    drawBackground(ctx, layout, cssWidth, cssHeight);
    for (let index = 0; index < count; index++) {
      drawCluster(ctx, layout, index, clusters[index] as ClusterState);
    }
    return;
  }

  // The same cluster can change twice in one frame (read then write), and
  // painting it twice is wasted work.
  const seen = new Set<number>();
  for (const index of dirty) {
    if (index < 0 || index >= count || seen.has(index)) continue;
    seen.add(index);
    drawCluster(ctx, layout, index, clusters[index] as ClusterState);
  }
}
