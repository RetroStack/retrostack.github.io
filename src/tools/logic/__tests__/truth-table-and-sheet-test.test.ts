/**
 * The truth table and the sheet test, run straight against a runtime, as the
 * panels and the agent tools both run them.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { runSheetScript } from "@/tools/logic/lib/sheet-test";
import { detectOscillation, evaluateTruthTable, rowInputValues, truthTableProblem } from "@/tools/logic/lib/truth-table";
import type { DeviceId, Sniffer, SnifferId } from "@/tools/logic/lib/types";

const pin = (deviceId: DeviceId, pinName: string) => ({ deviceId, pinName });

/** Two Truth Table Inputs into an AND gate, its output sniffed. */
function andCircuit() {
  const runtime = new LogicRuntime();
  const b = runtime.addDevice("TRUTH_TABLE_INPUT", { label: "B" });
  const a = runtime.addDevice("TRUTH_TABLE_INPUT", { label: "A" });
  const and = runtime.addDevice("AND");
  runtime.addConnection(pin(a, "OUT"), pin(and, "IN0"));
  runtime.addConnection(pin(b, "OUT"), pin(and, "IN1"));
  const sniffers = new Map<SnifferId, Sniffer>([["S0" as SnifferId, { id: "S0" as SnifferId, target: pin(and, "Y"), name: "Y", color: "#22c55e" }]]);
  const setConfig = (deviceId: DeviceId, key: string, value: boolean) => runtime.setConfig(deviceId, key, value);
  return { runtime, sniffers, setConfig };
}

describe("truth table", () => {
  it("tabulates every combination, inputs in label order, the first most significant", () => {
    const { runtime, sniffers, setConfig } = andCircuit();
    const outcome = evaluateTruthTable(runtime, sniffers, setConfig);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.results.inputs).toEqual(["A", "B"]);
    expect(outcome.results.rows.map((row) => [row.inputs, row.outputs.Y, row.status])).toEqual([
      [{ A: false, B: false }, false, "stable"],
      [{ A: false, B: true }, false, "stable"],
      [{ A: true, B: false }, false, "stable"],
      [{ A: true, B: true }, true, "stable"],
    ]);
  });

  it("shows a conflict between two drivers as Invalid, not as High-Z", () => {
    // Both inputs drive the LED's one pin. Where they disagree the pin is
    // Invalid; it was read with `?? null` and tabulated as High-Z, so the
    // panel's X could never be shown.
    const runtime = new LogicRuntime();
    const b = runtime.addDevice("TRUTH_TABLE_INPUT", { label: "B" });
    const a = runtime.addDevice("TRUTH_TABLE_INPUT", { label: "A" });
    const led = runtime.addDevice("LED");
    runtime.addConnection(pin(a, "OUT"), pin(led, "IN"));
    runtime.addConnection(pin(b, "OUT"), pin(led, "IN"));
    const sniffers = new Map<SnifferId, Sniffer>([["S0" as SnifferId, { id: "S0" as SnifferId, target: pin(led, "IN"), name: "L", color: "#22c55e" }]]);

    const outcome = evaluateTruthTable(runtime, sniffers, (deviceId, key, value) => runtime.setConfig(deviceId, key, value));

    expect(outcome.ok && outcome.results.rows.map((row) => row.outputs.L)).toEqual([false, undefined, undefined, true]);
  });

  it("reads a Reference Point, whose pin is an input and an output at once", () => {
    // Such a pin matched neither branch of the read and was tabulated as High-Z in every row.
    const runtime = new LogicRuntime();
    const a = runtime.addDevice("TRUTH_TABLE_INPUT", { label: "A" });
    const point = runtime.addDevice("REFERENCE_POINT");
    runtime.addConnection(pin(a, "OUT"), pin(point, "P"));
    const sniffers = new Map<SnifferId, Sniffer>([["S0" as SnifferId, { id: "S0" as SnifferId, target: pin(point, "P"), name: "P", color: "#22c55e" }]]);

    const outcome = evaluateTruthTable(runtime, sniffers, (deviceId, key, value) => runtime.setConfig(deviceId, key, value));

    expect(outcome.ok && outcome.results.rows.map((row) => row.outputs.P)).toEqual([false, true]);
  });

  it("leaves each input at the value it had: the values are part of the sheet, and a run only borrows them", () => {
    // The run set them row by row and left them at the last row's, all high.
    const { runtime, sniffers, setConfig } = andCircuit();
    const [b, a] = runtime.getAllDevices();
    runtime.setConfig(a!, "value", true);
    runtime.setConfig(b!, "value", false);

    expect(evaluateTruthTable(runtime, sniffers, setConfig).ok).toBe(true);

    expect([runtime.getConfig(a!, "value"), runtime.getConfig(b!, "value")]).toEqual([true, false]);
  });

  it("leaves the circuit showing those values, and not the last row", () => {
    const { runtime, sniffers, setConfig } = andCircuit();
    const [b, a, and] = runtime.getAllDevices();
    runtime.setConfig(a!, "value", true);
    runtime.setConfig(b!, "value", false);

    evaluateTruthTable(runtime, sniffers, setConfig);
    for (let i = 0; i < 5; i++) runtime.loop();

    expect(runtime.getDevice(and!)!.context.output.get("Y")).toBe(false);
  });

  it("says why a circuit cannot be tabulated", () => {
    expect(truthTableProblem(0, 1)).toMatch(/No Truth Table Input/);
    expect(truthTableProblem(2, 0)).toMatch(/No sniffers/);
    expect(truthTableProblem(9, 1)).toMatch(/Maximum 8/);
    expect(truthTableProblem(2, 1)).toBeNull();
    const { runtime, setConfig } = andCircuit();
    expect(evaluateTruthTable(runtime, new Map(), setConfig)).toEqual({ ok: false, message: expect.stringMatching(/No sniffers/) });
  });

  it("tells a held value from an oscillation", () => {
    expect(detectOscillation([true, true, true, true, true, true])).toBe(false);
    expect(detectOscillation([true, false, true, false])).toBe(true);
    expect(detectOscillation([true, true, false, true, true, false])).toBe(true);
  });

  it("numbers rows with the first input as the high bit", () => {
    expect(rowInputValues([{ label: "A" }, { label: "B" }, { label: "C" }], 0b101)).toEqual({ A: true, B: false, C: true });
  });
});

describe("sheet test", () => {
  it("runs a script to its last row and logs each output change by tick", () => {
    const runtime = new LogicRuntime();
    const input = runtime.addDevice("SHEET_INPUT", { label: "IN" });
    const output = runtime.addDevice("SHEET_OUTPUT", { label: "OUT" });
    runtime.addConnection(pin(input, "OUT"), pin(output, "IN"));

    const log = runSheetScript(runtime, [
      { tick: 1, inputs: { IN: true } },
      { tick: 3, inputs: { IN: false } },
    ]);

    // The output's first value, from nothing, is a change too, as the panel logs it.
    expect(log.map(({ tick, outputLabel, newValue }) => [tick, outputLabel, newValue])).toEqual([
      [0, "OUT", false],
      [1, "OUT", true],
      [3, "OUT", false],
    ]);
  });
});
