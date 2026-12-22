/** @jest-environment node */
import type { Pad } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { pointsBounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { chamferedRectOutline, geometryTouches, insetConvex, padGeometry, padHole, type PadGeometry } from "@/tools/schematics/lib/render/board/padGeometry";

const pad = (overrides: Partial<Pad>): Pad => ({ number: "1", type: "smd", shape: "rect", at: [0, 0], angle: 0, size: [2, 1], layers: ["F.Cu"], net: 1, ...overrides });

/** Outer extent of the pad copper: fills plus half the stroke widths. */
function extent(geometry: PadGeometry | undefined) {
  const points: Vec2[] = [];
  for (const shape of geometry?.fills ?? []) {
    if (shape.kind === "circle") points.push([shape.center[0] - shape.radius, shape.center[1] - shape.radius], [shape.center[0] + shape.radius, shape.center[1] + shape.radius]);
    if (shape.kind === "polygon") points.push(...shape.rings.flat());
  }
  for (const s of geometry?.strokes ?? []) for (const [x, y] of s.points) points.push([x - s.width / 2, y - s.width / 2], [x + s.width / 2, y + s.width / 2]);
  const b = pointsBounds(points)!;
  return [b.minX, b.minY, b.maxX, b.maxY].map((v) => Math.round(v * 1e6) / 1e6);
}

describe("padGeometry", () => {
  it("builds a round rectangle as an inner rectangle plus a stroke of twice the corner radius", () => {
    const geometry = padGeometry(pad({ shape: "roundrect", roundrectRatio: 0.25, size: [1.6, 3] }), [10, 20])!;
    expect(geometry.strokes).toHaveLength(1);
    expect(geometry.strokes[0]!.width).toBeCloseTo(0.8, 9);
    expect(extent(geometry)).toEqual([9.2, 18.5, 10.8, 21.5]);
  });

  it("rotates the pad by its absolute angle", () => {
    expect(extent(padGeometry(pad({ shape: "roundrect", roundrectRatio: 0.25, size: [1.6, 3], angle: 270 }), [10, 20]))).toEqual([8.5, 19.2, 11.5, 20.8]);
  });

  it("draws ovals as a round-capped stroke along the long axis", () => {
    const geometry = padGeometry(pad({ shape: "oval", size: [1, 3] }), [0, 0])!;
    expect(geometry.fills).toEqual([]);
    const stroke = geometry.strokes[0]!;
    expect(stroke.width).toBe(1);
    expect(stroke.points.map(([x, y]) => [x + 0, y + 0])).toEqual([
      [0, -1],
      [0, 1],
    ]);
  });

  it("grows the mask opening by the margin and shrinks paste with a negative one", () => {
    const rect = pad({ size: [2, 1] });
    expect(extent(padGeometry(rect, [0, 0], [0.05, 0.05]))).toEqual([-1.05, -0.55, 1.05, 0.55]);
    expect(extent(padGeometry(rect, [0, 0], [-0.1, -0.1]))).toEqual([-0.9, -0.4, 0.9, 0.4]);
  });

  it("resizes round rectangles for negative margins and keeps the corner radius non-negative", () => {
    const geometry = padGeometry(pad({ shape: "roundrect", roundrectRatio: 0.25, size: [2, 1] }), [0, 0], [-0.3, -0.3])!;
    expect(extent(geometry)).toEqual([-0.7, -0.2, 0.7, 0.2]);
    expect(geometry.strokes).toEqual([]);
  });

  it("applies different paste margins per axis by resizing the pad", () => {
    expect(extent(padGeometry(pad({ size: [2, 1] }), [0, 0], [-0.2, -0.1]))).toEqual([-0.8, -0.4, 0.8, 0.4]);
  });

  it("offsets the pad shape from the hole by the drill offset", () => {
    const geometry = padGeometry(pad({ type: "thru_hole", shape: "circle", size: [2, 2], drill: { oval: false, size: [1, 1], offset: [0.5, 0] }, angle: 90 }), [0, 0])!;
    expect(geometry.fills[0]).toMatchObject({ kind: "circle", center: [0, -0.5], radius: 1 });
  });
});

/*
 * A pad's mask opening and paste are its shape grown by a margin. The numbers
 * here are what KiCad 9.0.7 plots for these pads on F.Mask and F.Paste.
 */
describe("the mask and paste shapes of a pad", () => {
  /** A round anchor of 1 mm with a 2 x 1 mm bar to its right: copper from -0.5 to 2, half a millimetre either side. */
  const custom = (primitives: Pad["primitives"], anchor: Pad["customAnchor"] = "circle", size: Vec2 = [1, 1]) => pad({ shape: "custom", size, customAnchor: anchor, primitives });
  const COPPER = { layer: "F.Cu", strokeType: "solid" as const };
  const BAR = { ...COPPER, kind: "poly" as const, width: 0, fill: true, points: [[0, -0.5], [2, -0.5], [2, 0.5], [0, 0.5]] as Vec2[] };
  const covers = (geometry: PadGeometry | undefined, point: Vec2) => geometryTouches(geometry!, point, point, 0);

  it("grows a custom pad by the margin on every side", () => {
    expect(extent(padGeometry(custom([BAR]), [0, 0]))).toEqual([-0.5, -0.5, 2, 0.5]);

    expect(extent(padGeometry(custom([BAR]), [0, 0], [0.2, 0.2]))).toEqual([-0.7, -0.7, 2.2, 0.7]);
    expect(extent(padGeometry(custom([BAR]), [0, 0], [0.1, 0.1]))).toEqual([-0.6, -0.6, 2.1, 0.6]);
  });

  it("grows a custom pad with round corners, as a margin is a distance", () => {
    const grown = padGeometry(custom([BAR]), [0, 0], [0.2, 0.2]);

    // Beside the bar's corner at (2, 0.5): 0.14 away is inside the margin, 0.25 away is not.
    expect(covers(grown, [2.1, 0.6])).toBe(true);
    expect(covers(grown, [2.18, 0.68])).toBe(false);
  });

  it("widens the lines of a custom pad by the margin on either side, and grows its discs", () => {
    const line = { ...COPPER, kind: "line" as const, width: 0.4, fill: false, start: [0, 0] as Vec2, end: [2, 0] as Vec2 };
    const disc = { ...COPPER, kind: "circle" as const, width: 0, fill: true, center: [0, 3] as Vec2, radius: 0.5 };

    expect(extent(padGeometry(custom([line], "circle", [0.2, 0.2]), [0, 0], [0.1, 0.1]))).toEqual([-0.3, -0.3, 2.3, 0.3]);
    expect(extent(padGeometry(custom([disc], "circle", [0.2, 0.2]), [0, 0], [0.1, 0.1]))).toEqual([-0.6, -0.2, 0.6, 3.6]);
  });

  it("opens no seam between the parts of a custom pad for a negative margin", () => {
    // A square anchor and a bar that begins where the anchor ends: one piece of copper, and one piece of paste.
    const abutting = custom([{ ...BAR, points: [[0.5, -0.5], [2, -0.5], [2, 0.5], [0.5, 0.5]] }], "rect");

    expect(covers(padGeometry(abutting, [0, 0], [-0.1, -0.1]), [0.5, 0])).toBe(true);
  });

  it("keeps the corners of a round rectangle within its shorter side when its two margins differ", () => {
    // 2 x 1 mm with fully round ends and a paste ratio of +10%: 2.4 x 1.2 mm.
    const paste = padGeometry(pad({ shape: "roundrect", roundrectRatio: 0.5, size: [2, 1] }), [0, 0], [0.2, 0.1]);

    expect(extent(paste)).toEqual([-1.2, -0.6, 1.2, 0.6]);
  });
});

describe("chamferedRectOutline", () => {
  it("cuts the chosen corners by the ratio of the shorter side", () => {
    const outline = chamferedRectOutline([1.6, 9], 0, 0.1, ["top_left", "top_right"]);
    expect(outline.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6])).toEqual([
      [-0.8, -4.34],
      [-0.64, -4.5],
      [0.64, -4.5],
      [0.8, -4.34],
      [0.8, 4.5],
      [-0.8, 4.5],
    ]);
  });

  it("rounds the other corners with the corner radius", () => {
    const outline = chamferedRectOutline([2, 2], 0.5, 0.2, ["top_left"]);
    const bottomRight = outline.filter(([x, y]) => x > 0.5 && y > 0.5);
    expect(bottomRight.length).toBeGreaterThan(3);
    for (const [x, y] of bottomRight) expect(Math.hypot(x - 0.5, y - 0.5)).toBeCloseTo(0.5, 6);
  });
});

