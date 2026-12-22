/**
 * Resizing a shape that is drawn turned or flipped.
 *
 * A shape's handles are drawn inside the group that turns and flips it, so a
 * turned rectangle's "e" handle sits at its bottom. The drag is measured on
 * the sheet, and was applied to the shape's own, unturned box as it came: at
 * 90 degrees, dragging that handle down changed nothing, and on a flipped
 * rectangle the handle on the visual left moved the right edge.
 *
 * What is held here is what a person sees: the handle that is dragged follows
 * the pointer, and the side or the end opposite stays where it is on the
 * sheet. The second half needs care of its own, because a shape turns about
 * its centre and the centre moves when the shape is resized.
 */
import { drawnCenter, resizeDecoration, resizeDrawnDecoration } from "@/tools/logic/lib/decoration-geometry";
import type { BezierDecoration, Decoration, DecorationStyle, EllipseDecoration, ImageDecoration, LineDecoration, Point, RectangleDecoration, ResizeHandle } from "@/tools/logic/lib/types";

const style: DecorationStyle = { strokeColor: "#fff", strokeWidth: 1, opacity: 1 };
type Drawn = { rotation?: number; flipH?: boolean; flipV?: boolean };

const rectangle = (drawn: Drawn = {}): RectangleDecoration => ({ id: "R1", type: "rectangle", style, position: { x: 100, y: 200 }, width: 100, height: 40, ...drawn });
const image = (drawn: Drawn = {}): ImageDecoration => ({ id: "R2", type: "image", style, position: { x: 100, y: 200 }, width: 100, height: 60, imageData: "", ...drawn });
const line = (drawn: Drawn = {}): LineDecoration => ({ id: "R3", type: "line", style, start: { x: 100, y: 100 }, end: { x: 200, y: 140 }, ...drawn });
const ellipse = (drawn: Drawn = {}): EllipseDecoration => ({ id: "R4", type: "ellipse", style, center: { x: 300, y: 300 }, radiusX: 60, radiusY: 20, ...drawn });
const curve = (drawn: Drawn = {}): BezierDecoration => ({
  id: "R5",
  type: "bezier",
  style,
  start: { x: 0, y: 0 },
  end: { x: 120, y: 0 },
  controlPoint1: { x: 40, y: 30 },
  controlPoint2: { x: 80, y: -30 },
  ...drawn,
});

/**
 * Where a point of a shape is on the sheet, written out as the components
 * draw it: turned about the shape's centre, clockwise, then flipped about it.
 */
