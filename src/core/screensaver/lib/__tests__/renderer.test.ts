import { MAX_CELL_PX, MIN_CELL_PX } from "../constants";
import { BAD_CLUSTER_CROSS, CLUSTER_STYLES, WIN95 } from "../palette";
import { computeLayout, drawCluster, drawMap } from "../renderer";
import {
  CLUSTER_BAD,
  CLUSTER_FREE,
  CLUSTER_OPTIMIZED,
  CLUSTER_USED,
  type Canvas2D,
  type ClusterState,
} from "../types";

interface FillCall {
  style: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * A recording stand-in for a 2D context. jsdom has no canvas, so the only way
 * to assert what the renderer draws is to hand it something that writes the
 * calls down.
 */
function createRecordingContext() {
  const fills: FillCall[] = [];
  const strokes: string[] = [];
  const ctx: Canvas2D = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 0,
    fillRect(x, y, w, h) {
      fills.push({ style: ctx.fillStyle, x, y, w, h });
    },
    strokeRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {
      strokes.push(ctx.strokeStyle);
    },
  };
  return { ctx, fills, strokes };
}

/**
 * The block bodies among the recorded fills.
 *
 * Filtering by colour alone does not work: free space is white, which is also
 * the client background, so the per-cell clear and the page background would
 * both be counted as blocks. A body is the only fill drawn at the cell size
 * minus the gutter.
 */
function bodiesOf(fills: FillCall[], cell: number, gutter: number): FillCall[] {
  const size = cell - gutter;
  return fills.filter((f) => f.w === size && f.h === size);
}

describe("computeLayout", () => {
  it("picks an integer cell that fits the box", () => {
    const layout = computeLayout(400, 200, 40, 10);
    expect(Number.isInteger(layout.cell)).toBe(true);
    expect(layout.columns * layout.cell).toBeLessThanOrEqual(400);
    expect(layout.rows * layout.cell).toBeLessThanOrEqual(200);
  });

  it("clamps the cell to the documented bounds", () => {
    expect(computeLayout(10_000, 10_000, 10, 10).cell).toBe(MAX_CELL_PX);
    expect(computeLayout(20, 20, 40, 10).cell).toBe(MIN_CELL_PX);
  });

  it("centres the grid within the box", () => {
    const layout = computeLayout(500, 300, 40, 10);
    const usedWidth = layout.columns * layout.cell;
    expect(layout.originX).toBe(Math.floor((500 - usedWidth) / 2));
    expect(layout.originX).toBeGreaterThan(0);
  });

  it("never returns a negative origin when the grid overflows", () => {
    const layout = computeLayout(20, 20, 40, 10);
    expect(layout.originX).toBeGreaterThanOrEqual(0);
    expect(layout.originY).toBeGreaterThanOrEqual(0);
  });

  it("does not throw on a degenerate box", () => {
    expect(() => computeLayout(0, 0, 40, 10)).not.toThrow();
    const layout = computeLayout(0, 0, 0, 0);
    expect(layout.columns).toBeGreaterThanOrEqual(1);
    expect(layout.rows).toBeGreaterThanOrEqual(1);
  });
});