describe("insetConvex", () => {
  it("moves every edge inwards regardless of winding", () => {
    const square: Vec2[] = [
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
    ];
    expect(insetConvex(square, 1)).toEqual([
      [1, 1],
      [3, 1],
      [3, 3],
      [1, 3],
    ]);
    expect(pointsBounds(insetConvex([...square].reverse(), 1)!)).toEqual({ minX: 1, minY: 1, maxX: 3, maxY: 3 });
  });

  it("gives up when the polygon would vanish", () => {
    expect(insetConvex([[0, 0], [1, 0], [1, 1], [0, 1]], 0.6)).toBeUndefined();
  });
});

describe("padHole", () => {
  it("turns oval drills into slots along the pad orientation", () => {
    expect(padHole(pad({ type: "thru_hole", drill: { oval: true, size: [1, 3] }, angle: 90 }), [5, 5])).toEqual({ a: [4, 5], b: [6, 5], width: 1 });
    expect(padHole(pad({ type: "thru_hole", drill: { oval: false, size: [0.8, 0.8] } }), [5, 5])).toEqual({ a: [5, 5], b: [5, 5], width: 0.8 });
  });
});

describe("geometryTouches", () => {
  const geometry = padGeometry(pad({ size: [2, 2] }), [0, 0])!;

  it("detects tracks that end on or run through the pad", () => {
    expect(geometryTouches(geometry, [0, 0], [5, 0], 0.1)).toBe(true);
    expect(geometryTouches(geometry, [-5, 0], [5, 0], 0.1)).toBe(true);
    expect(geometryTouches(geometry, [0.5, 0.5], [0.5, 0.5], 0)).toBe(true);
  });

  it("ignores tracks that pass beside the pad", () => {
    expect(geometryTouches(geometry, [-5, 1.3], [5, 1.3], 0.25)).toBe(false);
    expect(geometryTouches(geometry, [-5, 1.3], [5, 1.3], 0.35)).toBe(true);
  });
});
