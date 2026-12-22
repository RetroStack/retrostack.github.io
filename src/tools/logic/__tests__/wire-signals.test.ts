/**
 * What a wire shows while the circuit runs.
 *
 * A wire took its colour from the output of the pin it was *drawn from*. That
 * is the driver only when the wire was drawn from an output: a wire begun at
 * an input, the far half of a wire split by a junction and a branch drawn out
 * of a junction all have no such pin and showed High-Z blue, and an output
 * that was Invalid showed blue as well. A wire carries what its net carries,
 * whichever way it was drawn.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { wireSignals } from "@/tools/logic/lib/wire-signals";
import type { CompositePin, DeviceId, Junction, JunctionId, WireId, WireSegment } from "@/tools/logic/lib/types";

const pin = (deviceId: DeviceId, pinName: string): CompositePin => ({ deviceId, pinName });
const POINTS = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
];
const wire = (id: string, ends: Omit<WireSegment, "id" | "points">): [WireId, WireSegment] => [id as WireId, { id: id as WireId, points: POINTS, ...ends }];
const junction = (id: string, wireIds: string[]): [JunctionId, Junction] => [id as JunctionId, { id: id as JunctionId, position: { x: 0, y: 0 }, wireIds: wireIds as WireId[] }];
const settle = (runtime: LogicRuntime) => {
  for (let i = 0; i < 4; i++) runtime.loop();
};

/** A source of `level` into an LED. */
function driven(level: "VCC" | "GND") {
  const runtime = new LogicRuntime();
  const source = runtime.addDevice(level);
  const led = runtime.addDevice("LED");
  runtime.addConnection(pin(source, "OUT"), pin(led, "IN"));
  settle(runtime);
  return { runtime, source, led };
}

describe("wireSignals", () => {
  it("gives a wire the level its net is at", () => {
    const high = driven("VCC");
    const low = driven("GND");

    expect(wireSignals(new Map([wire("W0", { fromPin: pin(high.source, "OUT"), toPin: pin(high.led, "IN") })]), new Map(), high.runtime).wires.get("W0" as WireId)).toBe(true);
    expect(wireSignals(new Map([wire("W0", { fromPin: pin(low.source, "OUT"), toPin: pin(low.led, "IN") })]), new Map(), low.runtime).wires.get("W0" as WireId)).toBe(false);
  });

  it("gives it the same level when it was drawn from the input back to the output", () => {
    const { runtime, source, led } = driven("VCC");

    const signals = wireSignals(new Map([wire("W0", { fromPin: pin(led, "IN"), toPin: pin(source, "OUT") })]), new Map(), runtime);

    expect(signals.wires.get("W0" as WireId)).toBe(true);
  });

  it("gives both halves of a wire split by a junction, a branch out of it, and the junction itself the net's level", () => {
    const runtime = new LogicRuntime();
    const source = runtime.addDevice("VCC");
    const led = runtime.addDevice("LED");
    const other = runtime.addDevice("LED");
    runtime.addConnection(pin(source, "OUT"), pin(led, "IN"));
    runtime.addConnection(pin(source, "OUT"), pin(other, "IN"));
    settle(runtime);
    const wires = new Map([
      wire("W0", { fromPin: pin(source, "OUT"), toJunction: "J0" as JunctionId }),
      wire("W1", { fromJunction: "J0" as JunctionId, toPin: pin(led, "IN") }),
      wire("W2", { fromJunction: "J0" as JunctionId, toPin: pin(other, "IN") }),
    ]);

    const signals = wireSignals(wires, new Map([junction("J0", ["W0", "W1", "W2"])]), runtime);

    expect([...signals.wires.values()]).toEqual([true, true, true]);
    expect(signals.junctions.get("J0" as JunctionId)).toBe(true);
  });

  it("gives a wire between two junctions its net's level, through both", () => {
    const { runtime, source, led } = driven("VCC");
    const wires = new Map([
      wire("W0", { fromPin: pin(source, "OUT"), toJunction: "J0" as JunctionId }),
      wire("W1", { fromJunction: "J0" as JunctionId, toJunction: "J1" as JunctionId }),
      wire("W2", { fromJunction: "J1" as JunctionId, toPin: pin(led, "IN") }),
    ]);

    const signals = wireSignals(wires, new Map([junction("J0", ["W0", "W1"]), junction("J1", ["W1", "W2"])]), runtime);

    expect(signals.wires.get("W1" as WireId)).toBe(true);
    expect([...signals.junctions.values()]).toEqual([true, true]);
  });

  it("keeps Invalid apart from High-Z: an output that is Invalid, and one that drives nothing", () => {
    const runtime = new LogicRuntime();
    const gate = runtime.addDevice("AND");
    const buffer = runtime.addDevice("TRI_STATE_BUFFER");
    settle(runtime);
    const invalid = runtime.getDevice(gate)!;
    invalid.context.output.set("Y", undefined);
    const released = runtime.getDevice(buffer)!;
    const out = Object.entries(runtime.getDeviceLayout(buffer)!.pins).find(([, def]) => def.direction === "output")![0];
    released.context.output.set(out, null);

    const signals = wireSignals(new Map([wire("W0", { fromPin: pin(gate, "Y") }), wire("W1", { fromPin: pin(buffer, out) })]), new Map(), runtime);

    expect(signals.wires.get("W0" as WireId)).toBeUndefined();
    expect(signals.wires.has("W0" as WireId)).toBe(true);
    expect(signals.wires.get("W1" as WireId)).toBeNull();
  });

  it("shows what the wire carries at an inverted input, not what the pin makes of it", () => {
    const runtime = new LogicRuntime();
    const source = runtime.addDevice("VCC");
    const led = runtime.addDevice("LED");
    runtime.setPinConfig(led, "IN", { inverted: true });
    runtime.addConnection(pin(source, "OUT"), pin(led, "IN"));
    settle(runtime);
    expect(runtime.getDevice(led)!.context.input.get("IN")).toBe(false);

    const signals = wireSignals(new Map([wire("W0", { fromPin: pin(led, "IN"), toPin: pin(source, "OUT") })]), new Map(), runtime);

    expect(signals.wires.get("W0" as WireId)).toBe(true);
  });

  it("gives a wire that is on no pin, or on a device that is gone, High-Z", () => {
    const { runtime } = driven("VCC");

    const signals = wireSignals(new Map([wire("W0", {}), wire("W1", { fromPin: pin("D99" as DeviceId, "OUT") })]), new Map(), runtime);

    expect([...signals.wires.values()]).toEqual([null, null]);
  });
});
