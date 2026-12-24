/**
 * What crosses a sub-sheet's boundary.
 *
 * A SCHEMATIC device stands for a whole circuit, and three things about that
 * circuit did not reach the sheet it stands on:
 *
 * - An input the parent could not decide (Invalid: two drivers that disagree)
 *   went in as a clean LOW, so the sheet computed a confident answer from a
 *   fault. High-Z still reads LOW at the boundary, as a floating input does.
 * - Two ports with one label were one pin: the layout keys pins by label, so
 *   the second replaced the first without a word.
 * - A device that faulted inside the sheet, or a sheet that never settled,
 *   was reported to nobody: the parent's warnings looked at its own devices.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import { parseSchematicConfig } from "@/tools/logic/lib/devices/sheet/schematic-device";
import type { DeviceId, SignalValue } from "@/tools/logic/lib/types";

function settle(runtime: LogicRuntime, ticks = 8): void {
  for (let i = 0; i < ticks; i++) runtime.loop();
}

/** A sheet of ports and nothing else: each input label wired to the output label beside it. */
function portSheet(ports: Array<{ in?: string; out?: string }>): string {
  const sub = new LogicRuntime();
  for (const port of ports) {
    const input = port.in === undefined ? undefined : sub.addDevice("SHEET_INPUT", { label: port.in });
    const output = port.out === undefined ? undefined : sub.addDevice("SHEET_OUTPUT", { label: port.out });
    if (input && output) sub.addConnection({ deviceId: input, pinName: "OUT" }, { deviceId: output, pinName: "IN" });
  }
  return JSON.stringify(sub.serialize());
}

/** A sheet with input A through `type` to output Y. */
function gateSheet(type: string): string {
  const sub = new LogicRuntime();
  const a = sub.addDevice("SHEET_INPUT", { label: "A" });
  const gate = sub.addDevice(type);
  const y = sub.addDevice("SHEET_OUTPUT", { label: "Y" });
  sub.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: gate, pinName: "IN0" });
  sub.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: gate, pinName: "IN1" });
  sub.addConnection({ deviceId: gate, pinName: "Y" }, { deviceId: y, pinName: "IN" });
  return JSON.stringify(sub.serialize());
}

/** A SCHEMATIC device on a parent sheet, its Y read by a buffer. */
function onParent(schematicJson: string, name = "SUB") {
  const runtime = new LogicRuntime();
  const sheet = runtime.addDevice("SCHEMATIC", { schematicJson, name });
  const load = runtime.addDevice("BUFFER");
  runtime.addConnection({ deviceId: sheet, pinName: "Y" }, { deviceId: load, pinName: "IN" });
  settle(runtime);
  return {
    runtime,
    sheet,
    drive(value: SignalValue) {
      runtime.triggerInput(sheet, "A", value);
      settle(runtime);
      return runtime.getDevice(sheet)!.context.output.get("Y");
    },
  };
}

describe("a value crossing into a sub-sheet", () => {
  it("stays Invalid when the parent could not decide it", () => {
    const { drive } = onParent(portSheet([{ in: "A", out: "Y" }]));
    expect(drive(true)).toBe(true);

    // It was a clean LOW: the sheet answered with confidence from a fault.
    expect(drive(undefined)).toBeUndefined();
  });

  it("reads LOW when nothing drives it, as a floating input does", () => {
    const { drive } = onParent(portSheet([{ in: "A", out: "Y" }]));
    expect(drive(true)).toBe(true);

    expect(drive(null)).toBe(false);
  });

  it("is LOW on a pin nothing was ever wired to", () => {
    const { runtime, sheet } = onParent(portSheet([{ in: "A", out: "Y" }]));

    expect(runtime.getDevice(sheet)!.context.output.get("Y")).toBe(false);
  });
});

describe("a Sheet Input", () => {
  const out = (value: SignalValue) => {
    const runtime = new LogicRuntime();
    const input = runtime.addDevice("SHEET_INPUT", { label: "A" });
    settle(runtime);
    runtime.setSheetInputValue(input, true);
    settle(runtime);
    runtime.setSheetInputValue(input, value);
    settle(runtime);
    return runtime.getDevice(input)!.context.output.get("OUT");
  };

  it("puts out the Invalid it is given, and LOW for High-Z", () => {
    expect(out(undefined)).toBeUndefined();
    expect(out(null)).toBe(false);
    expect(out(false)).toBe(false);
    expect(out(true)).toBe(true);
  });
});

