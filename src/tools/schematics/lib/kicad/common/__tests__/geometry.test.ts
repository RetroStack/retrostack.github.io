/** @jest-environment node */
import { bezierPoints, boundsIntersect, circlePoints, inflateBounds, mergeBounds, pointsBounds, ringsBounds, rotatePoint, segmentDistance, segmentsDistance } from "@/tools/schematics/lib/kicad/common/geometry";

describe("bounds", () => {
  it("covers points and merges boxes", () => {
    const a = pointsBounds([
      [1, 5],
      [-2, 3],
      [4, 4],
    ])!;
    expect(a).toEqual({ minX: -2, minY: 3, maxX: 4, maxY: 5 });
    expect(pointsBounds([])).toBeUndefined();
    expect(mergeBounds(a, { minX: 0, minY: -1, maxX: 9, maxY: 2 })).toEqual({ minX: -2, minY: -1, maxX: 9, maxY: 5 });
    expect(mergeBounds(undefined, a)).toEqual(a);
    expect(pointsBounds(new Set<[number, number]>([[1, 1], [3, -2]]))).toEqual({ minX: 1, minY: -2, maxX: 3, maxY: 1 });
  });

  it("covers every ring of a polygon, skipping empty ones", () => {
    expect(ringsBounds([[], [[0, 0], [2, 1]], [[-1, 5]]])).toEqual({ minX: -1, minY: 0, maxX: 2, maxY: 5 });
    expect(ringsBounds([[]])).toBeUndefined();
  });

  it("inflates and tests overlap, touching edges included", () => {
    const a = { minX: 0, minY: 0, maxX: 1, maxY: 1 };
    expect(inflateBounds(a, 0.5)).toEqual({ minX: -0.5, minY: -0.5, maxX: 1.5, maxY: 1.5 });
    expect(boundsIntersect(a, { minX: 1, minY: 1, maxX: 2, maxY: 2 })).toBe(true);
    expect(boundsIntersect(a, { minX: 1.01, minY: 0, maxX: 2, maxY: 1 })).toBe(false);
  });
});

describe("rotatePoint", () => {
  it("turns positive angles counter-clockwise on a y-down page", () => {
    expect(rotatePoint([11, 5], [10, 5], 90)).toEqual([10, 4]);
    expect(rotatePoint([11, 5], [10, 5], 180)).toEqual([9, 5]);
    expect(rotatePoint([11, 5], [10, 5], 270)).toEqual([10, 6]);
  });

  it("normalises negative and full-turn angles", () => {
    expect(rotatePoint([11, 5], [10, 5], -90)).toEqual([10, 6]);
    expect(rotatePoint([11, 5], [10, 5], 450)).toEqual([10, 4]);
    expect(rotatePoint([11, 5], [10, 5], 360)).toEqual([11, 5]);
  });

  it("rotates by arbitrary angles", () => {
    const [x, y] = rotatePoint([2, 0], [0, 0], 30);
    expect(x).toBeCloseTo(Math.sqrt(3), 12);
    expect(y).toBeCloseTo(-1, 12);
  });
});

describe("segmentsDistance", () => {
  it("is zero for crossing segments and the closest gap otherwise", () => {
    expect(segmentsDistance([0, 0], [10, 0], [5, -1], [5, 1])).toBe(0);
    expect(segmentsDistance([0, 0], [10, 0], [0, 2], [10, 2])).toBe(2);
    expect(segmentsDistance([0, 0], [1, 0], [4, 4], [4, 4])).toBe(5);
  });

  it("measures from a point to a segment's nearest end or interior", () => {
    expect(segmentDistance([5, 3], [0, 0], [10, 0])).toBe(3);
    expect(segmentDistance([-3, 4], [0, 0], [10, 0])).toBe(5);
  });
});

describe("bezierPoints and circlePoints", () => {
  it("runs a Bézier curve from its first to its last control point", () => {
    const points = bezierPoints([
      [0, 0],
      [0, 10],
      [10, 10],
      [10, 0],
    ]);
    expect(points[0]).toEqual([0, 0]);
    expect(points.at(-1)).toEqual([10, 0]);
    expect(points[16]![1]).toBeCloseTo(7.5, 9);
  });

  it("closes the circle ring on its start point", () => {
    const ring = circlePoints([1, 1], 2);
    expect(ring[0]).toEqual([3, 1]);
    expect(ring.at(-1)![0]).toBeCloseTo(3, 9);
    expect(ring.at(-1)![1]).toBeCloseTo(1, 9);
  });
});
