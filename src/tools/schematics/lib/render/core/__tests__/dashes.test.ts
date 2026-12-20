/** @jest-environment node */
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { dashPath, dashPattern } from "@/tools/schematics/lib/render/core/dashes";

const round = (pieces: Vec2[][]) => pieces.map((p) => p.map(([x, y]) => [Number(x.toFixed(9)), Number(y.toFixed(9))]));

describe("dashPattern", () => {
  it("uses KiCad's round-cap corrected lengths for the default 12/3 ratios", () => {
    expect(dashPattern("dash", 0.1)).toEqual([1.1, 0.4]);
    expect(dashPattern("dot", 0.1524)).toEqual([0.2 * 0.1524, 4 * 0.1524]);
    expect(dashPattern("dash_dot", 1)).toEqual([11, 4, 0.2, 4]);
    expect(dashPattern("dash_dot_dot", 1)).toEqual([11, 4, 0.2, 4, 0.2, 4]);
    expect(dashPattern("solid", 1)).toEqual([]);
  });

  it("follows the project's dash and gap ratios", () => {
    expect(dashPattern("dash", 1, { dash: 6, gap: 2 })).toEqual([5, 3]);
    expect(dashPattern("dash", 1, { dash: 1, gap: 0 })).toEqual([1, 1]);
  });
});

describe("dashPath", () => {
  it("starts with a drawn piece and clips the last one at the path end", () => {
    expect(round(dashPath([[0, 0], [10, 0]], [3, 2]))).toEqual([
      [[0, 0], [3, 0]],
      [[5, 0], [8, 0]],
    ]);
    expect(round(dashPath([[0, 0], [9, 0]], [3, 2]))).toEqual([
      [[0, 0], [3, 0]],
      [[5, 0], [8, 0]],
    ]);
    expect(round(dashPath([[0, 0], [7, 0]], [3, 2]))).toEqual([
      [[0, 0], [3, 0]],
      [[5, 0], [7, 0]],
    ]);
  });

  it("carries the pattern around corners of a multi-point path", () => {
    expect(round(dashPath([[0, 0], [2, 0], [2, 4]], [3, 1]))).toEqual([
      [[0, 0], [2, 0], [2, 1]],
      [[2, 2], [2, 4]],
    ]);
  });

  it("returns solid paths and single points unchanged", () => {
    expect(dashPath([[0, 0], [5, 5]], [])).toEqual([[[0, 0], [5, 5]]]);
    expect(dashPath([[1, 1]], [1, 1])).toEqual([[[1, 1]]]);
  });
});

describe("a dash pattern a file can ask for and nobody could see", () => {
  const line: Vec2[] = [[0, 0], [100, 0]];

  it("is drawn solid when a length in it is nothing, or less", () => {
    // A stroke of no width gives the pattern [0, 0]: a step of no length that
    // never used the line up, so the loop over it never ended.
    expect(dashPath(line, [0, 0])).toEqual([line]);
    expect(dashPath(line, [-1, -1])).toEqual([line]);
    expect(dashPath(line, [1, Number.NaN])).toEqual([line]);
    expect(dashPath(line, [1, Infinity])).toEqual([line]);
  });

  it("is drawn solid when it would be more than ten thousand pieces", () => {
    // A stroke a thousandth of a millimetre wide over a 100 mm line was 50,000 pieces, and a millionth 50 million.
    expect(dashPath(line, [0.001, 0.001])).toEqual([line]);
    expect(dashPath(line, [1e-9, 1e-9])).toEqual([line]);
  });

  it("is drawn solid when the path has no length a number can hold", () => {
    // Coordinates of 1e308 make the length Infinity, and Infinity less a dash is Infinity: the walk never ended.
    const endless: Vec2[] = [[0, 0], [1e308, 1e308]];

    expect(dashPath(endless, [1, 1])).toEqual([endless]);
    expect(dashPath([[0, 0], [Number.NaN, 0]], [1, 1])).toEqual([[[0, 0], [Number.NaN, 0]]]);
  });

  it("is still dashed when it is fine, and not that fine", () => {
    // A dash and a gap every 0.05 mm: two thousand pieces.
    expect(dashPath(line, [0.025, 0.025])).toHaveLength(2_000);
  });
});
