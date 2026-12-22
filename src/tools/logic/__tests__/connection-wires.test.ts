/**
 * The showcase format declares connections, not wires.
 *
 * `WiresLayer` renders from the `wires` map, which a saved schematic populates
 * and the showcase format does not — so the entire device catalogue drew no
 * wires at all while its captions said things like "Both inputs are connected
 * to VCC, so the LED lights". `svg .wires-layer path` counted 0 across all 224
 * loadable demos.
 */
import { wiresFromConnections } from "@/tools/logic/lib/connection-wires";
import type {
  CompositePin,
  DeviceId,
  DevicePosition,
  PinConfiguration,
} from "@/tools/logic/lib/types";

/** A pin at a point. The direction is irrelevant to routing but the type wants one. */
const at = (x: number, y: number) => ({ x, y, direction: "input" as const });

type Layout = { pins: PinConfiguration; width: number; height: number };

const pin = (deviceId: string, pinName: string) =>
  ({ deviceId: deviceId as DeviceId, pinName }) as CompositePin;

/**
 * Two devices, 100px apart, each with one pin on its right edge at mid-height.
 *
 * `getPinAbsolutePosition` adds the pin's offset to the device origin, so `a`'s
 * OUT lands at (30, 10) and `b`'s IN at (100, 40).
 */
function scene() {
  const positions = new Map<DeviceId, DevicePosition>([
    ["a" as DeviceId, { x: 0, y: 0 }],
    ["b" as DeviceId, { x: 100, y: 40 }],
  ]);

  const layouts: Record<string, Layout> = {
    a: { pins: { OUT: at(30, 10) }, width: 30, height: 20 },
    b: { pins: { IN: at(0, 0) }, width: 30, height: 20 },
  };

  return {
    positions,
    runtime: { getDeviceLayout: (id: DeviceId) => layouts[id] ?? null },
  };
}

describe("wiresFromConnections", () => {
  it("draws one wire per connection, between the two pins", () => {
    const { positions, runtime } = scene();

    const wires = wiresFromConnections(
      [{ from: pin("a", "OUT"), to: pin("b", "IN") }],
      positions,
      runtime,
    );

    expect(wires.size).toBe(1);
    const [wire] = [...wires.values()];
    expect(wire.points[0]).toEqual({ x: 30, y: 10 });
    expect(wire.points[wire.points.length - 1]).toEqual({ x: 100, y: 40 });
  });

  it("keeps the pins on the wire, so it can be coloured and removed like a drawn one", () => {
    // Everything downstream — signal colour, hit-testing, deleting the wire and
    // its runtime connection with it — works off these.
    const { positions, runtime } = scene();

    const [wire] = [
      ...wiresFromConnections(
        [{ from: pin("a", "OUT"), to: pin("b", "IN") }],
        positions,
        runtime,
      ).values(),
    ];

    expect(wire.fromPin).toEqual(pin("a", "OUT"));
    expect(wire.toPin).toEqual(pin("b", "IN"));
  });

  it("routes orthogonally, the way the editor does when a person draws one", () => {
    const { positions, runtime } = scene();

    const [wire] = [
      ...wiresFromConnections(
        [{ from: pin("a", "OUT"), to: pin("b", "IN") }],
        positions,
        runtime,
      ).values(),
    ];

    // Every segment runs along one axis only.
    for (let i = 1; i < wire.points.length; i++) {
      const previous = wire.points[i - 1];
      const current = wire.points[i];
      expect(previous.x === current.x || previous.y === current.y).toBe(true);
    }
  });

  // A connection between two pins that go both ways is listed once in each
  // direction, and each listing was drawn: two wires on top of one another.
  // Deleting one took both directions out of the circuit, and the other
  // stayed on the sheet, joined to nothing.
  it("draws one wire for the two directions of a connection between pins that go both ways", () => {
    const { positions, runtime } = scene();

    const wires = wiresFromConnections(
      [
        { from: pin("a", "OUT"), to: pin("b", "IN") },
        { from: pin("b", "IN"), to: pin("a", "OUT") },
      ],
      positions,
      runtime,
    );

    expect([...wires.values()].map((wire) => [wire.fromPin, wire.toPin])).toEqual([[pin("a", "OUT"), pin("b", "IN")]]);
  });

  it("draws one wire for a connection that is listed twice", () => {
    const { positions, runtime } = scene();
    const connection = { from: pin("a", "OUT"), to: pin("b", "IN") };

    expect(wiresFromConnections([connection, { ...connection }], positions, runtime).size).toBe(1);
  });

  it("gives each wire its own id", () => {
    const { positions } = scene();
    // Two connections that are not one: `b` has a second pin here.
    const layouts: Record<string, Layout> = {
      a: { pins: { OUT: at(30, 10) }, width: 30, height: 20 },
      b: { pins: { IN: at(0, 0), EN: at(0, 10) }, width: 30, height: 20 },
    };

    const wires = wiresFromConnections(
      [
        { from: pin("a", "OUT"), to: pin("b", "IN") },
        { from: pin("a", "OUT"), to: pin("b", "EN") },
      ],
      positions,
      { getDeviceLayout: (id: DeviceId) => layouts[id] ?? null },
    );

    expect(wires.size).toBe(2);
    for (const [id, wire] of wires) expect(wire.id).toBe(id);
  });

  it("skips a connection whose device has no position, rather than drawing to the origin", () => {
    // A device that failed to load should leave a gap, not a line to the
    // top-left corner of the canvas.
    const { positions, runtime } = scene();

    const wires = wiresFromConnections(
      [{ from: pin("a", "OUT"), to: pin("missing", "IN") }],
      positions,
      runtime,
    );

    expect(wires.size).toBe(0);
  });

  it("skips a connection naming a pin the device does not have", () => {
    const { positions, runtime } = scene();

    const wires = wiresFromConnections(
      [{ from: pin("a", "NOSUCHPIN"), to: pin("b", "IN") }],
      positions,
      runtime,
    );

    expect(wires.size).toBe(0);
  });

  it("returns nothing for a schematic with no connections", () => {
    const { positions, runtime } = scene();

    expect(wiresFromConnections([], positions, runtime).size).toBe(0);
  });

  it("follows a rotated device's pin", () => {
    // The demos use transforms, and a wire drawn to an untransformed pin
    // position would leave the symbol.
    const positions = new Map<DeviceId, DevicePosition>([
      ["a" as DeviceId, { x: 0, y: 0, transform: { rotation: 90, flipH: false, flipV: false } }],
      ["b" as DeviceId, { x: 100, y: 40 }],
    ]);
    const layouts: Record<string, Layout> = {
      a: { pins: { OUT: at(30, 10) }, width: 30, height: 20 },
      b: { pins: { IN: at(0, 0) }, width: 30, height: 20 },
    };
    const runtime = { getDeviceLayout: (id: DeviceId) => layouts[id] ?? null };

    const [rotated] = [
      ...wiresFromConnections(
        [{ from: pin("a", "OUT"), to: pin("b", "IN") }],
        positions,
        runtime,
      ).values(),
    ];

    expect(rotated.points[0]).not.toEqual({ x: 30, y: 10 });
  });
});
