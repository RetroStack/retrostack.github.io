/**
 * The truth table and the sheet test, run straight against a runtime, as the
 * panels and the agent tools both run them.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { runSheetScript } from "@/tools/logic/lib/sheet-test";
import {
  MAX_TRUTH_TABLE_INPUTS,
  TRUTH_TABLE_BUSY,
  detectOscillation,
  evaluateTruthTable,
  isTruthTableRunning,
  rowInputValues,
  rowStatusText,
  truthTableProblem,
} from "@/tools/logic/lib/truth-table";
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
  it("tabulates every combination, inputs in label order, the first most significant", async () => {
    const { runtime, sniffers, setConfig } = andCircuit();
    const outcome = await evaluateTruthTable(runtime, sniffers, setConfig);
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

  it("shows a conflict between two drivers as Invalid, not as High-Z", async () => {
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

    const outcome = await evaluateTruthTable(runtime, sniffers, (deviceId, key, value) => runtime.setConfig(deviceId, key, value));

    expect(outcome.ok && outcome.results.rows.map((row) => row.outputs.L)).toEqual([false, undefined, undefined, true]);
  });

  it("reads a Reference Point, whose pin is an input and an output at once", async () => {
    // Such a pin matched neither branch of the read and was tabulated as High-Z in every row.
    const runtime = new LogicRuntime();
    const a = runtime.addDevice("TRUTH_TABLE_INPUT", { label: "A" });
    const point = runtime.addDevice("REFERENCE_POINT");
    runtime.addConnection(pin(a, "OUT"), pin(point, "P"));
    const sniffers = new Map<SnifferId, Sniffer>([["S0" as SnifferId, { id: "S0" as SnifferId, target: pin(point, "P"), name: "P", color: "#22c55e" }]]);

    const outcome = await evaluateTruthTable(runtime, sniffers, (deviceId, key, value) => runtime.setConfig(deviceId, key, value));

    expect(outcome.ok && outcome.results.rows.map((row) => row.outputs.P)).toEqual([false, true]);
  });

  it("leaves each input at the value it had: the values are part of the sheet, and a run only borrows them", async () => {
    // The run set them row by row and left them at the last row's, all high.
    const { runtime, sniffers, setConfig } = andCircuit();
    const [b, a] = runtime.getAllDevices();
    runtime.setConfig(a!, "value", true);
    runtime.setConfig(b!, "value", false);

    expect((await evaluateTruthTable(runtime, sniffers, setConfig)).ok).toBe(true);

    expect([runtime.getConfig(a!, "value"), runtime.getConfig(b!, "value")]).toEqual([true, false]);
  });

  it("leaves the circuit showing those values, and not the last row", async () => {
    const { runtime, sniffers, setConfig } = andCircuit();
    const [b, a, and] = runtime.getAllDevices();
    runtime.setConfig(a!, "value", true);
    runtime.setConfig(b!, "value", false);

    await evaluateTruthTable(runtime, sniffers, setConfig);
    for (let i = 0; i < 5; i++) runtime.loop();

    expect(runtime.getDevice(and!)!.context.output.get("Y")).toBe(false);
  });

  it("says why a circuit cannot be tabulated", async () => {
    expect(truthTableProblem([], 1)).toMatch(/No Truth Table Input/);
    expect(truthTableProblem(["A", "B"], 0)).toMatch(/No sniffers/);
    expect(truthTableProblem(["A", "B", "C", "D", "E", "F", "G", "H", "A"], 1)).toMatch(/Maximum 8/);
    expect(truthTableProblem(["A", "B"], 1)).toBeNull();
    const { runtime, setConfig } = andCircuit();
    expect(await evaluateTruthTable(runtime, new Map(), setConfig)).toEqual({ ok: false, message: expect.stringMatching(/No sniffers/) });
  });

  it("tells a held value from an oscillation", () => {
    expect(detectOscillation([true, true, true, true, true, true])).toBe(false);
    expect(detectOscillation([true, false, true, false])).toBe(true);
    expect(detectOscillation([true, true, false, true, true, false])).toBe(true);
  });

  // A whole table was run in one go: 256 rows of up to 1,000 ticks each, and
  // the page held for as long as that took when an agent asked for it. The
  // panel has always run a row to a task.
  it("pauses between rows where it is asked to, and tabulates the same", async () => {
    const { runtime, sniffers, setConfig } = andCircuit();
    const plain = await evaluateTruthTable(runtime, sniffers, setConfig);
    let pauses = 0;

    const paused = await evaluateTruthTable(runtime, sniffers, setConfig, {
      betweenRows: async () => {
        pauses += 1;
        await new Promise((resolve) => setTimeout(resolve, 0));
      },
    });

    expect(pauses).toBe(3);
    expect(paused).toEqual(plain);
  });

  it("does each piece of its work through the caller's step: taking the inputs, each row, and putting them back", async () => {
    const { runtime, sniffers, setConfig } = andCircuit();
    let steps = 0;

    await evaluateTruthTable(runtime, sniffers, setConfig, {
      step: (work) => {
        steps += 1;
        return work();
      },
    });

    expect(steps).toBe(6);
  });

  it("puts the inputs back when it is ended between two rows", async () => {
    const { runtime, sniffers, setConfig } = andCircuit();
    const [b, a] = runtime.getAllDevices();
    runtime.setConfig(a!, "value", true);
    runtime.setConfig(b!, "value", false);
    let pauses = 0;

    const run = evaluateTruthTable(runtime, sniffers, setConfig, {
      betweenRows: () => {
        pauses += 1;
        if (pauses === 2) throw new Error("the mode was changed");
      },
    });

    await expect(run).rejects.toThrow("the mode was changed");
    expect([runtime.getConfig(a!, "value"), runtime.getConfig(b!, "value")]).toEqual([true, false]);
    expect(isTruthTableRunning(runtime)).toBe(false);
  });

  it("lets no second run start while one has the inputs, which would put back the first one's row", async () => {
    const { runtime, sniffers, setConfig } = andCircuit();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const first = evaluateTruthTable(runtime, sniffers, setConfig, { betweenRows: () => held });
    await Promise.resolve();
    expect(isTruthTableRunning(runtime)).toBe(true);

    expect(await evaluateTruthTable(runtime, sniffers, setConfig)).toEqual({ ok: false, message: TRUTH_TABLE_BUSY });

    release();
    expect((await first).ok).toBe(true);
    expect(isTruthTableRunning(runtime)).toBe(false);
    expect((await evaluateTruthTable(runtime, sniffers, setConfig)).ok).toBe(true);
  });

  // A row is taken for settled after 50 ticks with nothing queued, and those
  // 50 were counted into its settle time: a gate that settles at once read
  // "Settled in 50 ticks".
  it("counts the ticks a row took to settle, and not the idle ones it waited to be sure", async () => {
    const { runtime, sniffers, setConfig } = andCircuit();

    const outcome = await evaluateTruthTable(runtime, sniffers, setConfig);

    expect(outcome.ok && outcome.results.rows.map((row) => row.status)).toEqual(["stable", "stable", "stable", "stable"]);
    expect(outcome.ok && Math.max(...outcome.results.rows.map((row) => row.settleTime))).toBeLessThanOrEqual(1);
  });

  // A bus's value is a new record at every change, and the samples were
  // compared as objects: no two were ever the same, so a bus that toggled
  // was never seen to, and its row ran to the timeout.
  it("sees a bus that toggles from tick to tick as oscillating", async () => {
    const runtime = new LogicRuntime();
    runtime.addDevice("TRUTH_TABLE_INPUT", { label: "A" });
    const clock = runtime.addDevice("FREE_CLOCK", { period: 2, dutyCycle: 0.5 });
    const maker = runtime.addDevice("BUS_MAKER");
    runtime.addConnection(pin(clock, "OUT"), pin(maker, Object.keys(runtime.getDeviceLayout(maker)!.pins)[0]!));
    const sniffers = new Map<SnifferId, Sniffer>([["S0" as SnifferId, { id: "S0" as SnifferId, target: pin(maker, "BUS"), name: "BUS", color: "#22c55e" }]]);

    const outcome = await evaluateTruthTable(runtime, sniffers, (deviceId, key, value) => runtime.setConfig(deviceId, key, value));

    expect(outcome.ok && outcome.results.rows.map((row) => row.status)).toEqual(["oscillating", "oscillating"]);
  });

  it("tells a held bus from one that oscillates, by what is on its lines", () => {
    const low = () => ({ D0: false, D1: true });
    const high = () => ({ D0: true, D1: true });

    expect(detectOscillation([low(), low(), low(), low(), low(), low()])).toBe(false);
    expect(detectOscillation([low(), high(), low(), high()])).toBe(true);
    expect(detectOscillation([low(), low(), high(), low(), low(), high()])).toBe(true);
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

/*
 * What a row's status means, for its tooltip. The panel said "Settled in N
 * ticks" of every row, including the ones marked OSC and T/O because they
 * had not settled.
 */
