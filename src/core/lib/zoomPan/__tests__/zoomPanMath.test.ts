/**
 * The zoom/pan arithmetic behind every zoomable surface. The invariants here
 * are what users perceive: zooming keeps the thing under the cursor still,
 * fitting shows everything centred with a margin, and the scale never leaves
 * its limits.
 */

import { clampScale, fitBoundsToRect, zoomAboutPoint } from "@/core/lib/zoomPan/zoomPanMath";

const limits = { minScale: 0.1, maxScale: 5 };

/** Where a content point lands in the viewport under a transform. */
function project(t: { scale: number; translateX: number; translateY: number }, x: number, y: number) {
  return { x: x * t.scale + t.translateX, y: y * t.scale + t.translateY };
}

describe("clampScale", () => {
  it("keeps a scale inside its limits", () => {
    expect(clampScale(0.01, limits)).toBe(0.1);
    expect(clampScale(50, limits)).toBe(5);
    expect(clampScale(1.5, limits)).toBe(1.5);
  });
});

describe("zoomAboutPoint", () => {
  const before = { scale: 1, translateX: 30, translateY: -20 };

  it("keeps the content under the cursor in place while zooming in", () => {
    const cursor = { x: 200, y: 150 };
    const underCursor = { x: (cursor.x - before.translateX) / before.scale, y: (cursor.y - before.translateY) / before.scale };
    const after = zoomAboutPoint(before, 2.5, cursor.x, cursor.y);
    expect(after.scale).toBe(2.5);
    expect(project(after, underCursor.x, underCursor.y)).toEqual(cursor);
  });

  it("keeps it in place while zooming out, too", () => {
    const after = zoomAboutPoint(before, 0.5, 80, 90);
    expect(project(after, (80 - 30) / 1, (90 + 20) / 1)).toEqual({ x: 80, y: 90 });
  });

  it("is a no-op at the same scale", () => {
    expect(zoomAboutPoint(before, 1, 400, 300)).toEqual(before);
  });
});

describe("fitBoundsToRect", () => {
  const viewport = { width: 800, height: 600 };

  it("scales to the tighter axis and leaves the padding free", () => {
    // 1000 wide, 100 tall: width is the constraint -> (800 - 80) / 1000 = 0.72
    const t = fitBoundsToRect({ minX: 0, minY: 0, maxX: 1000, maxY: 100 }, viewport, limits);
    expect(t).not.toBeNull();
    expect(t!.scale).toBeCloseTo(0.72);
    expect(project(t!, 0, 0).x).toBeCloseTo(40);
    expect(project(t!, 1000, 0).x).toBeCloseTo(760);
  });

  it("centres the content in the viewport, wherever it sits in content space", () => {
    const t = fitBoundsToRect({ minX: -500, minY: 2000, maxX: -300, maxY: 2100 }, viewport, limits)!;
    const centre = project(t, -400, 2050);
    expect(centre.x).toBeCloseTo(400);
    expect(centre.y).toBeCloseTo(300);
  });

  it("never exceeds the scale limits when fitting tiny content", () => {
    const t = fitBoundsToRect({ minX: 0, minY: 0, maxX: 2, maxY: 2 }, viewport, limits)!;
    expect(t.scale).toBe(5);
  });

  it("honours a custom padding", () => {
    const t = fitBoundsToRect({ minX: 0, minY: 0, maxX: 100, maxY: 100 }, { width: 300, height: 300 }, limits, 0)!;
    expect(t.scale).toBe(3);
    expect(project(t, 0, 0)).toEqual({ x: 0, y: 0 });
  });

  it("returns null for bounds without area, so the caller can reset instead", () => {
    expect(fitBoundsToRect({ minX: 10, minY: 10, maxX: 10, maxY: 50 }, viewport, limits)).toBeNull();
    expect(fitBoundsToRect({ minX: 10, minY: 10, maxX: 50, maxY: 10 }, viewport, limits)).toBeNull();
  });
});
