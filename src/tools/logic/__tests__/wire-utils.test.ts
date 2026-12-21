/**
 * The wire geometry.
 *
 * Everything the editor does to a wire — routing it between two pins, hit
 * testing a click, splitting it at a junction, merging two back into one,
 * dragging a segment — is a pure function here. They are the reason a wire
 * stays orthogonal, and their edge cases (a zero-length wire, a click on a
 * bend, a segment that is neither horizontal nor vertical) are where the
 * editor draws something the user did not ask for.
 */
import {
  GRID_SIZE,
  PIN_HIT_RADIUS,
  createOrthogonalPath,
  distance,
  findClickedWireSegment,
  findFloatingWireEndpointNear,
  findNearestPointOnLineSegment,
  findNearestPointOnWire,
  generateJunctionId,
  generateWireId,
  generateWirePath,
  getDeviceBoundsWithPins,
  getPinAbsolutePosition,
  getSegmentAxis,
  isPointNearWire,
  isWireConnectedToJunction,
  mergeWiresAtJunction,
  pointNearLineSegment,
  simplifyWirePath,
  simplifyWirePathAfterDrag,
  snapPointToGrid,
  snapToGrid,
  splitWireAtPointForJunction,
  updateWireForDeviceMove,
  updateWirePointsOnDrag,
} from "@/tools/logic/lib/wire-utils";
import type {
  DeviceId,
  JunctionId,
  PinConfiguration,
  Point,
  WireId,
  WireSegment,
} from "@/tools/logic/lib/types";

const at = (x: number, y: number): Point => ({ x, y });

function wire(points: Point[], rest: Partial<WireSegment> = {}): WireSegment {
  return { id: "W0" as WireId, points, ...rest };
}

describe("the grid", () => {
  it("snaps to the nearest gridline, in both directions", () => {
    expect(snapToGrid(0)).toBe(0);
    expect(snapToGrid(4)).toBe(0);
    expect(snapToGrid(5)).toBe(GRID_SIZE);
    expect(snapToGrid(-4)).toBe(-0);
    expect(snapToGrid(-6)).toBe(-GRID_SIZE);
  });

  it("takes a grid size", () => {
    expect(snapToGrid(11, 25)).toBe(0);
    expect(snapToGrid(13, 25)).toBe(25);
  });

  it("snaps both coordinates of a point", () => {
    expect(snapPointToGrid(at(14, 26))).toEqual(at(10, 30));
  });
});

describe("routing a wire", () => {
  it("returns a single point when the ends coincide", () => {
    expect(createOrthogonalPath(at(10, 10), at(10, 10))).toEqual([at(10, 10)]);
  });

  it("draws a straight line when the ends already align", () => {
    expect(createOrthogonalPath(at(10, 10), at(90, 10))).toEqual([at(10, 10), at(90, 10)]);
    expect(createOrthogonalPath(at(10, 10), at(10, 90))).toEqual([at(10, 10), at(10, 90)]);
  });

  it("turns the long way first, so the wire leaves the pin along its own axis", () => {
    // Wider than tall: horizontal, then vertical.
    expect(createOrthogonalPath(at(0, 0), at(100, 20))).toEqual([at(0, 0), at(100, 0), at(100, 20)]);
    // Taller than wide: vertical, then horizontal.
    expect(createOrthogonalPath(at(0, 0), at(20, 100))).toEqual([at(0, 0), at(0, 100), at(20, 100)]);
  });

  it("writes an SVG path, and nothing for a wire with one point", () => {
    expect(generateWirePath([at(0, 0), at(10, 0), at(10, 10)])).toBe("M 0 0 L 10 0 L 10 10");
    expect(generateWirePath([at(0, 0)])).toBe("");
  });

  it("names wires and junctions from a counter", () => {
    expect(generateWireId(7)).toBe("W7");
    expect(generateJunctionId(3)).toBe("J3");
  });
});

