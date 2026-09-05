/**
 * Rotating and flipping a device.
 *
 * Two things have to agree exactly: the SVG transform the canvas puts on the
 * device group, and the arithmetic that says where its pins ended up. They are
 * separate code — a device is drawn by the browser and its pins are placed by
 * `transformPinPosition` — so a discrepancy between them is a rotated symbol
 * whose wires attach to empty space. Most of what is below is that agreement.
 */
import {
  addRotation,
  flipPinOrientationH,
  flipPinOrientationV,
  flipPointHorizontal,
  flipPointVertical,
  flipTransformH,
  flipTransformV,
  generateDeviceSVGTransform,
  generateTextCounterTransform,
  generateTextCounterTransformAtPosition,
  getDeviceBounds,
  getEffectiveTransform,
  getRotationOffset,
  getTransformedDimensions,
  isIdentityTransform,
  normalizeRotation,
  parseRotation,
  rotatePinOrientation,
  rotatePoint,
  rotatePointAroundCenter,
  rotateTransform,
  transformPinOrientation,
  transformPinPosition,
} from "@/tools/logic/lib/transform-utils";
import type { DeviceRotation, DeviceTransform, PinOrientation, Point } from "@/tools/logic/lib/types";

const at = (x: number, y: number): Point => ({ x, y });
const t = (rotation: DeviceRotation, flipH = false, flipV = false): DeviceTransform => ({
  rotation,
  flipH,
  flipV,
});

describe("rotating a point", () => {
  it("turns a quarter at a time, the way SVG does", () => {
    // SVG's Y axis points down, so 90° is clockwise on screen.
    expect(rotatePoint(at(10, 0), 0)).toEqual(at(10, 0));
    expect(rotatePoint(at(10, 0), 90)).toEqual(at(-0, 10));
    expect(rotatePoint(at(10, 0), 180)).toEqual(at(-10, -0));
    expect(rotatePoint(at(10, 0), 270)).toEqual(at(0, -10));
  });

  it("returns the point unchanged for an angle that is not a quarter turn", () => {
    expect(rotatePoint(at(10, 5), 45 as DeviceRotation)).toEqual(at(10, 5));
  });

  it("rotates about a centre, leaving the centre itself fixed", () => {
    expect(rotatePointAroundCenter(at(50, 50), at(50, 50), 90)).toEqual(at(50, 50));
    expect(rotatePointAroundCenter(at(60, 50), at(50, 50), 90)).toEqual(at(50, 60));
  });

  it("mirrors a point on each axis", () => {
    expect(flipPointHorizontal(at(10, 5), 40)).toEqual(at(30, 5));
    // Vertically, y = 0 is the device's own centre line, so the width is not
    // involved at all.
    expect(flipPointVertical(at(10, 5), 40)).toEqual(at(10, -5));
  });
});

describe("pin orientations", () => {
  it("turns clockwise with the device", () => {
    expect(rotatePinOrientation("left", 90)).toBe("down");
    expect(rotatePinOrientation("down", 90)).toBe("right");
    expect(rotatePinOrientation("right", 90)).toBe("up");
    expect(rotatePinOrientation("up", 90)).toBe("left");
    expect(rotatePinOrientation("left", 180)).toBe("right");
    expect(rotatePinOrientation("left", 0)).toBe("left");
  });

  it("leaves an orientation it does not know alone", () => {
    expect(rotatePinOrientation("sideways" as PinOrientation, 90)).toBe("sideways");
  });

  it("swaps only the axis being flipped", () => {
    expect(flipPinOrientationH("left")).toBe("right");
    expect(flipPinOrientationH("right")).toBe("left");
    expect(flipPinOrientationH("up")).toBe("up");
    expect(flipPinOrientationV("up")).toBe("down");
    expect(flipPinOrientationV("down")).toBe("up");
    expect(flipPinOrientationV("left")).toBe("left");
  });

  it("flips before it rotates, which is the order the SVG transform uses", () => {
    // flip then rotate: left -> right -> up. The other order gives down.
    expect(transformPinOrientation("left", t(90, true))).toBe("up");
    expect(transformPinOrientation("up", t(0, false, true))).toBe("down");
    expect(transformPinOrientation("left", t(0))).toBe("left");
  });
});