describe("rowStatusText", () => {
  it("says a stable row settled, and after how many ticks", () => {
    expect(rowStatusText({ status: "stable", settleTime: 3 })).toBe("Settled after 3 ticks");
    expect(rowStatusText({ status: "stable", settleTime: 1 })).toBe("Settled after 1 tick");
    expect(rowStatusText({ status: "stable", settleTime: 0 })).toBe("Settled after 0 ticks");
  });

  it("says an oscillating row was still oscillating", () => {
    expect(rowStatusText({ status: "oscillating", settleTime: 40 })).toBe("Still oscillating after 40 ticks");
  });

  it("says a row that ran out of ticks did not settle", () => {
    expect(rowStatusText({ status: "timeout", settleTime: 1000 })).toBe("Did not settle within 1000 ticks");
  });
});

describe("the limit on inputs", () => {
  it("is said with the number the code enforces", () => {
    const letters = [..."ABCDEFGH"];
    expect(letters).toHaveLength(MAX_TRUTH_TABLE_INPUTS);
    expect(truthTableProblem([...letters, "A"], 1)).toBe(`Too many inputs. Maximum ${MAX_TRUTH_TABLE_INPUTS} Truth Table Inputs supported.`);
    expect(truthTableProblem(letters, 1)).toBeNull();
  });
});