describe("hit testing", () => {
  it("measures distance", () => {
    expect(distance(at(0, 0), at(3, 4))).toBe(5);
  });

  it("finds a point near a segment, and one past its end", () => {
    expect(pointNearLineSegment(at(50, 2), at(0, 0), at(100, 0))).toBe(true);
    expect(pointNearLineSegment(at(50, 40), at(0, 0), at(100, 0))).toBe(false);
    // Past the end the distance is measured to the endpoint, not to the
    // infinite line — otherwise a click far beyond a wire would select it.
    expect(pointNearLineSegment(at(400, 0), at(0, 0), at(100, 0))).toBe(false);
  });

  it("treats a zero-length segment as a point", () => {
    expect(pointNearLineSegment(at(0, 3), at(0, 0), at(0, 0))).toBe(true);
    expect(pointNearLineSegment(at(0, 30), at(0, 0), at(0, 0))).toBe(false);
  });

  it("takes a tolerance", () => {
    expect(pointNearLineSegment(at(50, 20), at(0, 0), at(100, 0), 30)).toBe(true);
  });

  it("checks every segment of a wire", () => {
    const w = wire([at(0, 0), at(100, 0), at(100, 100)]);

    expect(isPointNearWire(at(100, 50), w)).toBe(true);
    expect(isPointNearWire(at(50, 50), w)).toBe(false);
  });

  it("finds the nearest point on a segment, clamped to its ends", () => {
    expect(findNearestPointOnLineSegment(at(50, 30), at(0, 0), at(100, 0))).toEqual(at(50, 0));
    expect(findNearestPointOnLineSegment(at(-50, 0), at(0, 0), at(100, 0))).toEqual(at(0, 0));
    expect(findNearestPointOnLineSegment(at(5, 5), at(0, 0), at(0, 0))).toEqual(at(0, 0));
  });

  it("finds the nearest point on a whole wire, and says which segment", () => {
    const w = wire([at(0, 0), at(100, 0), at(100, 100)]);

    expect(findNearestPointOnWire(at(90, 10), w)).toMatchObject({ segmentIndex: 0 });
    expect(findNearestPointOnWire(at(110, 90), w)).toMatchObject({ segmentIndex: 1 });
  });

  it("has no nearest point on a wire of one point", () => {
    expect(findNearestPointOnWire(at(0, 0), wire([at(0, 0)]))).toBeNull();
  });

  it("returns a point that is on the wire, on the grid along it where the wire itself is off the grid", () => {
    // The point was snapped to the grid in both directions: on a wire at
    // y = 45 it came back as (50, 50), which is not on the wire, and the
    // caller that places a junction could not split the wire there.
    const horizontal = findNearestPointOnWire(at(52, 45), wire([at(0, 45), at(100, 45)]))!;
    expect(horizontal.distance).toBe(0);
    expect(horizontal.point).toEqual(at(50, 45));

    const vertical = findNearestPointOnWire(at(33, 48), wire([at(33, 0), at(33, 100)]))!;
    expect(vertical.point).toEqual(at(33, 50));
  });

  it("keeps the point within the segment when the grid point along it lies past its end", () => {
    // A stub shorter than a grid step: the grid point along it, x = 10, is beyond its end.
    const result = findNearestPointOnWire(at(8, 45), wire([at(7, 45), at(9, 45)]))!;

    expect(result.point).toEqual(at(9, 45));
  });

  it("returns the grid point on a wire that is on the grid, as before", () => {
    expect(findNearestPointOnWire(at(52, 43), wire([at(0, 40), at(100, 40)]))!.point).toEqual(at(50, 40));
  });

  it("finds which segment was clicked, and its axis", () => {
    const w = wire([at(0, 0), at(100, 0), at(100, 100)]);

    expect(findClickedWireSegment(at(50, 1), w)).toEqual({ segmentIndex: 0, axis: "horizontal" });
    expect(findClickedWireSegment(at(100, 50), w)).toEqual({ segmentIndex: 1, axis: "vertical" });
    expect(findClickedWireSegment(at(400, 400), w)).toBeNull();
  });

  it("will not offer a diagonal segment for dragging", () => {
    // There is no orthogonal drag that keeps a diagonal segment diagonal.
    expect(findClickedWireSegment(at(50, 50), wire([at(0, 0), at(100, 100)]))).toBeNull();
  });

  it("names a segment's axis, diagonal included", () => {
    expect(getSegmentAxis(at(0, 0), at(100, 0))).toBe("horizontal");
    expect(getSegmentAxis(at(0, 0), at(0, 100))).toBe("vertical");
    expect(getSegmentAxis(at(0, 0), at(100, 100))).toBe("diagonal");
  });
});

