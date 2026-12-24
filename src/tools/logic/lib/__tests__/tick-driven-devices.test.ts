/**
 * Devices that keep time, in a circuit: a pulse that ends by itself, and a
 * count that goes by the tick and not by what else is switching.
 *
 * They were computed only when an input changed. An edge detector's pulse
 * stood until the next edge, a monostable's until its inputs had changed a
 * few times more (never, if they were held), and a 74LS124 did not
 * oscillate. The devices' own sequences say the same of each alone
 * (device-tests.test.ts); these are the cases that need a second device.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { CompositePin, DeviceId } from "@/tools/logic/lib/types";

const pin = (deviceId: DeviceId, pinName: string): CompositePin => ({ deviceId, pinName });
const outputOf = (runtime: LogicRuntime, deviceId: DeviceId, pinName: string) => runtime.getDevice(deviceId)!.context.output.get(pinName);
const inputOf = (runtime: LogicRuntime, deviceId: DeviceId, pinName: string) => runtime.getDevice(deviceId)!.context.input.get(pinName);
/** What `read` gives after each of `ticks` ticks. */
function trace<T>(runtime: LogicRuntime, ticks: number, read: () => T): T[] {
  const seen: T[] = [];
  for (let i = 0; i < ticks; i++) {
    runtime.loop();
    seen.push(read());
  }
  return seen;
}

describe("an edge detector in a circuit", () => {
  it("gives what follows it a pulse of one tick for each edge", () => {
    const runtime = new LogicRuntime();
    const source = runtime.addDevice("SHEET_INPUT", { label: "IN" });
    const detector = runtime.addDevice("EDGE_DETECTOR", { mode: "rising" });
    const load = runtime.addDevice("BUFFER");
    runtime.addConnection(pin(source, "OUT"), pin(detector, "IN"));
    runtime.addConnection(pin(detector, "OUT"), pin(load, "IN"));
    trace(runtime, 3, () => null);

    runtime.setSheetInputValue(source, true);
    const pulse = trace(runtime, 5, () => inputOf(runtime, load, "IN"));

    expect(pulse.filter((value) => value === true)).toHaveLength(1);
    expect(pulse.at(-1)).toBe(false);
  });

  it("does not keep the circuit from settling once the pulse is over", () => {
    const runtime = new LogicRuntime();
    runtime.addDevice("EDGE_DETECTOR");
    trace(runtime, 5, () => null);

    expect(runtime.getQueueSize()).toBe(0);
  });
});

describe("a monostable in a circuit", () => {
  /** A 74LS123 whose first half is triggered by `trigger`, with a clock of two ticks on its second half's B. */
  function build(withClock: boolean) {
    const runtime = new LogicRuntime();
    // The clock first: its result is then ahead of the monostable's in every tick's queue.
    const clock = withClock ? runtime.addDevice("FREE_CLOCK", { period: 2, dutyCycle: 0.5 }) : null;
    const gnd = runtime.addDevice("GND");
    const vcc = runtime.addDevice("VCC");
    const trigger = runtime.addDevice("SHEET_INPUT", { label: "T" });
    const mono = runtime.addDevice("74LS123");
    runtime.addConnection(pin(vcc, "OUT"), pin(mono, "1CLR"));
    runtime.addConnection(pin(vcc, "OUT"), pin(mono, "2CLR"));
    runtime.addConnection(pin(gnd, "OUT"), pin(mono, "1A"));
    runtime.addConnection(pin(trigger, "OUT"), pin(mono, "1B"));
    // The second half never triggers (its A is high); its B only makes the chip compute.
    runtime.addConnection(pin(vcc, "OUT"), pin(mono, "2A"));
    if (clock) runtime.addConnection(pin(clock, "OUT"), pin(mono, "2B"));
    else runtime.addConnection(pin(gnd, "OUT"), pin(mono, "2B"));
    trace(runtime, 6, () => null);
    return { runtime, trigger, mono };
  }
  function pulseLength(withClock: boolean): number {
    const { runtime, trigger, mono } = build(withClock);
    expect(outputOf(runtime, mono, "1Q")).toBe(false);
    runtime.setSheetInputValue(trigger, true);
    const seen = trace(runtime, 20, () => outputOf(runtime, mono, "1Q"));
    expect(seen.at(-1)).toBe(false);
    return seen.filter((value) => value === true).length;
  }

  it("ends its pulse with its inputs held", () => {
    expect(pulseLength(false)).toBe(4);
  });

  it("makes it as long while its other half's input is switching every tick", () => {
    expect(pulseLength(true)).toBe(pulseLength(false));
  });
});

describe("a 74LS124 in a circuit", () => {
  it("oscillates at its period with its inputs held", () => {
    const runtime = new LogicRuntime();
    const gnd = runtime.addDevice("GND");
    const vco = runtime.addDevice("74LS124", { period1: 6, period2: 10 });
    runtime.addConnection(pin(gnd, "OUT"), pin(vco, "1OE"));
    runtime.addConnection(pin(gnd, "OUT"), pin(vco, "1FC"));
    trace(runtime, 12, () => null);

    const seen = trace(runtime, 12, () => outputOf(runtime, vco, "1Z"));

    // Two periods of six: three ticks high and three low, twice over, wherever in the period the trace began.
    expect(seen.filter((value) => value === true)).toHaveLength(6);
    expect(seen.slice(0, 6)).toEqual(seen.slice(6));
    const changes = seen.filter((value, index) => index > 0 && value !== seen[index - 1]).length;
    expect(changes).toBeGreaterThanOrEqual(3);
    expect(changes).toBeLessThanOrEqual(4);
  });
});
