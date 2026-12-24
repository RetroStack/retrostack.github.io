/**
 * A device whose compute throws must not take the simulation with it.
 *
 * There is a real path to this: getSingleInput throws when handed a bus value,
 * and 214 device files call it. Before containment, the throw escaped loop()
 * into the tick callback, and in max-speed mode that happens before the next
 * frame is scheduled - so the simulation stopped for good while the UI still
 * said Running.
 */

import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";

const THROWER = "AND";

/** Replace a device definition's compute for the duration of one test. */
function withThrowingCompute(type: string, run: () => void): void {
  const definition = DEVICE_INDEX[type] as { compute: unknown };
  const original = definition.compute;
  definition.compute = () => {
    throw new Error("boom");
  };
  try {
    run();
  } finally {
    definition.compute = original;
  }
}

describe("compute faults", () => {
  it("does not let a throwing device escape loop()", () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      withThrowingCompute(THROWER, () => {
        const runtime = new LogicRuntime();
        const bad = runtime.addDevice(THROWER);

        expect(() => {
          for (let i = 0; i < 5; i++) runtime.loop();
        }).not.toThrow();

        expect(runtime.getFaultedDevices().has(bad)).toBe(true);
      });
    } finally {
      errors.mockRestore();
    }
  });

  it("keeps the rest of the circuit simulating", () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const runtime = new LogicRuntime();

      withThrowingCompute(THROWER, () => {
        runtime.addDevice(THROWER);
      });
      // Added outside the patch, so this one computes normally.
      const good = runtime.addDevice("INVERTER");
      const vcc = runtime.addDevice("VCC");
      runtime.addConnection(
        { deviceId: vcc, pinName: "OUT" },
        { deviceId: good, pinName: "IN" }
      );
      for (let i = 0; i < 5; i++) runtime.loop();

      expect(runtime.getDevice(good)!.context.output.get("OUT")).toBe(false);
    } finally {
      errors.mockRestore();
    }
  });

  it("drives a faulted device's outputs to Invalid rather than leaving them stale", () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      withThrowingCompute(THROWER, () => {
        const runtime = new LogicRuntime();
        const bad = runtime.addDevice(THROWER);
        runtime.loop();
        // undefined is this codebase's Invalid/Conflict, rendered distinctly,
        // so the fault is visible on the canvas instead of looking frozen.
        const output = runtime.getDevice(bad)!.context.output;
        expect(output.has("Y")).toBe(true);
        expect(output.get("Y")).toBeUndefined();
      });
    } finally {
      errors.mockRestore();
    }
  });

  // A bus pin was driven to one bare Invalid like any other. A splitter
  // takes a value that is no bus for a bus with no lines, so a faulted bus
  // maker read downstream as lines let go: floating, where it is broken.
  it("drives a faulted device's bus Invalid on every line, and the fault is seen past a splitter", () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const runtime = new LogicRuntime();
      let maker!: ReturnType<LogicRuntime["addDevice"]>;
      withThrowingCompute("BUS_MAKER", () => {
        maker = runtime.addDevice("BUS_MAKER");
        runtime.loop();
      });
      const splitter = runtime.addDevice("BUS_SPLITTER");
      runtime.addConnection({ deviceId: maker, pinName: "BUS" }, { deviceId: splitter, pinName: "BUS" });
      for (let i = 0; i < 5; i++) runtime.loop();
      const lines = Object.keys(runtime.getDeviceLayout(splitter)!.pins).filter((name) => name !== "BUS");

      const bus = runtime.getDevice(maker)!.context.output.get("BUS");
      expect(bus).toEqual(Object.fromEntries(lines.map((name) => [name, undefined])));
      expect(Object.keys(bus as object)).toEqual(lines);
      const out = runtime.getDevice(splitter)!.context.output;
      expect(lines.map((name) => [out.has(name), out.get(name)])).toEqual(lines.map(() => [true, undefined]));
    } finally {
      errors.mockRestore();
    }
  });

  it("reads one bare Invalid on a bus pin as every line Invalid", () => {
    // What a bus pin is given when the value on its wire is no bus: High-Z
    // is a bus of lines let go, and Invalid is a bus of lines in conflict.
    const definition = DEVICE_INDEX.BUS_MAKER as { compute: unknown };
    const original = definition.compute;
    definition.compute = () => [{ ticks: 0, output: { BUS: undefined } }];
    try {
      const runtime = new LogicRuntime();
      const maker = runtime.addDevice("BUS_MAKER");
      const splitter = runtime.addDevice("BUS_SPLITTER");
      runtime.addConnection({ deviceId: maker, pinName: "BUS" }, { deviceId: splitter, pinName: "BUS" });
      for (let i = 0; i < 5; i++) runtime.loop();
      const lines = Object.keys(runtime.getDeviceLayout(splitter)!.pins).filter((name) => name !== "BUS");

      const out = runtime.getDevice(splitter)!.context.output;
      expect(lines.map((name) => [out.has(name), out.get(name)])).toEqual(lines.map(() => [true, undefined]));
    } finally {
      definition.compute = original;
    }
  });

  it("forgets faults on reset", () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const runtime = new LogicRuntime();
      let bad: ReturnType<LogicRuntime["addDevice"]>;
      withThrowingCompute(THROWER, () => {
        bad = runtime.addDevice(THROWER);
        runtime.loop();
      });
      expect(runtime.getFaultedDevices().size).toBe(1);

      runtime.reset();
      expect(runtime.getFaultedDevices().size).toBe(0);
    } finally {
      errors.mockRestore();
    }
  });

  it("drives downstream inputs Invalid when a device faults", () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const runtime = new LogicRuntime();
      const vcc = runtime.addDevice("VCC");
      const and = runtime.addDevice(THROWER);
      const inverter = runtime.addDevice("INVERTER");
      runtime.addConnection({ deviceId: vcc, pinName: "OUT" }, { deviceId: and, pinName: "IN0" });
      runtime.addConnection({ deviceId: vcc, pinName: "OUT" }, { deviceId: and, pinName: "IN1" });
      runtime.addConnection({ deviceId: and, pinName: "Y" }, { deviceId: inverter, pinName: "IN" });
      for (let i = 0; i < 5; i++) runtime.loop();
      const downstream = runtime.getDevice(inverter)!.context;
      expect(downstream.input.get("IN")).toBe(true);
      expect(downstream.output.get("OUT")).toBe(false);

      withThrowingCompute(THROWER, () => {
        runtime.triggerInput(and, "IN0", false);
        for (let i = 0; i < 5; i++) runtime.loop();
      });

      expect(runtime.getFaultedDevices().has(and)).toBe(true);
      expect(downstream.input.has("IN")).toBe(true);
      expect(downstream.input.get("IN")).toBeUndefined();
      expect(downstream.output.get("OUT")).toBeUndefined();
    } finally {
      errors.mockRestore();
    }
  });

  it("exposes the fault as a DEVICE_COMPUTE_ERROR diagnostic and bumps the version once", () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const runtime = new LogicRuntime();
      const before = runtime.getDiagnosticsVersion();
      expect(runtime.getRuntimeDiagnostics()).toEqual({ valid: true, errors: [], warnings: [] });

      let bad: ReturnType<LogicRuntime["addDevice"]>;
      withThrowingCompute(THROWER, () => {
        bad = runtime.addDevice(THROWER);
        for (let i = 0; i < 5; i++) runtime.loop();
      });

      expect(runtime.getDiagnosticsVersion()).toBe(before + 1);
      const diagnostics = runtime.getRuntimeDiagnostics();
      expect(diagnostics.valid).toBe(false);
      expect(diagnostics.errors).toEqual([
        expect.objectContaining({ type: "error", code: "DEVICE_COMPUTE_ERROR", deviceId: bad! }),
      ]);
      // In the panel's terms: the exception ("boom") is in the console, where it is logged with the device.
      expect(diagnostics.errors[0].message).toBe("AND stopped working; its outputs read X until you reset.");
      // Cached until the version moves
      expect(runtime.getRuntimeDiagnostics()).toBe(diagnostics);

      runtime.removeDevice(bad!);
      expect(runtime.getDiagnosticsVersion()).toBe(before + 2);
      expect(runtime.getRuntimeDiagnostics().errors).toEqual([]);
    } finally {
      errors.mockRestore();
    }
  });

  it("carries faults recorded while building a loaded circuit", () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const source = new LogicRuntime();
      const and = source.addDevice(THROWER);
      const snapshot = source.serialize();

      const live = new LogicRuntime();
      withThrowingCompute(THROWER, () => {
        live.loadSerialized(snapshot);
      });

      expect(live.getFaultedDevices().has(and)).toBe(true);
      expect(live.getRuntimeDiagnostics().errors.map((e) => e.deviceId)).toEqual([and]);
    } finally {
      errors.mockRestore();
    }
  });
});