describe("pin positions", () => {
  const pins: PinConfiguration = {
    OUT: { x: 40, y: 20, direction: "output", initiator: false },
  };

  it("offsets the pin by the device position", () => {
    expect(getPinAbsolutePosition(at(100, 200), pins, "OUT")).toEqual(at(140, 220));
  });

  it("has no position for a pin the device does not have", () => {
    expect(getPinAbsolutePosition(at(0, 0), pins, "NOPE")).toBeNull();
  });

  it("applies the device's transform when it has one", () => {
    const rotated = getPinAbsolutePosition(at(0, 0), pins, "OUT", 40, 40, {
      rotation: 90,
      flipH: false,
      flipV: false,
    });

    // A rotated device's pins have to rotate with it, or every wire attaches
    // to thin air.
    expect(rotated).not.toEqual(at(40, 20));
  });

  it("ignores a transform when the size is unknown, since there is nothing to rotate about", () => {
    expect(
      getPinAbsolutePosition(at(0, 0), pins, "OUT", undefined, undefined, {
        rotation: 90,
        flipH: false,
        flipV: false,
      }),
    ).toEqual(at(40, 20));
  });

  it("boxes a device around its pins", () => {
    const bounds = getDeviceBoundsWithPins(at(100, 100), 60, 40, pins);

    expect(bounds.minX).toBeLessThanOrEqual(100);
    expect(bounds.maxX).toBeGreaterThanOrEqual(160);
  });
});

describe("simplifying a path", () => {
  it("drops a point that is not a bend", () => {
    expect(simplifyWirePath([at(0, 0), at(50, 0), at(100, 0)])).toEqual([at(0, 0), at(100, 0)]);
  });

  it("keeps the bends", () => {
    const bent = [at(0, 0), at(100, 0), at(100, 100)];
    expect(simplifyWirePath(bent)).toEqual(bent);
  });

  it("leaves a two-point path alone", () => {
    expect(simplifyWirePath([at(0, 0), at(10, 0)])).toEqual([at(0, 0), at(10, 0)]);
  });

  it("merges collinear segments after a drag, and keeps a diagonal", () => {
    expect(simplifyWirePathAfterDrag([at(0, 0), at(50, 0), at(100, 0)])).toEqual([at(0, 0), at(100, 0)]);
    const diagonal = [at(0, 0), at(50, 50), at(100, 100)];
    expect(simplifyWirePathAfterDrag(diagonal)).toEqual(diagonal);
    expect(simplifyWirePathAfterDrag([at(0, 0), at(10, 0)])).toEqual([at(0, 0), at(10, 0)]);
  });
});

