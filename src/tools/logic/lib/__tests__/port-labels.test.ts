/**
 * The labels of a sheet's ports: a Truth Table Input's letter, and a Sheet
 * Input's or Sheet Output's name.
 *
 * A label names a column of the truth table or the sheet test, and a pin of
 * the device a sheet becomes. Every new Truth Table Input was labelled A
 * ("Will be auto-assigned", its definition said, and nothing assigned one),
 * every Sheet Input IN and every Sheet Output OUT. Two inputs labelled A were
 * one column: both took the same value in every row, so A unlike B was never
 * tried, and the table repeated its rows under two headings of A.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { labelOfItsOwn, ownLabel } from "@/tools/logic/lib/port-labels";
import { runSheetScript } from "@/tools/logic/lib/sheet-test";
import { evaluateTruthTable, truthTableProblem } from "@/tools/logic/lib/truth-table";
import type { DeviceId, Sniffer, SnifferId } from "@/tools/logic/lib/types";

const pin = (deviceId: DeviceId, pinName: string) => ({ deviceId, pinName });
const taken = (...labels: string[]) => new Set(labels);

describe("ownLabel", () => {
  it("leaves a label that is free", () => {
    expect(ownLabel("TRUTH_TABLE_INPUT", "C", taken("A", "B"))).toBe("C");
    expect(ownLabel("SHEET_INPUT", "IN", taken("CLK"))).toBe("IN");
  });

  it("gives a Truth Table Input the first letter no other has", () => {
    expect(ownLabel("TRUTH_TABLE_INPUT", "A", taken("A"))).toBe("B");
    expect(ownLabel("TRUTH_TABLE_INPUT", "A", taken("A", "B", "D"))).toBe("C");
    expect(ownLabel("TRUTH_TABLE_INPUT", "D", taken("A", "D"))).toBe("B");
  });

  it("leaves a ninth input with the letter it has: there are eight, and a table takes no more inputs", () => {
    expect(ownLabel("TRUTH_TABLE_INPUT", "A", taken("A", "B", "C", "D", "E", "F", "G", "H"))).toBe("A");
  });

  it("numbers a sheet port's label: the second IN is IN2, the third IN3", () => {
    expect(ownLabel("SHEET_INPUT", "IN", taken("IN"))).toBe("IN2");
    expect(ownLabel("SHEET_INPUT", "IN", taken("IN", "IN2"))).toBe("IN3");
    expect(ownLabel("SHEET_OUTPUT", "OUT", taken("OUT", "OUT2", "OUT3"))).toBe("OUT4");
    expect(ownLabel("SHEET_INPUT", "CLK", taken("CLK"))).toBe("CLK2");
  });

  it("counts on from a number the label ends in: beside D7 comes D8", () => {
    expect(ownLabel("SHEET_INPUT", "D7", taken("D7"))).toBe("D8");
    expect(ownLabel("SHEET_OUTPUT", "Q1", taken("Q1", "Q2"))).toBe("Q3");
  });

  it("leaves any other device's label alone", () => {
    expect(ownLabel("LED", "X", taken("X"))).toBe("X");
  });

  // A label is a file's to give. Counting on from a number too large to count
  // with tried the same label for ever: the page hung on a duplicate or a paste.
  describe("with a number too large to count on from", () => {
    const EDGE = "A9007199254740991";

    it("is the number it is: one more is no other number", () => {
      expect(9007199254740992 + 1).toBe(9007199254740992);
    });

    it("ends, with a label that is free, where the next label is taken too", () => {
      const others = taken(EDGE, "A9007199254740992");

      const own = ownLabel("SHEET_INPUT", EDGE, others);

      expect(others.has(own)).toBe(false);
      expect(own).toBe(`${EDGE}2`);
    });

    it("numbers such a label whole, as it numbers one with no number", () => {
      expect(ownLabel("SHEET_OUTPUT", "Q99999999999999999999999", taken("Q99999999999999999999999"))).toBe("Q999999999999999999999992");
      expect(ownLabel("SHEET_INPUT", "1e400", taken("1e400"))).toBe("1e401");
    });

    it("still counts on from the largest number it can count from", () => {
      expect(ownLabel("SHEET_INPUT", "A9007199254740000", taken("A9007199254740000"))).toBe("A9007199254740001");
    });
  });

  it("finds a free label among as many as are taken, and in good time for a long label", () => {
    const many = new Set(Array.from({ length: 5000 }, (_, i) => (i === 0 ? "IN" : `IN${i + 1}`)));
    expect(ownLabel("SHEET_INPUT", "IN", many)).toBe("IN5001");

    // A long run of digits and then a letter: nothing to count on from, and nothing to read twice.
    const long = `${"1".repeat(200_000)}x`;
    const before = Date.now();
    expect(ownLabel("SHEET_INPUT", long, taken(long))).toBe(`${long}2`);
    expect(Date.now() - before).toBeLessThan(1000);
  });

  it("counts on from a label that is a number and nothing else", () => {
    expect(ownLabel("SHEET_INPUT", "7", taken("7"))).toBe("8");
    expect(ownLabel("SHEET_INPUT", "", taken(""))).toBe("2");
  });
});

describe("labelOfItsOwn", () => {
  it("is the next letter for a Truth Table Input added beside another, and nothing for the first", () => {
    const runtime = new LogicRuntime();
    const first = runtime.addDevice("TRUTH_TABLE_INPUT");
    expect(labelOfItsOwn(runtime, first)).toBeNull();

    const second = runtime.addDevice("TRUTH_TABLE_INPUT");
    expect(labelOfItsOwn(runtime, second)).toBe("B");
    runtime.setConfig(second, "label", "B");

    const third = runtime.addDevice("TRUTH_TABLE_INPUT");
    expect(labelOfItsOwn(runtime, third)).toBe("C");
  });

  it("holds a sheet's inputs and outputs to one set of labels: they are the pins of one device", () => {
    const runtime = new LogicRuntime();
    runtime.addDevice("SHEET_INPUT", { label: "X" });
    const output = runtime.addDevice("SHEET_OUTPUT", { label: "X" });

    expect(labelOfItsOwn(runtime, output)).toBe("X2");
  });

  it("does not hold a Truth Table Input's letter against a sheet port's label", () => {
    const runtime = new LogicRuntime();
    runtime.addDevice("SHEET_INPUT", { label: "A" });
    const input = runtime.addDevice("TRUTH_TABLE_INPUT");

    expect(labelOfItsOwn(runtime, input)).toBeNull();
  });

  it("is nothing for a device that is no port, and for one that is gone", () => {
    const runtime = new LogicRuntime();
    const gate = runtime.addDevice("AND");

    expect(labelOfItsOwn(runtime, gate)).toBeNull();
    expect(labelOfItsOwn(runtime, "nothing" as DeviceId)).toBeNull();
  });
});

describe("a truth table of inputs that share a letter", () => {
  function circuit(labels: string[]) {
    const runtime = new LogicRuntime();
    const inputs = labels.map((label) => runtime.addDevice("TRUTH_TABLE_INPUT", { label }));
    const and = runtime.addDevice("AND");
    runtime.addConnection(pin(inputs[0], "OUT"), pin(and, "IN0"));
    runtime.addConnection(pin(inputs[1], "OUT"), pin(and, "IN1"));
    const sniffers = new Map<SnifferId, Sniffer>([["S0" as SnifferId, { id: "S0" as SnifferId, target: pin(and, "Y"), name: "Y", color: "#22c55e" }]]);
    const setConfig = jest.fn((deviceId: DeviceId, key: string, value: boolean) => runtime.setConfig(deviceId, key, value));
    return { runtime, sniffers, setConfig };
  }

  it("is refused, with the letter and what to do", () => {
    expect(truthTableProblem(["A", "A"], 1)).toBe("Two Truth Table Inputs are labelled A. Give each its own letter.");
    expect(truthTableProblem(["A", "B", "C", "B"], 1)).toBe("Two Truth Table Inputs are labelled B. Give each its own letter.");
    expect(truthTableProblem(["A", "B", "C"], 1)).toBeNull();
  });

  it("is not run: it gave the rows 00, 11, 00, 11, and never the two inputs unlike", async () => {
    const { runtime, sniffers, setConfig } = circuit(["A", "A"]);

    const outcome = await evaluateTruthTable(runtime, sniffers, setConfig);

    expect(outcome).toEqual({ ok: false, message: "Two Truth Table Inputs are labelled A. Give each its own letter." });
    // And nothing was set on the way to finding out.
    expect(setConfig).not.toHaveBeenCalled();
  });

  it("is run as before where each has its own", async () => {
    const { runtime, sniffers, setConfig } = circuit(["A", "B"]);

    const outcome = await evaluateTruthTable(runtime, sniffers, setConfig);

    expect(outcome.ok && outcome.results.rows.map((row) => row.outputs.Y)).toEqual([false, false, false, true]);
  });
});

describe("a sheet whose ports share a label", () => {
  const warned = (runtime: LogicRuntime) => runtime.validate().warnings.filter((warning) => warning.code === "DUPLICATE_PORT_LABEL");

  it("is warned of, at each port that shares one", () => {
    const runtime = new LogicRuntime();
    const first = runtime.addDevice("SHEET_INPUT", { label: "IN" });
    const second = runtime.addDevice("SHEET_INPUT", { label: "IN" });
    runtime.addDevice("SHEET_OUTPUT", { label: "OUT" });

    expect(warned(runtime).map((warning) => [warning.deviceId, warning.message])).toEqual([
      [first, 'Two sheet ports are labelled "IN"; each needs a label of its own.'],
      [second, 'Two sheet ports are labelled "IN"; each needs a label of its own.'],
    ]);
  });

  it("is warned of where an input and an output share one", () => {
    const runtime = new LogicRuntime();
    runtime.addDevice("SHEET_INPUT", { label: "X" });
    runtime.addDevice("SHEET_OUTPUT", { label: "X" });

    expect(warned(runtime)).toHaveLength(2);
  });

  it("is not warned of where each has its own, nor is any other device's label", () => {
    const runtime = new LogicRuntime();
    runtime.addDevice("SHEET_INPUT", { label: "IN" });
    runtime.addDevice("SHEET_INPUT", { label: "IN2" });
    runtime.addDevice("SHEET_OUTPUT", { label: "OUT" });
    runtime.addDevice("TRUTH_TABLE_INPUT", { label: "A" });
    runtime.addDevice("TRUTH_TABLE_INPUT", { label: "A" });

    expect(warned(runtime)).toEqual([]);
  });
});

describe("a sheet test of two outputs that share a label", () => {
  it("logs each output's changes, and not one for every tick the two differ", () => {
    // IN drives one output as it is and the other through an inverter: the two always differ.
    const runtime = new LogicRuntime();
    const input = runtime.addDevice("SHEET_INPUT", { label: "IN" });
    const not = runtime.addDevice("INVERTER");
    const same = runtime.addDevice("SHEET_OUTPUT", { label: "OUT" });
    const other = runtime.addDevice("SHEET_OUTPUT", { label: "OUT" });
    runtime.addConnection(pin(input, "OUT"), pin(same, "IN"));
    runtime.addConnection(pin(input, "OUT"), pin(not, "IN"));
    runtime.addConnection(pin(not, "OUT"), pin(other, "IN"));

    const log = runSheetScript(runtime, [{ tick: 2, inputs: { IN: true } }]);

    // Each output takes its first value at tick 0 and changes once, at tick 2. The one value kept
    // for both was the other's at every look, so each was logged as changed on every tick: fourteen entries.
    expect(log.map((entry) => [entry.tick, entry.outputLabel, entry.newValue])).toEqual([
      [0, "OUT", false],
      [0, "OUT", true],
      [2, "OUT", true],
      [2, "OUT", false],
    ]);
  });
});