describe("two ports with one label", () => {
  it("are a sheet that cannot be read, and the label is named", () => {
    const twoInputs = parseSchematicConfig(portSheet([{ in: "A", out: "Y" }, { in: "A", out: "Z" }]));
    expect(twoInputs.parseError).toContain('"A"');
    expect(twoInputs.sheetInputs).toEqual([]);

    const twoOutputs = parseSchematicConfig(portSheet([{ in: "A", out: "Y" }, { in: "B", out: "Y" }]));
    expect(twoOutputs.parseError).toContain('"Y"');
  });

  it("are refused across the two sides as well: an input and an output share the device's pins", () => {
    expect(parseSchematicConfig(portSheet([{ in: "A", out: "A" }])).parseError).toContain('"A"');
  });

  it("leave the device without pins and with the reason in its state", () => {
    const runtime = new LogicRuntime();
    const sheet = runtime.addDevice("SCHEMATIC", { schematicJson: portSheet([{ in: "A", out: "Y" }, { in: "A", out: "Z" }]), name: "SUB" });
    settle(runtime);

    expect(Object.keys(runtime.getDeviceLayout(sheet)?.pins ?? {})).toEqual([]);
    expect(runtime.getDevice(sheet)!.context.state.get("parseError")).toContain('"A"');
  });

  it("are still a sheet when the labels differ", () => {
    const parsed = parseSchematicConfig(portSheet([{ in: "A", out: "Y" }, { in: "B", out: "Z" }]));
    expect(parsed.parseError).toBeNull();
    expect(parsed.sheetInputs.map((port) => port.label)).toEqual(["A", "B"]);
  });
});

describe("trouble inside a sub-sheet", () => {
  /** Replace a device definition's compute while `run` builds and runs a circuit. */
  function withThrowingCompute<T>(type: string, run: () => T): T {
    const definition = DEVICE_INDEX[type] as { compute: unknown };
    const original = definition.compute;
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    definition.compute = () => {
      throw new Error("boom");
    };
    try {
      return run();
    } finally {
      definition.compute = original;
      errors.mockRestore();
    }
  }
  const warningsOn = (runtime: LogicRuntime, device: DeviceId) =>
    runtime.getRuntimeDiagnostics().warnings.filter((warning) => warning.deviceId === device);

  it("is a warning on the device that stands for the sheet", () => {
    const { runtime, sheet } = withThrowingCompute("AND", () => onParent(gateSheet("AND"), "ADDER"));

    const [warning, ...rest] = warningsOn(runtime, sheet);
    expect(rest).toEqual([]);
    expect(warning).toMatchObject({ type: "warning", code: "SUB_SCHEMATIC_FAULT" });
    // Which sheet, which device inside it, and what went wrong.
    expect(warning!.message).toContain("ADDER");
    expect(warning!.message).toContain("AND");
    // In the panel's terms; what the device threw ("boom") is in the console, not in the Warnings panel.
    expect(warning!.message).toContain("stopped working");
    expect(warning!.message).not.toContain("boom");
    // The parent's own devices did not fault.
    expect(runtime.getFaultedDevices().size).toBe(0);
  });

  it("moves the diagnostics version, so a panel keyed on it looks again", () => {
    const quiet = onParent(gateSheet("AND"));
    const before = quiet.runtime.getDiagnosticsVersion();
    settle(quiet.runtime);
    expect(quiet.runtime.getDiagnosticsVersion()).toBe(before);
    expect(warningsOn(quiet.runtime, quiet.sheet)).toEqual([]);

    const { runtime, sheet } = withThrowingCompute("AND", () => {
      const built = onParent(gateSheet("OR"));
      const version = built.runtime.getDiagnosticsVersion();
      // The sheet is swapped for one whose gate throws.
      built.runtime.setConfig(built.sheet, "schematicJson", gateSheet("AND"));
      settle(built.runtime);
      expect(built.runtime.getDiagnosticsVersion()).toBeGreaterThan(version);
      return built;
    });
    expect(warningsOn(runtime, sheet)).toHaveLength(1);
  });

  it("goes when the sheet is reset", () => {
    const { runtime, sheet } = withThrowingCompute("AND", () => onParent(gateSheet("AND")));
    expect(warningsOn(runtime, sheet)).toHaveLength(1);

    // AND computes again from here on.
    runtime.reset();
    settle(runtime);

    expect(warningsOn(runtime, sheet)).toEqual([]);
  });

  it("is passed up through a sheet inside a sheet", () => {
    const { runtime, sheet } = withThrowingCompute("AND", () => {
      const mid = new LogicRuntime();
      const a = mid.addDevice("SHEET_INPUT", { label: "A" });
      const inner = mid.addDevice("SCHEMATIC", { schematicJson: gateSheet("AND"), name: "INNER" });
      const y = mid.addDevice("SHEET_OUTPUT", { label: "Y" });
      mid.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: inner, pinName: "A" });
      mid.addConnection({ deviceId: inner, pinName: "Y" }, { deviceId: y, pinName: "IN" });
      return onParent(JSON.stringify(mid.serialize()), "OUTER");
    });

    const [warning] = warningsOn(runtime, sheet);
    expect(warning?.message).toContain("OUTER");
    expect(warning?.message).toContain("INNER");
    expect(warning?.message).toContain("stopped working");
  });
});
