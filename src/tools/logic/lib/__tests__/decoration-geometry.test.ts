/**
 * Decoration geometry lives in one React-free registry. The hook used to
 * carry four separate switches over the decoration type (bounds, move, drag,
 * draw) and two of them had a `default:` branch that silently did nothing for
 * bezier and image decorations - dragging or duplicating one was a no-op.
 * These tests pin the lifted behaviour for every type and the fixed cases.
 */

import {
  DECORATION_GEOMETRY,
  createDecorationFromDraw,
  getDecorationBounds,
  getDecorationGeometry,
  resizeDecoration,
  translateDecoration,
  sheetToShapePoint,
} from "@/tools/logic/lib/decoration-geometry";
import type {
  BezierDecoration,
  CircleDecoration,
  DecorationStyle,
  DecorationType,
  EllipseDecoration,
  ImageDecoration,
  LineDecoration,
  RectangleDecoration,
  TextDecoration,
} from "@/tools/logic/lib/types";

const style: DecorationStyle = { strokeColor: "#fff", strokeWidth: 1, opacity: 1 };

const line: LineDecoration = { id: "R1", type: "line", style, start: { x: 30, y: 10 }, end: { x: 10, y: 50 } };
const rectangle: RectangleDecoration = { id: "R2", type: "rectangle", style, position: { x: 5, y: 6 }, width: 40, height: 20 };
const circle: CircleDecoration = { id: "R3", type: "circle", style, center: { x: 50, y: 50 }, radius: 10 };
const ellipse: EllipseDecoration = { id: "R4", type: "ellipse", style, center: { x: 50, y: 50 }, radiusX: 20, radiusY: 5 };
const text: TextDecoration = { id: "R5", type: "text", style, position: { x: 10, y: 20 }, text: "Hello", fontSize: 10, fontFamily: "sans-serif" };
const image: ImageDecoration = { id: "R6", type: "image", style, position: { x: 7, y: 8 }, width: 100, height: 60, imageData: "" };
const legacyBezier: BezierDecoration = {
  id: "R7",
  type: "bezier",
  style,
  start: { x: 0, y: 0 },
  end: { x: 100, y: 0 },
  controlPoint1: { x: 25, y: -40 },
  controlPoint2: { x: 75, y: 30 },
};
const multiBezier: BezierDecoration = {
  ...legacyBezier,
  id: "R8",
  points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 80 }],
  controlPoints: [
    { cp1: { x: 25, y: -40 }, cp2: { x: 75, y: 30 } },
    { cp1: { x: 120, y: -60 }, cp2: { x: 180, y: 120 } },
  ],
};

describe("registry", () => {
  it("has one entry per decoration type, keyed by that type", () => {
    const types: DecorationType[] = ["line", "rectangle", "circle", "ellipse", "text", "bezier", "image"];
    for (const type of types) {
      expect(DECORATION_GEOMETRY[type].type).toBe(type);
    }
    expect(Object.keys(DECORATION_GEOMETRY).sort()).toEqual([...types].sort());
  });

  it("marks only closed shapes as fillable", () => {
    const fillable = Object.values(DECORATION_GEOMETRY)
      .filter((g) => g.fillable)
      .map((g) => g.type)
      .sort();
    expect(fillable).toEqual(["circle", "ellipse", "rectangle"]);
  });

  it("looks a decoration's geometry up by its type", () => {
    expect(getDecorationGeometry(circle)).toBe(DECORATION_GEOMETRY.circle);
    expect(getDecorationGeometry(circle).label).toBe("Circle");
  });
});

describe("bounds", () => {
  it("normalises a line drawn right-to-left", () => {
    expect(getDecorationBounds(line)).toEqual({ x: 10, y: 10, width: 20, height: 40 });
  });

  it("uses position and size for rectangles and images", () => {
    expect(getDecorationBounds(rectangle)).toEqual({ x: 5, y: 6, width: 40, height: 20 });
    expect(getDecorationBounds(image)).toEqual({ x: 7, y: 8, width: 100, height: 60 });
  });

  it("boxes circles and ellipses around their centre", () => {
    expect(getDecorationBounds(circle)).toEqual({ x: 40, y: 40, width: 20, height: 20 });
    expect(getDecorationBounds(ellipse)).toEqual({ x: 30, y: 45, width: 40, height: 10 });
  });

  it("estimates text from its font size and length", () => {
    expect(getDecorationBounds(text)).toEqual({ x: 10, y: 10, width: 30, height: 10 });
  });

  it("boxes a two-point bezier around its anchors and control points", () => {
    expect(getDecorationBounds(legacyBezier)).toEqual({ x: 0, y: -40, width: 100, height: 70 });
  });

  it("boxes a multi-segment bezier around every segment, not just the first", () => {
    expect(getDecorationBounds(multiBezier)).toEqual({ x: 0, y: -60, width: 200, height: 180 });
  });
});