describe("pin positions under a transform", () => {
  const WIDTH = 60;
  const HEIGHT = 40;

  it("leaves the pin where it is under the identity transform", () => {
    expect(transformPinPosition(at(0, -10), WIDTH, HEIGHT, t(0))).toEqual(at(0, -10));
  });

  it("mirrors about the device's own centre, not about the origin", () => {
    // The centre is at width/2, so a pin on the left edge lands on the right.
    expect(transformPinPosition(at(0, 0), WIDTH, HEIGHT, t(0, true))).toEqual(at(WIDTH, 0));
    expect(transformPinPosition(at(0, 10), WIDTH, HEIGHT, t(0, false, true))).toEqual(at(0, -10));
  });

  it("rotates about that centre too", () => {
    const rotated = transformPinPosition(at(0, 0), WIDTH, HEIGHT, t(90));

    expect(rotated).toEqual(at(30, -30));
  });

  it("returns to where it started after four quarter turns", () => {
    let point = at(0, -15);
    for (const rotation of [90, 180, 270, 0] as DeviceRotation[]) {
      point = transformPinPosition(at(0, -15), WIDTH, HEIGHT, t(rotation));
    }
    expect(point).toEqual(at(0, -15));
  });

  it("is its own inverse for each flip", () => {
    const once = transformPinPosition(at(5, -8), WIDTH, HEIGHT, t(0, true));
    expect(transformPinPosition(once, WIDTH, HEIGHT, t(0, true))).toEqual(at(5, -8));
  });
});

describe("device geometry", () => {
  it("swaps the dimensions on a quarter turn only", () => {
    expect(getTransformedDimensions(60, 40, 0)).toEqual({ width: 60, height: 40 });
    expect(getTransformedDimensions(60, 40, 90)).toEqual({ width: 40, height: 60 });
    expect(getTransformedDimensions(60, 40, 180)).toEqual({ width: 60, height: 40 });
    expect(getTransformedDimensions(60, 40, 270)).toEqual({ width: 40, height: 60 });
  });

  it("offsets the bounding box corner on a quarter turn only", () => {
    expect(getRotationOffset(60, 40, 0)).toEqual({ offsetX: 0, offsetY: 0 });
    expect(getRotationOffset(60, 40, 180)).toEqual({ offsetX: 0, offsetY: 0 });
    expect(getRotationOffset(60, 40, 90)).toEqual({ offsetX: 10, offsetY: -10 });
    expect(getRotationOffset(60, 40, 270)).toEqual({ offsetX: 10, offsetY: -10 });
    expect(getRotationOffset(60, 40, 45 as DeviceRotation)).toEqual({ offsetX: 0, offsetY: 0 });
  });

  it("boxes an untransformed device around its body and its pins", () => {
    const bounds = getDeviceBounds(at(100, 100), {
      width: 60,
      height: 40,
      pins: { IN: { x: -10, y: 0 }, OUT: { x: 70, y: 0 } },
    });

    // The pins stick out past the body on both sides.
    expect(bounds).toEqual({ minX: 90, minY: 80, maxX: 170, maxY: 120 });
  });

  it("boxes a rotated device by its rotated body", () => {
    const bounds = getDeviceBounds(
      at(0, 0),
      { width: 60, height: 40, pins: {} },
      t(90),
    );

    // Rotated, the body is 40 wide and 60 tall.
    expect(bounds.maxX - bounds.minX).toBe(40);
    expect(bounds.maxY - bounds.minY).toBe(60);
  });

  it("treats a missing transform as the identity one", () => {
    expect(getEffectiveTransform(undefined)).toEqual({ rotation: 0, flipH: false, flipV: false });
    expect(getEffectiveTransform(t(90, true))).toEqual(t(90, true));
  });
});