function onSheet(point: Point, shape: Decoration): Point {
  const center = drawnCenter(shape)!;
  const angle = ((shape.rotation ?? 0) * Math.PI) / 180;
  const x = point.x - center.x;
  const y = point.y - center.y;
  const turned = { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
  return { x: center.x + (shape.flipH ? -1 : 1) * turned.x, y: center.y + (shape.flipV ? -1 : 1) * turned.y };
}

const resized = <D extends Decoration>(shape: D, handle: ResizeHandle, dx: number, dy: number): D => ({ ...shape, ...resizeDrawnDecoration(shape, handle, dx, dy) });

/** The point of a box that a handle holds, in the box's own coordinates. */
function boxPoint(box: { position: Point; width: number; height: number }, handle: string): Point {
  const x = handle.includes("w") ? box.position.x : handle.includes("e") ? box.position.x + box.width : box.position.x + box.width / 2;
  const y = handle.includes("n") ? box.position.y : handle.includes("s") ? box.position.y + box.height : box.position.y + box.height / 2;
  return { x, y };
}
const OPPOSITE: Record<string, string> = { nw: "se", n: "s", ne: "sw", e: "w", se: "nw", s: "n", sw: "ne", w: "e" };

const expectAt = (actual: Point, expected: Point) => {
  expect(actual.x).toBeCloseTo(expected.x, 6);
  expect(actual.y).toBeCloseTo(expected.y, 6);
};

const DRAWN: Array<[string, Drawn]> = [
  ["as drawn", {}],
  ["turned 90", { rotation: 90 }],
  ["turned 180", { rotation: 180 }],
  ["turned 270", { rotation: 270 }],
  ["turned 30", { rotation: 30 }],
  ["flipped left to right", { flipH: true }],
  ["flipped top to bottom", { flipV: true }],
  ["turned 90 and flipped left to right", { rotation: 90, flipH: true }],
  ["turned 30 and flipped both ways", { rotation: 30, flipH: true, flipV: true }],
];

describe("resizing a rectangle by a corner", () => {
  describe.each(DRAWN)("%s", (_name, drawn) => {
    it.each(["nw", "ne", "se", "sw"] as const)("the %s corner follows the pointer and the corner opposite stays", (handle) => {
      const before = rectangle(drawn);
      // Outwards on the sheet from where the corner is drawn, so the box grows whichever way it is turned.
      const corner = onSheet(boxPoint(before, handle), before);
      const center = drawnCenter(before)!;
      const drag = { x: Math.sign(corner.x - center.x) * 20, y: Math.sign(corner.y - center.y) * 10 };

      const after = resized(before, handle, drag.x, drag.y);

      expectAt(onSheet(boxPoint(after, handle), after), { x: corner.x + drag.x, y: corner.y + drag.y });
      expectAt(onSheet(boxPoint(after, OPPOSITE[handle]), after), onSheet(boxPoint(before, OPPOSITE[handle]), before));
      expect(after.width * after.height).toBeGreaterThan(before.width * before.height);
    });
  });
});

describe("resizing a rectangle by a side", () => {
  it("turned 90, the handle drawn at the bottom is the east one, and dragging it down lengthens the box", () => {
    const before = rectangle({ rotation: 90 });
    expectAt(onSheet(boxPoint(before, "e"), before), { x: 150, y: 270 });

    const after = resized(before, "e", 0, 20);

    expect(after).toMatchObject({ width: 120, height: 40 });
    expectAt(onSheet(boxPoint(after, "e"), after), { x: 150, y: 290 });
    expectAt(onSheet(boxPoint(after, "w"), after), onSheet(boxPoint(before, "w"), before));
  });

  it("turned 90, a drag across that handle changes nothing", () => {
    const before = rectangle({ rotation: 90 });

    expect(resized(before, "e", 20, 0)).toEqual(before);
  });

  it("flipped left to right, the handle on the visual right is the west one, and dragging it right widens the box", () => {
    const before = rectangle({ flipH: true });
    expectAt(onSheet(boxPoint(before, "w"), before), { x: 200, y: 220 });

    const after = resized(before, "w", 10, 0);

    expect(after.width).toBe(110);
    expectAt(onSheet(boxPoint(after, "w"), after), { x: 210, y: 220 });
    expectAt(onSheet(boxPoint(after, "e"), after), { x: 100, y: 220 });
  });

  it("does the same for a picture", () => {
    // Turned 270, the south handle is drawn on the right.
    const before = image({ rotation: 270 });
    const handle = onSheet(boxPoint(before, "s"), before);
    expectAt(handle, { x: 180, y: 230 });

    const after = resized(before, "s", 30, 0);

    expect(after).toMatchObject({ width: 100, height: 90 });
    expectAt(onSheet(boxPoint(after, "s"), after), { x: 210, y: 230 });
    expectAt(onSheet(boxPoint(after, "n"), after), onSheet(boxPoint(before, "n"), before));
  });
});

describe("resizing other shapes", () => {
  it.each(DRAWN)("a line's end follows the pointer and its start stays, %s", (_name, drawn) => {
    const before = line(drawn);

    const after = resized(before, "end", 15, -25);

    const end = onSheet(before.end, before);
    expectAt(onSheet(after.end, after), { x: end.x + 15, y: end.y - 25 });
    expectAt(onSheet(after.start, after), onSheet(before.start, before));
  });

  it("an ellipse turned 90 grows along the handle that is drawn below it", () => {
    const before = ellipse({ rotation: 90 });

    expect(resized(before, "radiusX", 0, 15)).toMatchObject({ center: before.center, radiusX: 75, radiusY: 20 });
    expect(resized(before, "radiusX", 15, 0)).toMatchObject({ radiusX: 60, radiusY: 20 });
  });

  it("an ellipse flipped left to right grows when its handle, drawn on the left, is dragged left", () => {
    const before = ellipse({ flipH: true });

    expect(resized(before, "radiusX", -15, 0)).toMatchObject({ center: before.center, radiusX: 75 });
  });

  it.each(DRAWN)("a curve's point follows the pointer and its other points stay, %s", (_name, drawn) => {
    const before = curve(drawn);

    const after = resized(before, "point-1", 10, 20);

    const moved = onSheet(before.end, before);
    expectAt(onSheet(after.points![1], after), { x: moved.x + 10, y: moved.y + 20 });
    expectAt(onSheet(after.points![0], after), onSheet(before.start, before));
    expectAt(onSheet(after.controlPoints![0].cp1, after), onSheet(before.controlPoint1, before));
  });
});

describe("a shape that is drawn as it is", () => {
  it.each([
    [rectangle(), "se"],
    [image(), "nw"],
    [line(), "start"],
    [ellipse(), "radiusY"],
    [curve(), "cp1-0"],
  ] as Array<[Decoration, ResizeHandle]>)("resizes as before: %#", (shape, handle) => {
    expect(resizeDrawnDecoration(shape, handle, 12, -8)).toEqual(resizeDecoration(shape, handle, 12, -8));
  });

  it("has no handle it does not have", () => {
    expect(resizeDrawnDecoration(rectangle({ rotation: 90 }), "start", 5, 5)).toBeNull();
  });
});
