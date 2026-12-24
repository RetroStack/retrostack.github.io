/**
 * HeadlessLogicRuntime - A wrapper around LogicRuntime for headless/testing use
 *
 * Test support: nothing in the simulator imports this file. Its users are the
 * suites under `lib/__tests__/`, which load a saved schematic and drive it by
 * label without a canvas.
 *
 * Provides a simplified API for:
 * - Loading schematics from JSON
 * - Setting inputs by label
 * - Getting outputs by label
 * - Running simulation ticks
 * - Asserting expected outputs
 */

import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { NOT_A_SCHEMATIC_MESSAGE, unwrapRuntime } from "@/tools/logic/lib/saved-schematic";
import type {
  DeviceId,
  SignalValue,
  SerializedRuntime,
  SchematicData,
} from "@/tools/logic/lib/types";

/**
 * Information about a loaded schematic
 */
export interface SchematicInfo {
  deviceCount: number;
  connectionCount: number;
  sheetInputs: Array<{ deviceId: DeviceId; label: string }>;
  sheetOutputs: Array<{ deviceId: DeviceId; label: string }>;
}

/**
 * Result of running assertOutputs
 */
export interface TestResult {
  passed: boolean;
  inputs: Record<string, SignalValue>;
  expected: Record<string, SignalValue>;
  actual: Record<string, SignalValue>;
  ticksRun: number;
}

/**
 * Result of runUntilStable
 */
export interface StableResult {
  stable: boolean;
  ticksRun: number;
}

/**
 * Options for assertOutputs
 */
export interface AssertOptions {
  /** Number of ticks to wait for outputs to settle (default: 10) */
  ticksToSettle?: number;
}

/**
 * HeadlessLogicRuntime class
 *
 * A wrapper around LogicRuntime that provides a simplified API for
 * programmatic testing and headless execution of logic schematics.
 */
export class HeadlessLogicRuntime {
  private runtime: LogicRuntime;
  private inputLabels: Map<string, DeviceId> = new Map();
  private outputLabels: Map<string, DeviceId> = new Map();

  private constructor(runtime: LogicRuntime) {
    this.runtime = runtime;
    this.indexSheetIO();
  }

  /**
   * Create a HeadlessLogicRuntime from a JSON string: a saved schematic
   * document of any version, a bare SerializedRuntime or a showcase schematic.
   */
  static fromJSON(jsonString: string): HeadlessLogicRuntime {
    const runtime = unwrapRuntime(JSON.parse(jsonString));
    if (!runtime) {
      throw new Error(NOT_A_SCHEMATIC_MESSAGE);
    }
    return HeadlessLogicRuntime.fromSerializedRuntime(runtime);
  }

  /**
   * Create a HeadlessLogicRuntime from SchematicData
   */
  static fromSchematicData(data: SchematicData): HeadlessLogicRuntime {
    return HeadlessLogicRuntime.fromSerializedRuntime(data.runtime);
  }

  /**
   * Create a HeadlessLogicRuntime from a SerializedRuntime
   */
  static fromSerializedRuntime(data: SerializedRuntime): HeadlessLogicRuntime {
    const runtime = LogicRuntime.fromSerialized(data);
    return new HeadlessLogicRuntime(runtime);
  }

  /**
   * Index sheet input/output devices for label-based access
   */
  private indexSheetIO(): void {
    this.inputLabels.clear();
    this.outputLabels.clear();

    for (const { deviceId, label } of this.runtime.getSheetInputDevices()) {
      this.inputLabels.set(label, deviceId);
    }

    for (const { deviceId, label } of this.runtime.getSheetOutputDevices()) {
      this.outputLabels.set(label, deviceId);
    }
  }

  /**
   * Get information about the loaded schematic
   */
  getInfo(): SchematicInfo {
    return {
      deviceCount: this.runtime.getAllDevices().length,
      connectionCount: this.runtime.getConnections().length,
      sheetInputs: this.runtime.getSheetInputDevices(),
      sheetOutputs: this.runtime.getSheetOutputDevices(),
    };
  }

  /**
   * Get the underlying LogicRuntime instance
   * Use this for advanced operations not exposed by HeadlessLogicRuntime
   */
  getRuntime(): LogicRuntime {
    return this.runtime;
  }

