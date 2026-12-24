import { LogicRuntime, MAX_PASSES_PER_TICK } from "@/tools/logic/lib/LogicRuntime";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import type { DeviceId } from "@/tools/logic/lib/types";

/**
 * One loop() is one tick, and a tick drains propagation to quiescence. A
 * combinational chain settles in one tick however deep it is; stepping runs
 * one level at a time; `ticks` delays keep their meaning; and a circuit that
 * will not settle is reported instead of silently truncated.
 */

function outputOf(runtime: LogicRuntime, deviceId: DeviceId, pinName: string) {
  return runtime.getDevice(deviceId)!.context.output.get(pinName);
}

/** SHEET_INPUT feeding a chain of `length` inverters; returns the input and the last inverter. */
function buildChain(runtime: LogicRuntime, length: number) {
  const input = runtime.addDevice("SHEET_INPUT", { label: "IN" });
  let previous: { deviceId: DeviceId; pinName: string } = { deviceId: input, pinName: "OUT" };
  let last: DeviceId = input;
  for (let i = 0; i < length; i++) {
    const inverter = runtime.addDevice("INVERTER");
    runtime.addConnection(previous, { deviceId: inverter, pinName: "IN" });
    previous = { deviceId: inverter, pinName: "OUT" };
    last = inverter;
  }
  for (let i = 0; i < 20; i++) runtime.loop(); // flush the construction
  return { input, last };
}

describe("loop() drains to quiescence", () => {
  it("settles an 8-inverter chain in one loop()", () => {
    const runtime = new LogicRuntime();
    const { input, last } = buildChain(runtime, 8);
    expect(outputOf(runtime, last, "OUT")).toBe(false);

    runtime.setSheetInputValue(input, true);
    runtime.loop();

    expect(outputOf(runtime, last, "OUT")).toBe(true);
    expect(runtime.getQueueSize()).toBe(0);
  });

  it("advances one level per step and completes the tick only at quiescence", () => {
    const runtime = new LogicRuntime();
    const { input, last } = buildChain(runtime, 8);
    const tickBefore = runtime.getTickCount();
    runtime.setSheetInputValue(input, true);

    // 1 level for the sheet input's change + 8 inverter levels = 9 steps
    for (let level = 1; level <= 8; level++) {
      runtime.loop({ maxPasses: 1 });
      expect(runtime.getTickCount()).toBe(tickBefore);
      expect(runtime.getQueueSize()).toBeGreaterThan(0);
    }
    expect(outputOf(runtime, last, "OUT")).toBe(false);

    runtime.loop({ maxPasses: 1 });
    expect(outputOf(runtime, last, "OUT")).toBe(true);
    expect(runtime.getQueueSize()).toBe(0);
    expect(runtime.getTickCount()).toBe(tickBefore + 1);
  });

  it("applies a result with ticks: 3 on the fourth tick after it was produced", () => {
    const delayed: DeviceDefinition = {
      ...DEVICE_INDEX.BUFFER,
      compute: (context) => [{ ticks: 3, output: { OUT: context.input.get("IN") } }],
    };
    DEVICE_INDEX.TEST_DELAY = delayed;
    try {
      const runtime = new LogicRuntime();
      const input = runtime.addDevice("SHEET_INPUT", { label: "IN" });
      const slow = runtime.addDevice("TEST_DELAY");
      runtime.addConnection({ deviceId: input, pinName: "OUT" }, { deviceId: slow, pinName: "IN" });
      for (let i = 0; i < 20; i++) runtime.loop();
      expect(outputOf(runtime, slow, "OUT")).toBe(false);

      runtime.setSheetInputValue(input, true);
      // Tick 1 processes the input change and produces the delayed result;
      // it then waits two full ticks and is applied on the fourth.
      for (let tick = 1; tick <= 3; tick++) {
        runtime.loop();
        expect(outputOf(runtime, slow, "OUT")).toBe(false);
      }
      runtime.loop();
      expect(outputOf(runtime, slow, "OUT")).toBe(true);
    } finally {
      delete DEVICE_INDEX.TEST_DELAY;
    }
  });

  it("reports a ring oscillator as unsettled and clears the report once it is broken", () => {
    const runtime = new LogicRuntime();
    const hex = runtime.addDevice("74LS04");
    runtime.addConnection({ deviceId: hex, pinName: "1Y" }, { deviceId: hex, pinName: "1A" });
    const versionBefore = runtime.getDiagnosticsVersion();

    const start = Date.now();
    runtime.loop();
    expect(Date.now() - start).toBeLessThan(2000);

    const overflow = runtime.getRuntimeDiagnostics().warnings.find((w) => w.code === "QUEUE_OVERFLOW");
    expect(overflow?.message).toContain(`${MAX_PASSES_PER_TICK} passes`);
    expect(runtime.getDiagnosticsVersion()).toBe(versionBefore + 1);

    // The simulation keeps ticking while unsettled, and the report is raised once
    runtime.loop();
    expect(runtime.getTickCount()).toBe(2);
    expect(runtime.getDiagnosticsVersion()).toBe(versionBefore + 1);

    runtime.removeConnection({ deviceId: hex, pinName: "1Y" }, { deviceId: hex, pinName: "1A" });
    runtime.loop();
    expect(runtime.getRuntimeDiagnostics().warnings).toEqual([]);
    expect(runtime.getDiagnosticsVersion()).toBe(versionBefore + 2);
  });
});

