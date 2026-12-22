/** @jest-environment jsdom */

/**
 * A drawn wire ends on the pins it joins.
 *
 * Devices sit on the grid and many pins do not: a two-input gate has its
 * inputs 8 above and 8 below its middle. A wire drawn by hand had both ends
 * snapped to the grid, so it stopped 2 short of such a pin, and a dragged
 * segment snapped every point of its wire, the ends on pins with the rest.
 * The wires made from a circuit's connections, and every wire after its
 * device has been moved, end on the pin itself: these did not.
 */
import { act, renderHook } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { useSchematicState } from "@/tools/logic/hooks/useSchematicState";
import { getEffectiveTransform } from "@/tools/logic/lib/transform-utils";
import { getPinAbsolutePosition } from "@/tools/logic/lib/wire-utils";
import type { DeviceId, JunctionId, Point, SchematicData, WireId } from "@/tools/logic/lib/types";

/** A toggle and a two-input AND gate, on the grid and not wired. */
function sheet() {
  const runtime = new LogicRuntime();
  const toggle = runtime.addDevice("VALUE_TOGGLE");
  const gate = runtime.addDevice("AND");
  const data: SchematicData = {
    version: 1,
    runtime: runtime.serialize(),
    positions: new Map([
      [toggle, { x: 40, y: 200 }],
      [gate, { x: 300, y: 100 }],
    ]),
  };
  const view = renderHook(() => useSchematicState(data));
  return { ...view, toggle, gate };
}
type State = ReturnType<typeof sheet>["result"];

function pinAt(result: State, deviceId: DeviceId, pinName: string): Point {
  const position = result.current.document.positions.get(deviceId)!;
  const layout = result.current.runtime.runtime.runtime.getDeviceLayout(deviceId)!;
  return getPinAbsolutePosition(position, layout.pins, pinName, layout.width, layout.height, getEffectiveTransform(position.transform))!;
}

/** Draws a wire as the canvas does: from a pin's own position to another's, or to a point of the sheet. */
function draw(result: State, from: { deviceId: DeviceId; pinName: string }, to: { deviceId: DeviceId; pinName: string } | Point): WireId {
  let wireId!: WireId | null;
  act(() => result.current.interaction.startWireDraw(from, pinAt(result, from.deviceId, from.pinName)));
  act(() => {
    wireId = "deviceId" in to ? result.current.interaction.completeWireDraw(to, pinAt(result, to.deviceId, to.pinName)) : result.current.interaction.completeWireDraw(null, to);
  });
  return wireId!;
}

const pointsOf = (result: State, wireId: WireId) => result.current.document.wires.get(wireId)!.points;
const isOrthogonal = (points: Point[]) => points.every((point, i) => i === 0 || point.x === points[i - 1].x || point.y === points[i - 1].y);

describe("a wire drawn by hand", () => {
  it("ends on the pin it is drawn to, where it stopped at the grid point beside it", () => {
    const { result, toggle, gate } = sheet();
    const input = pinAt(result, gate, "IN0");
    // Genuinely off the grid.
    expect(input.y % 10).not.toBe(0);

    const points = pointsOf(result, draw(result, { deviceId: toggle, pinName: "OUT" }, { deviceId: gate, pinName: "IN0" }));

    expect(points[0]).toEqual(pinAt(result, toggle, "OUT"));
    expect(points[points.length - 1]).toEqual(input);
    expect(isOrthogonal(points)).toBe(true);
  });

  it("starts on the pin it is drawn from", () => {
    const { result, toggle, gate } = sheet();

    const points = pointsOf(result, draw(result, { deviceId: gate, pinName: "IN1" }, { deviceId: toggle, pinName: "OUT" }));

    expect(points[0]).toEqual(pinAt(result, gate, "IN1"));
    expect(points[points.length - 1]).toEqual(pinAt(result, toggle, "OUT"));
    expect(isOrthogonal(points)).toBe(true);
  });

  it("still ends on the grid where it ends on no pin", () => {
    const { result, gate } = sheet();

    const points = pointsOf(result, draw(result, { deviceId: gate, pinName: "IN0" }, { x: 203, y: 137 }));

    expect(points[0]).toEqual(pinAt(result, gate, "IN0"));
    expect(points[points.length - 1]).toEqual({ x: 200, y: 140 });
  });

  it("takes a junction on the stretch that is off the grid", () => {
    const { result, toggle, gate } = sheet();
    const wireId = draw(result, { deviceId: gate, pinName: "IN0" }, { deviceId: toggle, pinName: "OUT" });
    const [first, second] = pointsOf(result, wireId);
    expect(first.y % 10).not.toBe(0);

    let junction: unknown = null;
    act(() => {
      junction = result.current.document.createJunctionOnWire({ x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }, wireId);
    });

    expect(junction).not.toBeNull();
  });
});

/*
 * A junction put on an off-grid stretch is off the grid with it, and a wire
 * to or from it has to meet it there, for the same reason as at a pin.
 */
