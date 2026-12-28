/**
 * What the Tick Log holds.
 *
 * The log is "what each device computed". Only one of the runtime's computes
 * wrote to it: the one a changed wire starts. So it held what a change
 * disturbed and never the change itself: a clock's edge was missing and the
 * gate after it was there, a click on a switch was missing and the lamp it
 * lit was there, and a value given to a sheet's input from outside left no
 * line at all until something inside reacted.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { ComputeLogEntry, DeviceId } from "@/tools/logic/lib/types";

/** A few ticks: a gate's answer is a tick behind its inputs. */
function settle(runtime: LogicRuntime): void {
  for (let tick = 0; tick < 4; tick++) runtime.loop();
}

function logged() {
  const runtime = new LogicRuntime();
  const entries: ComputeLogEntry[] = [];
  runtime.setComputeLogger((entry) => entries.push(entry));
  const of = (deviceId: DeviceId) => entries.filter((entry) => entry.deviceId === deviceId);
  return { runtime, entries, of };
}

describe("the compute that starts a change", () => {
  it("is in the log for a click on a toggle, ahead of what the toggle drives", () => {
    const { runtime, entries, of } = logged();
    const toggle = runtime.addDevice("VALUE_TOGGLE");
    const buffer = runtime.addDevice("BUFFER");
    runtime.addConnection({ deviceId: toggle, pinName: "OUT" }, { deviceId: buffer, pinName: "IN" });
    settle(runtime);
    entries.length = 0;

    runtime.triggerClick(toggle);
    settle(runtime);

    expect(entries.map((entry) => entry.deviceId)).toEqual([toggle, buffer]);
    // The click is among what the switch computed from, and what it changed in itself is named.
    expect(of(toggle)[0]).toMatchObject({ deviceType: "VALUE_TOGGLE", inputs: { "<CLICK>": true }, outputs: { OUT: false }, stateChanges: { currentIndex: { before: 0, after: 1 } } });
    expect(of(buffer)[0].inputs).toMatchObject({ IN: false });
  });

  it("is in the log for a clock's edge, and not for the ticks between its edges", () => {
    const { runtime, entries, of } = logged();
    const clock = runtime.addDevice("FREE_CLOCK", { period: 8, dutyCycle: 0.5 });
    // Placing a device computes it once, and that is a line too.
    entries.length = 0;

    for (let tick = 0; tick < 32; tick++) runtime.loop();

    const edges = of(clock);
    // Four periods: an edge up and an edge down in each, give or take the one it starts on.
    expect(edges.length).toBeGreaterThanOrEqual(7);
    expect(edges.length).toBeLessThanOrEqual(9);
    // Its count down to the next edge is its own business, and no line.
    // The pass that computed it is the tick's own.
    expect(edges.every((entry) => entry.inputs["<TICK>"] === true)).toBe(true);
    // Each line is a change: no two in a row say the same.
    const levels = edges.map((entry) => JSON.stringify(entry.outputs));
    expect(levels.some((level, i) => i > 0 && level === levels[i - 1])).toBe(false);
  });

  it("is in the log for a value given to a pin from outside", () => {
    const { runtime, entries, of } = logged();
    const gate = runtime.addDevice("AND");
    settle(runtime);
    entries.length = 0;

    runtime.triggerInput(gate, "IN0", false);

    expect(of(gate)).toHaveLength(1);
    expect(of(gate)[0]).toMatchObject({ deviceType: "AND", inputs: { IN0: false } });
  });

  it("is in the log for a value given to a sheet's input", () => {
    const { runtime, entries, of } = logged();
    const port = runtime.addDevice("SHEET_INPUT", { label: "A" });
    settle(runtime);
    entries.length = 0;

    runtime.setSheetInputValue(port, true);

    expect(of(port)).toHaveLength(1);
    expect(of(port)[0].outputs).toEqual({ OUT: true });
  });

  it("is in the log for a device run again on what is set on it", () => {
    const { runtime, entries, of } = logged();
    const gate = runtime.addDevice("AND");
    settle(runtime);
    entries.length = 0;

    runtime.refreshDevice(gate);

    expect(of(gate)).toHaveLength(1);
  });
});

describe("what the log held already", () => {
  it("is still one line for a device a changed wire reaches", () => {
    const { runtime, entries, of } = logged();
    const gate = runtime.addDevice("AND");
    const buffer = runtime.addDevice("BUFFER");
    runtime.addConnection({ deviceId: gate, pinName: "Y" }, { deviceId: buffer, pinName: "IN" });
    settle(runtime);
    entries.length = 0;

    runtime.triggerInput(gate, "IN0", false);
    settle(runtime);

    expect(of(buffer)).toHaveLength(1);
    expect(of(buffer)[0]).toMatchObject({ inputs: { IN: false }, outputs: { OUT: false } });
  });
});

describe("what the runtime does, with a log or without", () => {
  const run = (withLog: boolean) => {
    const runtime = new LogicRuntime();
    if (withLog) runtime.setComputeLogger(() => {});
    const clock = runtime.addDevice("FREE_CLOCK", { period: 4, dutyCycle: 0.5 });
    const dip = runtime.addDevice("DIP_SWITCH");
    const gate = runtime.addDevice("AND");
    runtime.addConnection({ deviceId: clock, pinName: "OUT" }, { deviceId: gate, pinName: "IN0" });
    // Two clicks in a row, before any tick: both switches stay on.
    runtime.triggerClick(dip, "sw0");
    runtime.triggerClick(dip, "sw1");
    for (let tick = 0; tick < 9; tick++) runtime.loop();
    return JSON.stringify(runtime.serialize({ includeState: true }));
  };

  it("is the same", () => {
    expect(run(true)).toBe(run(false));
  });
});