describe("translate", () => {
  it("moves every anchor of the simple shapes", () => {
    expect(translateDecoration(line, 3, 4)).toEqual({ start: { x: 33, y: 14 }, end: { x: 13, y: 54 } });
    expect(translateDecoration(rectangle, 3, 4)).toEqual({ position: { x: 8, y: 10 } });
    expect(translateDecoration(circle, 3, 4)).toEqual({ center: { x: 53, y: 54 } });
    expect(translateDecoration(ellipse, 3, 4)).toEqual({ center: { x: 53, y: 54 } });
    expect(translateDecoration(text, 3, 4)).toEqual({ position: { x: 13, y: 24 } });
  });

  it("moves an image - dragging one used to be a silent no-op", () => {
    expect(translateDecoration(image, -7, -8)).toEqual({ position: { x: 0, y: 0 } });
  });

  it("moves a two-point bezier with its control points", () => {
    expect(translateDecoration(legacyBezier, 10, 5)).toEqual({
      start: { x: 10, y: 5 },
      end: { x: 110, y: 5 },
      controlPoint1: { x: 35, y: -35 },
      controlPoint2: { x: 85, y: 35 },
    });
  });

  it("moves every segment of a multi-segment bezier", () => {
    const moved = translateDecoration(multiBezier, 10, 5);
    expect(moved.points).toEqual([{ x: 10, y: 5 }, { x: 110, y: 5 }, { x: 210, y: 85 }]);
    expect(moved.controlPoints).toEqual([
      { cp1: { x: 35, y: -35 }, cp2: { x: 85, y: 35 } },
      { cp1: { x: 130, y: -55 }, cp2: { x: 190, y: 125 } },
    ]);
    expect(moved.start).toEqual({ x: 10, y: 5 });
  });

  it("leaves the translated decoration's bounds shifted by exactly the offset", () => {
    for (const decoration of [line, rectangle, circle, ellipse, text, image, legacyBezier, multiBezier]) {
      const before = getDecorationBounds(decoration);
      const after = getDecorationBounds({ ...decoration, ...translateDecoration(decoration, 7, -3) } as typeof decoration);
      expect(after).toEqual({ ...before, x: before.x + 7, y: before.y - 3 });
    }
  });
});

describe("createFromDraw", () => {
  const start = { x: 10, y: 20 };
  const end = { x: 70, y: 60 };

  it("keeps the drawn corners for lines and normalises them for rectangles and images", () => {
    expect(createDecorationFromDraw("line", end, start, style)).toEqual({ type: "line", style, start: end, end: start });
    expect(createDecorationFromDraw("rectangle", end, start, style)).toEqual({
      type: "rectangle",
      style,
      position: { x: 10, y: 20 },
      width: 60,
      height: 40,
    });
    expect(createDecorationFromDraw("image", start, end, style)).toMatchObject({ position: { x: 10, y: 20 }, width: 60, height: 50, imageData: "" });
  });

  it("draws a circle and an ellipse out to the cursor, not half way to it", () => {
    // Both were centred on the drag's start and sized to *half* the drag, so the
    // edge stopped exactly half way to the pointer and every circle came out a
    // quarter of the area it was drawn at. This test asserted that halving,
    // which is why the suite was green.
    const c = createDecorationFromDraw("circle", start, end, style) as Omit<CircleDecoration, "id">;
    expect(c.center).toEqual(start);
    expect(c.radius).toBeCloseTo(Math.sqrt(60 * 60 + 40 * 40));

    // The cursor is on the edge: the distance from centre to cursor is the radius.
    const toCursor = Math.hypot(end.x - start.x, end.y - start.y);
    expect(c.radius).toBeCloseTo(toCursor);

    const e = createDecorationFromDraw("ellipse", start, end, style) as Omit<EllipseDecoration, "id">;
    expect(e).toMatchObject({ center: start, radiusX: 60, radiusY: 40 });
    expect(e.radiusX).toBe(Math.abs(end.x - start.x));
    expect(e.radiusY).toBe(Math.abs(end.y - start.y));
  });

  it("enforces minimum sizes on tiny drags", () => {
    const tiny = { x: 11, y: 21 };
    expect(createDecorationFromDraw("circle", start, tiny, style)).toMatchObject({ radius: 10 });
    expect(createDecorationFromDraw("ellipse", start, tiny, style)).toMatchObject({ radiusX: 10, radiusY: 10 });
    expect(createDecorationFromDraw("image", start, tiny, style)).toMatchObject({ width: 50, height: 50 });
  });

  it("places text at the start point with placeholder content", () => {
    expect(createDecorationFromDraw("text", start, end, style)).toEqual({
      type: "text",
      style,
      position: start,
      text: "Text",
      fontSize: 14,
      fontFamily: "sans-serif",
    });
  });

  it("bends a new bezier's control points away from the chord", () => {
    const b = createDecorationFromDraw("bezier", start, end, style) as Omit<BezierDecoration, "id">;
    expect(b.start).toEqual(start);
    expect(b.end).toEqual(end);
    expect(b.controlPoint1).toEqual({ x: 25, y: 20 - 18 });
    expect(b.controlPoint2).toEqual({ x: 55, y: 60 - 18 });
  });

  it("copies the style so later edits to the default do not leak into the decoration", () => {
    const created = createDecorationFromDraw("line", start, end, style);
    expect(created?.style).toEqual(style);
    expect(created?.style).not.toBe(style);
  });
});


