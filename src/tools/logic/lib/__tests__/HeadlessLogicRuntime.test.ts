/**
 * Tests for HeadlessLogicRuntime
 */

import { HeadlessLogicRuntime } from "@/tools/logic/lib/HeadlessLogicRuntime";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { buildSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import type { SerializedRuntime } from "@/tools/logic/lib/types";
import * as fs from "fs";
import * as path from "path";

/** SHEET_INPUT(A) -> SHEET_OUTPUT(Y), the smallest circuit with a testable pair of labels. */
function passThrough(): SerializedRuntime {
  const runtime = new LogicRuntime();
  const a = runtime.addDevice("SHEET_INPUT", { label: "A" });
  const y = runtime.addDevice("SHEET_OUTPUT", { label: "Y" });
  runtime.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: y, pinName: "IN" });
  return runtime.serialize();
}

/** The circuit inside a format-2 document with every editor section empty. */
function documentOf(runtime: SerializedRuntime): string {
  return JSON.stringify(buildSavedSchematic({
    kind: "circuit",
    runtime,
    positions: new Map(),
    wires: new Map(),
    junctions: new Map(),
    decorations: new Map(),
    groups: new Map(),
    nextWireId: 0,
    nextJunctionId: 0,
    nextDecorationId: 0,
    nextGroupId: 0,
  }));
}