  /**
   * Set input values using sheet input labels
   * @param inputs Record mapping label names to signal values
   * @throws when a label names no sheet input; no input is set then
   */
  setInputs(inputs: Record<string, SignalValue>): void {
    // Every label is checked before any input is set. One that names no input
    // was warned about and skipped: a test with a misspelt label ran on with
    // that input as it was, and could pass.
    for (const label of Object.keys(inputs)) {
      if (!this.inputLabels.has(label)) {
        throw new Error(`There is no sheet input labelled "${label}". This sheet has: ${[...this.inputLabels.keys()].join(", ") || "none"}.`);
      }
    }
    for (const [label, value] of Object.entries(inputs)) {
      this.runtime.setSheetInputValue(this.inputLabels.get(label)!, value);
    }
  }

  /**
   * Get output values using sheet output labels
   * @returns Record mapping label names to signal values
   */
  getOutputs(): Record<string, SignalValue> {
    const outputs: Record<string, SignalValue> = {};
    for (const [label, deviceId] of this.outputLabels) {
      outputs[label] = this.runtime.getSheetOutputValue(deviceId);
    }
    return outputs;
  }

  /**
   * Run a specific number of simulation ticks
   */
  runTicks(count: number): void {
    for (let i = 0; i < count; i++) {
      this.runtime.loop();
    }
  }

  /**
   * Run simulation until the queue is stable (empty) or maxTicks reached
   * @param maxTicks Maximum ticks to run before giving up (default: 1000)
   * @returns Object with stable flag and ticks run
   */
  runUntilStable(maxTicks: number = 1000): StableResult {
    let ticksRun = 0;

    while (ticksRun < maxTicks) {
      this.runtime.loop();
      ticksRun++;

      // Check if queue is empty after processing
      if (this.runtime.getQueueSize() === 0) {
        return { stable: true, ticksRun };
      }
    }

    return { stable: false, ticksRun };
  }

  /**
   * Reset the runtime to initial state
   */
  reset(): void {
    this.runtime.reset();
  }

  /**
   * Get the current tick count
   */
  getTickCount(): number {
    return this.runtime.getTickCount();
  }

  /**
   * Assert that outputs match expected values after applying inputs
   *
   * This is the primary testing method:
   * 1. Sets the given inputs
   * 2. Runs for ticksToSettle ticks
   * 3. Compares actual outputs to expected outputs
   *
   * @param inputs Input values to apply
   * @param expected Expected output values
   * @param options Optional settings
   * @returns TestResult with pass/fail and details
   */
  assertOutputs(
    inputs: Record<string, SignalValue>,
    expected: Record<string, SignalValue>,
    options?: AssertOptions
  ): TestResult {
    const ticksToSettle = options?.ticksToSettle ?? 10;

    // Apply inputs
    this.setInputs(inputs);

    // Run simulation
    this.runTicks(ticksToSettle);

    // Get actual outputs
    const actual = this.getOutputs();

    // Compare outputs
    const passed = this.compareOutputs(expected, actual);

    return {
      passed,
      inputs,
      expected,
      actual,
      ticksRun: ticksToSettle,
    };
  }

  /**
   * Compare expected outputs to actual outputs
   */
  private compareOutputs(
    expected: Record<string, SignalValue>,
    actual: Record<string, SignalValue>
  ): boolean {
    for (const [label, expectedValue] of Object.entries(expected)) {
      const actualValue = actual[label];
      if (!this.signalValuesEqual(expectedValue, actualValue)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Compare two signal values for equality
   */
  private signalValuesEqual(a: SignalValue, b: SignalValue): boolean {
    // Handle null/undefined
    if (a === null && b === null) return true;
    if (a === undefined && b === undefined) return true;
    if (a === null || a === undefined || b === null || b === undefined) {
      return a === b;
    }

    // Handle primitives
    if (typeof a !== "object" && typeof b !== "object") {
      return a === b;
    }

    // Handle bus values
    if (typeof a === "object" && typeof b === "object") {
      const keysA = Object.keys(a);
      const keysB = Object.keys(b);
      if (keysA.length !== keysB.length) return false;
      for (const key of keysA) {
        if (a[key] !== b[key]) return false;
      }
      return true;
    }

    return false;
  }
}