describe("drawCluster", () => {
  const layout = computeLayout(400, 100, 40, 10);

  it("paints the palette fill for its state at the right position", () => {
    const { ctx, fills } = createRecordingContext();
    drawCluster(ctx, layout, 0, CLUSTER_USED);
    const body = fills.find((f) => f.style === CLUSTER_STYLES[CLUSTER_USED].fill);
    expect(body).toBeDefined();
    expect(body?.x).toBe(layout.originX);
    expect(body?.y).toBe(layout.originY);
    expect(body?.w).toBe(layout.cell - layout.gutter);
  });

  it("places a cluster on the correct row and column", () => {
    const { ctx, fills } = createRecordingContext();
    const index = layout.columns + 3; // second row, fourth column
    drawCluster(ctx, layout, index, CLUSTER_OPTIMIZED);
    const body = fills.find((f) => f.style === CLUSTER_STYLES[CLUSTER_OPTIMIZED].fill);
    expect(body?.x).toBe(layout.originX + 3 * layout.cell);
    expect(body?.y).toBe(layout.originY + layout.cell);
  });

  it("clears the cell before painting so a repaint leaves no fringe", () => {
    // A dirty repaint draws over the previous state; without the clear, the
    // one-pixel gutter would keep the old colour.
    const { ctx, fills } = createRecordingContext();
    drawCluster(ctx, layout, 5, CLUSTER_FREE);
    expect(fills[0].style).toBe(WIN95.clientBackground);
    expect(fills[0].w).toBe(layout.cell);
  });

  it("draws the lit edge for states that have one, and not for those that do not", () => {
    const { ctx: withEdge, fills: edgeFills } = createRecordingContext();
    drawCluster(withEdge, layout, 0, CLUSTER_USED);
    expect(edgeFills.some((f) => f.style === CLUSTER_STYLES[CLUSTER_USED].edge)).toBe(true);

    const { ctx: flat, fills: flatFills } = createRecordingContext();
    drawCluster(flat, layout, 0, CLUSTER_BAD);
    expect(CLUSTER_STYLES[CLUSTER_BAD].edge).toBeNull();
    expect(flatFills).toHaveLength(2); // clear + body only
  });

  it("crosses a damaged cluster", () => {
    const { ctx, strokes } = createRecordingContext();
    drawCluster(ctx, layout, 0, CLUSTER_BAD);
    expect(strokes).toContain(BAD_CLUSTER_CROSS);
  });

  it("ignores an unknown state rather than throwing", () => {
    const { ctx, fills } = createRecordingContext();
    expect(() => drawCluster(ctx, layout, 0, 99 as unknown as ClusterState)).not.toThrow();
    expect(fills).toHaveLength(0);
  });
});

describe("drawMap", () => {
  const layout = computeLayout(400, 100, 40, 10);
  const clusters = new Uint8Array(layout.columns * layout.rows);

  it("repaints the background and every cluster when dirty is null", () => {
    const { ctx, fills } = createRecordingContext();
    drawMap(ctx, clusters, layout, null, 400, 100);
    const background = fills.find((f) => f.w === 400 && f.h === 100);
    expect(background?.style).toBe(WIN95.clientBackground);
    // Every cluster contributes a clear plus a body; free clusters add an edge.
    expect(bodiesOf(fills, layout.cell, layout.gutter)).toHaveLength(clusters.length);
  });

  it("draws only the listed clusters and no background when dirty is given", () => {
    const { ctx, fills } = createRecordingContext();
    drawMap(ctx, clusters, layout, [3, 17]);
    expect(fills.some((f) => f.w === 400 && f.h === 100)).toBe(false);
    expect(bodiesOf(fills, layout.cell, layout.gutter)).toHaveLength(2);
  });

  it("paints a cluster once even when it changed twice in a frame", () => {
    // A read then a write in the same frame both mark the same index.
    const { ctx, fills } = createRecordingContext();
    drawMap(ctx, clusters, layout, [7, 7, 7]);
    expect(bodiesOf(fills, layout.cell, layout.gutter)).toHaveLength(1);
  });

  it("ignores out-of-range dirty indices", () => {
    const { ctx, fills } = createRecordingContext();
    expect(() => drawMap(ctx, clusters, layout, [-1, 99_999])).not.toThrow();
    expect(fills).toHaveLength(0);
  });

  it("draws nothing beyond the grid when the array is larger than the layout", () => {
    const oversized = new Uint8Array(clusters.length + 50);
    const { ctx, fills } = createRecordingContext();
    drawMap(ctx, oversized, layout, null, 400, 100);
    expect(bodiesOf(fills, layout.cell, layout.gutter)).toHaveLength(layout.columns * layout.rows);
  });

  it("reflects each cluster's own state", () => {
    const mixed = new Uint8Array(layout.columns * layout.rows);
    mixed[0] = CLUSTER_USED;
    mixed[1] = CLUSTER_OPTIMIZED;
    const { ctx, fills } = createRecordingContext();
    drawMap(ctx, mixed, layout, [0, 1]);
    expect(fills.some((f) => f.style === CLUSTER_STYLES[CLUSTER_USED].fill)).toBe(true);
    expect(fills.some((f) => f.style === CLUSTER_STYLES[CLUSTER_OPTIMIZED].fill)).toBe(true);
  });
});