describe("resize", () => {
  it("moves one end of a line and ignores handles it does not have", () => {
    expect(resizeDecoration(line, "start", 5, 5)).toEqual({ start: { x: 35, y: 15 } });
    expect(resizeDecoration(line, "end", 5, 5)).toEqual({ end: { x: 15, y: 55 } });
    expect(resizeDecoration(line, "se", 5, 5)).toBeNull();
  });

  it("resizes a rectangle from any edge or corner, keeping the opposite side fixed", () => {
    expect(resizeDecoration(rectangle, "se", 10, 5)).toEqual({ position: { x: 5, y: 6 }, width: 50, height: 25 });
    expect(resizeDecoration(rectangle, "nw", 10, 5)).toEqual({ position: { x: 15, y: 11 }, width: 30, height: 15 });
    expect(resizeDecoration(rectangle, "e", -10, 99)).toEqual({ position: { x: 5, y: 6 }, width: 30, height: 20 });
    expect(resizeDecoration(rectangle, "n", 99, -4)).toEqual({ position: { x: 5, y: 2 }, width: 40, height: 24 });
  });

  it("never shrinks a rectangle below 10 or an image below 20", () => {
    expect(resizeDecoration(rectangle, "se", -100, -100)).toMatchObject({ width: 10, height: 10 });
    expect(resizeDecoration(image, "se", -500, -500)).toMatchObject({ width: 20, height: 20 });
    expect(resizeDecoration(image, "sw", 10, 10)).toEqual({ position: { x: 17, y: 8 }, width: 90, height: 70 });
  });

  // The west and north handles moved the box by the whole drag and only then
  // held its size at the minimum, so the far edge, which a resize keeps where
  // it is, slid along with the mouse.
  it("leaves the far edges where they are when a box is shrunk past its minimum from the west or the north", () => {
    // The rectangle's east edge is at 45 and its south edge at 26.
    expect(resizeDecoration(rectangle, "w", 95, 0)).toEqual({ position: { x: 35, y: 6 }, width: 10, height: 20 });
    expect(resizeDecoration(rectangle, "n", 0, 95)).toEqual({ position: { x: 5, y: 16 }, width: 40, height: 10 });
    expect(resizeDecoration(rectangle, "nw", 95, 95)).toEqual({ position: { x: 35, y: 16 }, width: 10, height: 10 });
    expect(resizeDecoration(rectangle, "sw", 95, 3)).toEqual({ position: { x: 35, y: 6 }, width: 10, height: 23 });
    expect(resizeDecoration(rectangle, "ne", 3, 95)).toEqual({ position: { x: 5, y: 16 }, width: 43, height: 10 });
    // An image stops at 20: its east edge stays at 107.
    expect(resizeDecoration(image, "w", 95, 0)).toEqual({ position: { x: 87, y: 8 }, width: 20, height: 60 });
    // A box a file made narrower than the minimum is not pulled west by a handle that has not moved.
    expect(resizeDecoration({ ...rectangle, width: 4 }, "w", 0, 0)).toMatchObject({ position: { x: 5, y: 6 } });
  });

  it("resizes circles and ellipses by their radius handles with a 10 minimum", () => {
    expect(resizeDecoration(circle, "radius", 15, 0)).toEqual({ radius: 25 });
    expect(resizeDecoration(circle, "radius", -50, 0)).toEqual({ radius: 10 });
    expect(resizeDecoration(circle, "radiusX", 15, 0)).toBeNull();
    expect(resizeDecoration(ellipse, "radiusX", 5, 99)).toEqual({ radiusX: 25 });
    expect(resizeDecoration(ellipse, "radiusY", 99, 7)).toEqual({ radiusY: 12 });
  });

  it("does not resize text", () => {
    expect(resizeDecoration(text, "se", 5, 5)).toBeNull();
  });

  it("promotes a two-point bezier to the segment form when a legacy handle moves", () => {
    const updates = resizeDecoration(legacyBezier, "cp1", 3, 4)!;
    expect(updates.controlPoints).toEqual([{ cp1: { x: 28, y: -36 }, cp2: { x: 75, y: 30 } }]);
    expect(updates.points).toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }]);
    expect(updates.controlPoint1).toEqual({ x: 28, y: -36 });
    expect(updates.start).toEqual({ x: 0, y: 0 });
  });

  it("moves a single anchor or control point of a multi-segment bezier and mirrors the ends", () => {
    const moved = resizeDecoration(multiBezier, "point-1", 10, 10)!;
    expect(moved.points).toEqual([{ x: 0, y: 0 }, { x: 110, y: 10 }, { x: 200, y: 80 }]);
    expect(moved.controlPoints).toEqual(multiBezier.controlPoints);
    expect(moved.end).toEqual({ x: 200, y: 80 });

    const control = resizeDecoration(multiBezier, "cp2-1", -5, 5)!;
    expect(control.controlPoints![1]).toEqual({ cp1: { x: 120, y: -60 }, cp2: { x: 175, y: 125 } });
    expect(control.controlPoints![0]).toEqual(multiBezier.controlPoints![0]);
    expect(control.controlPoint2).toEqual({ x: 75, y: 30 });

    const last = resizeDecoration(multiBezier, "end", 1, 1)!;
    expect(last.points![2]).toEqual({ x: 201, y: 81 });
  });

  it("leaves a bezier untouched for an out-of-range index and rejects foreign handles", () => {
    expect(resizeDecoration(multiBezier, "point-7", 10, 10)!.points).toEqual(multiBezier.points);
    expect(resizeDecoration(multiBezier, "radius", 10, 10)).toBeNull();
  });
});