describe("dragging a segment", () => {
  const path = [at(0, 0), at(100, 0), at(100, 100)];

  it("moves a horizontal segment vertically only", () => {
    const moved = updateWirePointsOnDrag(path, 0, "horizontal", at(40, 30));

    expect(moved[0]).toEqual(at(0, 30));
    expect(moved[1]).toEqual(at(100, 30));
    // The far end stays put, or the wire detaches from its pin.
    expect(moved[2]).toEqual(at(100, 100));
  });

  it("moves a vertical segment horizontally only", () => {
    const moved = updateWirePointsOnDrag(path, 1, "vertical", at(30, 40));

    expect(moved[1]).toEqual(at(130, 0));
    expect(moved[2]).toEqual(at(130, 100));
  });

  it("snaps the result to the grid", () => {
    expect(updateWirePointsOnDrag(path, 0, "horizontal", at(0, 27))[0]).toEqual(at(0, 30));
  });

  it("returns the path untouched for a segment index that does not exist", () => {
    expect(updateWirePointsOnDrag(path, 9, "horizontal", at(0, 30))).toEqual(path);
    expect(updateWirePointsOnDrag(path, -1, "horizontal", at(0, 30))).toEqual(path);
  });
});

describe("moving a device", () => {
  const device = "D0" as DeviceId;

  it("follows the pin at the start of a two-point wire", () => {
    const points = updateWireForDeviceMove(wire([at(0, 0), at(100, 0)]), device, at(0, 50), true);

    expect(points[0]).toEqual(at(0, 50));
    expect(points[points.length - 1]).toEqual(at(100, 0));
  });

  it("follows the pin at the end", () => {
    const points = updateWireForDeviceMove(wire([at(0, 0), at(100, 0)]), device, at(140, 60), false);

    expect(points[0]).toEqual(at(0, 0));
    expect(points[points.length - 1]).toEqual(at(140, 60));
  });

  it("keeps a three-point path orthogonal", () => {
    const points = updateWireForDeviceMove(
      wire([at(0, 0), at(100, 0), at(100, 100)]),
      device,
      at(0, 40),
      true,
    );

    for (let i = 0; i < points.length - 1; i += 1) {
      expect(getSegmentAxis(points[i], points[i + 1])).not.toBe("diagonal");
    }
  });

  it("keeps a four-point path orthogonal from either end", () => {
    const fourPoint = wire([at(0, 0), at(50, 0), at(50, 100), at(100, 100)]);

    for (const isFromPin of [true, false]) {
      const points = updateWireForDeviceMove(fourPoint, device, at(20, 60), isFromPin);
      for (let i = 0; i < points.length - 1; i += 1) {
        expect(getSegmentAxis(points[i], points[i + 1])).not.toBe("diagonal");
      }
    }
  });
});

describe("splitting a wire at a junction", () => {
  const junction = "J0" as JunctionId;
  const straight = wire([at(0, 0), at(200, 0)], { fromPin: { deviceId: "D0" as DeviceId, pinName: "OUT" } });

  it("cuts it in two, each half carrying the junction", () => {
    const result = splitWireAtPointForJunction(straight, at(100, 0), junction, "W1" as WireId, "W2" as WireId);

    expect(result).toMatchObject({ type: "split" });
    const [first, second] = (result as { wires: [WireSegment, WireSegment] }).wires;
    expect(first.points[first.points.length - 1]).toEqual(at(100, 0));
    expect(first.toJunction).toBe(junction);
    expect(second.points[0]).toEqual(at(100, 0));
    expect(second.fromJunction).toBe(junction);
    // The halves inherit the original's pin attachments at their outer ends.
    expect(first.fromPin).toEqual(straight.fromPin);
  });

  it("reports a vertex rather than splitting at a point that is already one", () => {
    const bent = wire([at(0, 0), at(100, 0), at(100, 100)]);

    expect(splitWireAtPointForJunction(bent, at(0, 0), junction, "W1" as WireId, "W2" as WireId)).toMatchObject({
      type: "vertex",
      isWireStart: true,
    });
    expect(splitWireAtPointForJunction(bent, at(100, 100), junction, "W1" as WireId, "W2" as WireId)).toMatchObject({
      type: "vertex",
      isWireEnd: true,
    });
    expect(splitWireAtPointForJunction(bent, at(100, 0), junction, "W1" as WireId, "W2" as WireId)).toMatchObject({
      type: "vertex",
      isWireStart: false,
      isWireEnd: false,
    });
  });

  it("reports nothing for a point that is not on the wire", () => {
    expect(
      splitWireAtPointForJunction(straight, at(100, 400), junction, "W1" as WireId, "W2" as WireId),
    ).toBeNull();
  });
});