describe("the SVG transform", () => {
  it("is a bare translate when nothing is rotated or flipped", () => {
    expect(generateDeviceSVGTransform(10, 20, 60, 40, t(0))).toBe("translate(10, 20)");
  });

  it("rotates about the device centre, then puts the centre back", () => {
    const transform = generateDeviceSVGTransform(10, 20, 60, 40, t(90));

    // The centre offset has to bracket the rotation, or the device swings
    // away from its own position.
    expect(transform).toBe("translate(10, 20) translate(30, 0) rotate(90) translate(-30, 0)");
  });

  it("writes a flip as a scale", () => {
    expect(generateDeviceSVGTransform(0, 0, 60, 40, t(0, true))).toContain("scale(-1, 1)");
    expect(generateDeviceSVGTransform(0, 0, 60, 40, t(0, false, true))).toContain("scale(1, -1)");
    expect(generateDeviceSVGTransform(0, 0, 60, 40, t(180, true, true))).toContain("rotate(180)");
  });

  it("counters the transform for text, so labels stay readable", () => {
    expect(generateTextCounterTransform(t(90))).toBe("rotate(-90)");
    expect(generateTextCounterTransform(t(0, true))).toBe("scale(-1, 1)");
    expect(generateTextCounterTransform(t(0))).toBe("");
    // Flip is countered before rotation, matching the forward order.
    expect(generateTextCounterTransform(t(90, true))).toBe("scale(-1, 1) rotate(-90)");
  });

  it("counters it about the label's own position", () => {
    expect(generateTextCounterTransformAtPosition(30, 10, t(90))).toBe(
      "translate(30, 10) rotate(-90) translate(-30, -10)",
    );
  });

  it("writes nothing to counter when there is nothing to counter", () => {
    expect(generateTextCounterTransformAtPosition(30, 10, t(0))).toBe("");
  });
});

describe("transform bookkeeping", () => {
  it("recognises the identity, including a missing transform", () => {
    expect(isIdentityTransform(undefined)).toBe(true);
    expect(isIdentityTransform(t(0))).toBe(true);
    expect(isIdentityTransform(t(90))).toBe(false);
    expect(isIdentityTransform(t(0, true))).toBe(false);
    expect(isIdentityTransform(t(0, false, true))).toBe(false);
  });

  it("normalises an in-memory angle to the nearest quarter turn", () => {
    expect(normalizeRotation(0)).toBe(0);
    expect(normalizeRotation(360)).toBe(0);
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(100)).toBe(90);
  });

  it("refuses an angle from a file that is not a quarter turn", () => {
    // Rounding here would silently accept a corrupt document; normalising an
    // in-memory angle and reading one off disk are different jobs.
    expect(parseRotation(90)).toBe(90);
    expect(parseRotation(-90)).toBe(270);
    expect(parseRotation(450)).toBe(90);
    expect(parseRotation(45)).toBeNull();
    expect(parseRotation("90")).toBeNull();
    expect(parseRotation(Number.NaN)).toBeNull();
    expect(parseRotation(Number.POSITIVE_INFINITY)).toBeNull();
    expect(parseRotation(undefined)).toBeNull();
  });

  it("adds a quarter turn in either direction, wrapping", () => {
    expect(addRotation(270, 90)).toBe(0);
    expect(addRotation(0, -90)).toBe(270);
  });

  it("rotates and flips a transform without touching the rest of it", () => {
    expect(rotateTransform(t(0, true), "cw")).toEqual(t(90, true));
    expect(rotateTransform(t(0), "ccw")).toEqual(t(270));
    expect(flipTransformH(t(90))).toEqual(t(90, true));
    expect(flipTransformH(t(90, true))).toEqual(t(90, false));
    expect(flipTransformV(t(90))).toEqual(t(90, false, true));
  });
});