/*
 * The junction was stored at the grid point nearest to where the wire was
 * cut, and the wire was cut on its own line: on an off-grid stretch the dot
 * sat up to 5 beside the two ends that meet in it. And 2 off the grid, the
 * row of a two-input gate's pin, the wire was cut at the grid point instead,
 * so that both halves ran askew to it.
 */
describe("a junction put on a stretch that is off the grid", () => {
  it("is on the wire, where the two halves meet, and the halves stay straight", () => {
    const { result, toggle, gate } = sheet();
    const wireId = draw(result, { deviceId: gate, pinName: "IN0" }, { deviceId: toggle, pinName: "OUT" });
    const [first, second] = pointsOf(result, wireId);
    let created!: { junctionId: JunctionId; position: Point };

    act(() => {
      created = result.current.document.createJunctionOnWire({ x: (first.x + second.x) / 2, y: first.y }, wireId)!;
    });

    const stored = result.current.document.junctions.get(created.junctionId)!.position;
    expect(stored).toEqual(created.position);
    expect(stored.y).toBe(first.y);
    const halves = [...result.current.document.wires.values()];
    expect(halves).toHaveLength(2);
    for (const half of halves) {
      expect(isOrthogonal(half.points)).toBe(true);
      expect([half.points[0], half.points[half.points.length - 1]]).toContainEqual(stored);
    }
  });
});

describe("a wire drawn to or from a junction that is off the grid", () => {
  function withJunction() {
    const view = sheet();
    const { result, toggle, gate } = view;
    const wireId = draw(result, { deviceId: gate, pinName: "IN0" }, { deviceId: toggle, pinName: "OUT" });
    const [first, second] = pointsOf(result, wireId);
    let junction!: { junctionId: JunctionId; position: Point };
    act(() => {
      junction = result.current.document.createJunctionOnWire({ x: (first.x + second.x) / 2, y: first.y }, wireId)!;
    });
    expect(junction.position.y % 10).not.toBe(0);
    return { ...view, junction };
  }

  it("starts on the junction", () => {
    const { result, junction } = withJunction();
    let wireId!: WireId | null;

    act(() => result.current.interaction.startWireDrawFromJunction(junction.junctionId, junction.position));
    act(() => {
      wireId = result.current.interaction.completeWireDraw(null, { x: junction.position.x, y: 300 });
    });

    expect(pointsOf(result, wireId!)[0]).toEqual(junction.position);
  });

  it("ends on the junction", () => {
    const { result, gate, junction } = withJunction();
    let wireId!: WireId | null;

    act(() => result.current.interaction.startWireDraw({ deviceId: gate, pinName: "IN1" }, pinAt(result, gate, "IN1")));
    act(() => {
      wireId = result.current.interaction.completeWireDraw(null, junction.position, junction.junctionId);
    });

    const points = pointsOf(result, wireId!);
    expect(points[points.length - 1]).toEqual(junction.position);
  });
});

describe("dragging a segment of a wire between two pins", () => {
  /** The wire from the toggle to the gate's first input, in three stretches: along, down a column, along. */
  function threeStretches() {
    const view = sheet();
    const { result, toggle, gate } = view;
    const wireId = draw(result, { deviceId: toggle, pinName: "OUT" }, { deviceId: gate, pinName: "IN0" });
    const from = pinAt(result, toggle, "OUT");
    const to = pinAt(result, gate, "IN0");
    act(() => result.current.document.updateWirePoints(wireId, [from, { x: 200, y: from.y }, { x: 200, y: to.y }, to]));
    return { ...view, wireId, from, to };
  }
  const drag = (result: State, wireId: WireId, grab: Point, by: Point) => {
    act(() => {
      expect(result.current.interaction.startWireSegmentDrag(wireId, grab)).toBe(true);
    });
    act(() => result.current.interaction.updateWireSegmentDrag({ x: grab.x + by.x, y: grab.y + by.y }));
    act(() => result.current.interaction.completeWireSegmentDrag());
  };

  it("leaves both ends on their pins when the column between them is moved", () => {
    const { result, wireId, from, to } = threeStretches();

    drag(result, wireId, { x: 200, y: (from.y + to.y) / 2 }, { x: 30, y: 0 });

    const points = pointsOf(result, wireId);
    expect(points).toEqual([from, { x: 230, y: from.y }, { x: 230, y: to.y }, to]);
  });

  it("keeps the wire on its pin when the stretch at the pin is moved off it", () => {
    const { result, wireId, to } = threeStretches();

    // The last stretch runs along the pin's own row; 10 down is the next grid row.
    drag(result, wireId, { x: (200 + to.x) / 2, y: to.y }, { x: 0, y: 10 });

    const points = pointsOf(result, wireId);
    expect(points[points.length - 1]).toEqual(to);
    expect(isOrthogonal(points)).toBe(true);
    // And the stretch itself is where it was dragged to, on the grid.
    expect(points.some((point) => point.y === Math.round((to.y + 10) / 10) * 10)).toBe(true);
  });
});