describe("junction membership", () => {
  const junction = "J0" as JunctionId;

  it("knows which end of a wire meets a junction", () => {
    expect(isWireConnectedToJunction(wire([at(0, 0), at(10, 0)], { toJunction: junction }), junction)).toBe(true);
    expect(isWireConnectedToJunction(wire([at(0, 0), at(10, 0)], { fromJunction: junction }), junction)).toBe(true);
    expect(isWireConnectedToJunction(wire([at(0, 0), at(10, 0)]), junction)).toBe(false);
  });

  it("merges the two wires that met there back into one", () => {
    const first = wire([at(0, 0), at(100, 0)], {
      id: "W1" as WireId,
      fromPin: { deviceId: "D0" as DeviceId, pinName: "OUT" },
      toJunction: junction,
    });
    const second = wire([at(100, 0), at(200, 0)], {
      id: "W2" as WireId,
      fromJunction: junction,
      toPin: { deviceId: "D1" as DeviceId, pinName: "IN" },
    });

    const merged = mergeWiresAtJunction(first, second, junction, "W9" as WireId)!;

    expect(merged.id).toBe("W9");
    expect(merged.points[0]).toEqual(at(0, 0));
    expect(merged.points[merged.points.length - 1]).toEqual(at(200, 0));
    // The junction is gone, so neither end may still refer to it.
    expect(merged.fromJunction).toBeUndefined();
    expect(merged.toJunction).toBeUndefined();
    expect(merged.fromPin).toEqual(first.fromPin);
    expect(merged.toPin).toEqual(second.toPin);
  });

  it("refuses to merge wires that do not both meet the junction", () => {
    const first = wire([at(0, 0), at(100, 0)], { id: "W1" as WireId, toJunction: junction });
    const unrelated = wire([at(100, 0), at(200, 0)], { id: "W2" as WireId });

    expect(mergeWiresAtJunction(first, unrelated, junction, "W9" as WireId)).toBeNull();
  });
});

describe("floating endpoints", () => {
  const junction = "J0" as JunctionId;

  it("finds a loose end near the point", () => {
    const wires = new Map<WireId, WireSegment>([["W1" as WireId, wire([at(0, 0), at(100, 0)], { id: "W1" as WireId })]]);

    expect(findFloatingWireEndpointNear(at(2, 0), wires)).toMatchObject({ wireId: "W1", end: "from" });
    expect(findFloatingWireEndpointNear(at(100, 2), wires)).toMatchObject({ wireId: "W1", end: "to" });
    expect(findFloatingWireEndpointNear(at(50, 200), wires)).toBeNull();
  });

  it("ignores an end that is already attached", () => {
    const attached = new Map<WireId, WireSegment>([
      [
        "W1" as WireId,
        wire([at(0, 0), at(100, 0)], {
          id: "W1" as WireId,
          fromPin: { deviceId: "D0" as DeviceId, pinName: "OUT" },
          toJunction: junction,
        }),
      ],
    ]);

    // Only a loose end can be picked up and dragged onto a pin.
    expect(findFloatingWireEndpointNear(at(0, 0), attached)).toBeNull();
    expect(findFloatingWireEndpointNear(at(100, 0), attached)).toBeNull();
  });

  it("takes a tolerance, defaulting to the pin hit radius", () => {
    const wires = new Map<WireId, WireSegment>([["W1" as WireId, wire([at(0, 0), at(100, 0)], { id: "W1" as WireId })]]);

    expect(findFloatingWireEndpointNear(at(PIN_HIT_RADIUS + 4, 0), wires)).toBeNull();
    expect(findFloatingWireEndpointNear(at(PIN_HIT_RADIUS + 4, 0), wires, 30)).not.toBeNull();
  });
});