describe("updates dropped at the queue's limit", () => {
  // The queue holds 10,000 items; one more is dropped. A drop was reported
  // only as "unsettled", which the next tick that drains clears again, and
  // which blames an oscillation. So updates could be lost for good - the
  // circuit left computing from values that never arrived - with nothing
  // on screen to say so by the time anyone looked.
  const LIMIT = 10_000;

  /** A buffer whose input is flipped `times` times with no tick in between: one queued update a flip. */
  function flood(times: number) {
    const runtime = new LogicRuntime();
    const buffer = runtime.addDevice("BUFFER");
    for (let i = 0; i < 6; i += 1) runtime.loop();
    for (let i = 0; i < times; i += 1) runtime.triggerInput(buffer, "IN", i % 2 === 0);
    return runtime;
  }
  const dropped = (runtime: LogicRuntime) => runtime.getRuntimeDiagnostics().warnings.filter((warning) => warning.code === "UPDATES_DROPPED");

  it("are counted and reported, and the report outlasts the tick that drains the queue", () => {
    const runtime = flood(LIMIT + 25);
    expect(dropped(runtime)).toHaveLength(1);

    for (let i = 0; i < 4; i += 1) runtime.loop();

    // The queue is empty and the circuit reads as settled; what was lost is still lost.
    expect(runtime.getQueueSize()).toBe(0);
    expect(runtime.getRuntimeDiagnostics().warnings.some((warning) => warning.code === "QUEUE_OVERFLOW")).toBe(false);
    const [warning] = dropped(runtime);
    expect(warning?.message).toContain("25 updates were dropped");
    expect(warning?.message).toContain("10000");
  });

  it("move the diagnostics version each time, so the count on screen is the count", () => {
    const runtime = flood(LIMIT);
    const before = runtime.getDiagnosticsVersion();

    runtime.triggerInput(runtime.getAllDevices()[0]!, "IN", LIMIT % 2 === 0);

    expect(runtime.getDiagnosticsVersion()).toBeGreaterThan(before);
    expect(dropped(runtime)[0]?.message).toContain("1 update was dropped");
  });

  it("are not reported when nothing was dropped", () => {
    const runtime = flood(LIMIT - 5);
    for (let i = 0; i < 4; i += 1) runtime.loop();

    expect(dropped(runtime)).toEqual([]);
  });

  it("are forgotten on a reset, and on a clear", () => {
    const runtime = flood(LIMIT + 3);
    runtime.reset();
    expect(dropped(runtime)).toEqual([]);

    const cleared = flood(LIMIT + 3);
    cleared.clear();
    expect(dropped(cleared)).toEqual([]);
  });
});