describe("HeadlessLogicRuntime", () => {
  describe("fromJSON", () => {
    it("should load a schematic from JSON", () => {
      const fixturePath = path.join(__dirname, "fixtures", "half-adder.json");
      const jsonString = fs.readFileSync(fixturePath, "utf-8");

      const runtime = HeadlessLogicRuntime.fromJSON(jsonString);
      expect(runtime).toBeDefined();
    });

    it("loads the circuit out of a saved schematic document", () => {
      const runtime = HeadlessLogicRuntime.fromJSON(documentOf(passThrough()));

      expect(runtime.getInfo().sheetInputs.map((input) => input.label)).toEqual(["A"]);
      expect(runtime.assertOutputs({ A: true }, { Y: true }).passed).toBe(true);
    });

    it("loads a bare serialized runtime", () => {
      const runtime = HeadlessLogicRuntime.fromJSON(JSON.stringify(passThrough()));

      expect(runtime.getInfo().deviceCount).toBe(2);
      expect(runtime.assertOutputs({ A: false }, { Y: false }).passed).toBe(true);
    });

    it("should throw on invalid JSON format", () => {
      expect(() => {
        HeadlessLogicRuntime.fromJSON("{}");
      }).toThrow(/Not a Logic Simulator schematic/);
    });
  });

  describe("getInfo", () => {
    it("should return schematic info", () => {
      const fixturePath = path.join(__dirname, "fixtures", "half-adder.json");
      const jsonString = fs.readFileSync(fixturePath, "utf-8");

      const runtime = HeadlessLogicRuntime.fromJSON(jsonString);
      const info = runtime.getInfo();

      expect(info.deviceCount).toBe(6);
      expect(info.connectionCount).toBe(6);
      expect(info.sheetInputs).toHaveLength(2);
      expect(info.sheetOutputs).toHaveLength(2);

      // Check input labels
      const inputLabels = info.sheetInputs.map((i) => i.label);
      expect(inputLabels).toContain("A");
      expect(inputLabels).toContain("B");

      // Check output labels
      const outputLabels = info.sheetOutputs.map((o) => o.label);
      expect(outputLabels).toContain("SUM");
      expect(outputLabels).toContain("CARRY");
    });
  });

  describe("setInputs and getOutputs", () => {
    it("should set inputs and return outputs", () => {
      const fixturePath = path.join(__dirname, "fixtures", "half-adder.json");
      const jsonString = fs.readFileSync(fixturePath, "utf-8");

      const runtime = HeadlessLogicRuntime.fromJSON(jsonString);

      // Set A=true, B=false
      runtime.setInputs({ A: true, B: false });
      runtime.runTicks(10);

      const outputs = runtime.getOutputs();
      expect(outputs.SUM).toBe(true);
      expect(outputs.CARRY).toBe(false);
    });
  });

  /*
   * A label that names no input was warned about and skipped, so a test with
   * a misspelt label ran on with that input left as it was, and could pass.
   */
  describe("setInputs with a label the sheet does not have", () => {
    const halfAdder = () => HeadlessLogicRuntime.fromJSON(fs.readFileSync(path.join(__dirname, "fixtures", "half-adder.json"), "utf-8"));

    it("throws, naming the label and the labels there are", () => {
      expect(() => halfAdder().setInputs({ A: true, b: true })).toThrow('There is no sheet input labelled "b". This sheet has: A, B.');
    });

    it("sets none of the inputs it was given", () => {
      const runtime = halfAdder();
      runtime.setInputs({ A: false, B: false });
      runtime.runTicks(10);

      expect(() => runtime.setInputs({ A: true, Bee: true })).toThrow();
      runtime.runTicks(10);

      // A is still low: SUM would be high had it been set before the refusal.
      expect(runtime.getOutputs().SUM).toBe(false);
    });
  });

  describe("runUntilStable", () => {
    it("should run until queue is empty", () => {
      const fixturePath = path.join(__dirname, "fixtures", "half-adder.json");
      const jsonString = fs.readFileSync(fixturePath, "utf-8");

      const runtime = HeadlessLogicRuntime.fromJSON(jsonString);
      runtime.setInputs({ A: true, B: true });

      const result = runtime.runUntilStable(100);
      expect(result.stable).toBe(true);
      expect(result.ticksRun).toBeLessThanOrEqual(100);
    });
  });

  describe("assertOutputs", () => {
    it("should pass when outputs match expected", () => {
      const fixturePath = path.join(__dirname, "fixtures", "half-adder.json");
      const jsonString = fs.readFileSync(fixturePath, "utf-8");

      const runtime = HeadlessLogicRuntime.fromJSON(jsonString);
      runtime.reset();

      // Half adder: A=1, B=1 -> SUM=0, CARRY=1
      const result = runtime.assertOutputs(
        { A: true, B: true },
        { SUM: false, CARRY: true }
      );

      expect(result.passed).toBe(true);
    });

    it("should fail when outputs don't match expected", () => {
      const fixturePath = path.join(__dirname, "fixtures", "half-adder.json");
      const jsonString = fs.readFileSync(fixturePath, "utf-8");

      const runtime = HeadlessLogicRuntime.fromJSON(jsonString);
      runtime.reset();

      // Expecting wrong output
      const result = runtime.assertOutputs(
        { A: true, B: true },
        { SUM: true, CARRY: true } // SUM should be false
      );

      expect(result.passed).toBe(false);
      expect(result.actual.SUM).toBe(false);
      expect(result.expected.SUM).toBe(true);
    });
  });

  describe("Half adder truth table", () => {
    let runtime: HeadlessLogicRuntime;

    beforeEach(() => {
      const fixturePath = path.join(__dirname, "fixtures", "half-adder.json");
      const jsonString = fs.readFileSync(fixturePath, "utf-8");
      runtime = HeadlessLogicRuntime.fromJSON(jsonString);
    });

    it("0 + 0 = 0, carry 0", () => {
      runtime.reset();
      const result = runtime.assertOutputs(
        { A: false, B: false },
        { SUM: false, CARRY: false }
      );
      expect(result.passed).toBe(true);
    });

    it("1 + 0 = 1, carry 0", () => {
      runtime.reset();
      const result = runtime.assertOutputs(
        { A: true, B: false },
        { SUM: true, CARRY: false }
      );
      expect(result.passed).toBe(true);
    });

    it("0 + 1 = 1, carry 0", () => {
      runtime.reset();
      const result = runtime.assertOutputs(
        { A: false, B: true },
        { SUM: true, CARRY: false }
      );
      expect(result.passed).toBe(true);
    });

    it("1 + 1 = 0, carry 1", () => {
      runtime.reset();
      const result = runtime.assertOutputs(
        { A: true, B: true },
        { SUM: false, CARRY: true }
      );
      expect(result.passed).toBe(true);
    });
  });
});