describe("sheetToShapePoint", () => {
  const CENTER = { x: 50, y: 0 };
  /** To a tenth, so that a turn's sines and cosines compare. */
  const near = (point: { x: number; y: number }) => ({ x: Math.round(point.x * 10) / 10 + 0, y: Math.round(point.y * 10) / 10 + 0 });

  it("is the point itself for a shape drawn as it is", () => {
    expect(sheetToShapePoint({ x: 12, y: 34 }, CENTER, {})).toEqual({ x: 12, y: 34 });
  });

  it("undoes a quarter turn about the centre: what is drawn below the centre is to its right on the shape", () => {
    // rotate(90) takes the shape's (80, 0) to the sheet's (50, 30).
    expect(near(sheetToShapePoint({ x: 50, y: 30 }, CENTER, { rotation: 90 }))).toEqual({ x: 80, y: 0 });
    expect(near(sheetToShapePoint({ x: 50, y: 30 }, CENTER, { rotation: 270 }))).toEqual({ x: 20, y: 0 });
    expect(near(sheetToShapePoint({ x: 20, y: 0 }, CENTER, { rotation: 180 }))).toEqual({ x: 80, y: 0 });
  });

  it("undoes a turn that is no quarter", () => {
    const drawn = { x: 50 + 30 * Math.cos(Math.PI / 6), y: 30 * Math.sin(Math.PI / 6) };

    expect(near(sheetToShapePoint(drawn, CENTER, { rotation: 30 }))).toEqual({ x: 80, y: 0 });
  });

  it("undoes a flip about the centre, each way", () => {
    expect(sheetToShapePoint({ x: 20, y: 5 }, CENTER, { flipH: true })).toEqual({ x: 80, y: 5 });
    expect(sheetToShapePoint({ x: 20, y: 5 }, CENTER, { flipV: true })).toEqual({ x: 20, y: -5 });
  });

  it("takes the flip off before the turn, as the shape is turned before it is flipped", () => {
    // The shape's (80, 10) is turned to (40, 30) and then flipped left to right to (60, 30).
    expect(near(sheetToShapePoint({ x: 60, y: 30 }, CENTER, { rotation: 90, flipH: true }))).toEqual({ x: 80, y: 10 });
  });
});
