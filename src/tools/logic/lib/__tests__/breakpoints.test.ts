/**
 * The Breakpoint device says when its condition holds, and the runtime says
 * which breakpoints do: what a free run in Debug mode stops at.
 *
 * It was described as a breakpoint that triggers on a condition, and nothing
 * paused on it: it drove an output, and the run went on.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import type { DeviceId } from "@/tools/logic/lib/types";

/** A toggle, low, into each of `count` breakpoints, in level mode unless told. */
function circuit(count = 1, edgeMode: "level" | "edge" = "level") {
  const draft = new LogicRuntime();
  const toggles: DeviceId[] = [];
  const breakpoints: DeviceId[] = [];
  for (let i = 0; i < count; i++) {
    const toggle = draft.addDevice("VALUE_TOGGLE");
    // Low first: a toggle starts on the first of its values.
    draft.setConfig(toggle, "enabledValues", [false, true]);
    const breakpoint = draft.addDevice("BREAKPOINT");
    draft.setConfig(breakpoint, "edgeMode", edgeMode);
    draft.addConnection({ deviceId: toggle, pinName: "OUT" }, { deviceId: breakpoint, pinName: "COND" });
    toggles.push(toggle);
    breakpoints.push(breakpoint);
  }
  // Opened as a saved sheet is, so that each device powers on with its config.
  const runtime = LogicRuntime.fromSerialized(draft.serialize());
  runtime.loop();
  /** Flips a toggle and runs the tick that carries it. */
  const flip = (index = 0) => {
    runtime.triggerClick(toggles[index]);
    runtime.loop();
  };
  return { runtime, toggles, breakpoints, flip };
}

describe("the Breakpoint device", () => {
  const definition = getDeviceDefinition("BREAKPOINT")!;

  it("is a breakpoint to the runtime, by its role", () => {
    expect(definition.role).toEqual({ kind: "breakpoint" });
  });

  it("takes level or edge for its trigger mode, and nothing else", () => {
    expect(definition.getConfigMetadata?.().edgeMode).toMatchObject({ type: "select", options: ["level", "edge"] });
  });
});

describe("LogicRuntime.getTriggeredBreakpoints", () => {
  it("is empty on a sheet with no breakpoint, and while no condition holds", () => {
    expect(new LogicRuntime().getTriggeredBreakpoints()).toEqual([]);
    expect(circuit().runtime.getTriggeredBreakpoints()).toEqual([]);
  });

  it("names a breakpoint for as long as its condition is high, in level mode", () => {
    const { runtime, breakpoints, flip } = circuit();

    flip();
    expect(runtime.getTriggeredBreakpoints()).toEqual(breakpoints);
    runtime.loop();
    expect(runtime.getTriggeredBreakpoints()).toEqual(breakpoints);

    flip();
    expect(runtime.getTriggeredBreakpoints()).toEqual([]);
  });

  it("names it for the tick its condition rises on, in edge mode", () => {
    const { runtime, breakpoints, flip } = circuit(1, "edge");

    flip();
    expect(runtime.getTriggeredBreakpoints()).toEqual(breakpoints);
    // Still high, and no longer rising.
    runtime.loop();
    expect(runtime.getTriggeredBreakpoints()).toEqual([]);
  });

  it("names each one whose condition holds, in the order of the sheet's devices", () => {
    const { runtime, breakpoints, flip } = circuit(3);

    flip(2);
    flip(0);

    expect(runtime.getTriggeredBreakpoints()).toEqual([breakpoints[0], breakpoints[2]]);
  });
});
