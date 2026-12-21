/**
 * DeviceTestRunner - Utility for running device test cases
 *
 * Runs test cases defined in device definitions and validates
 * that outputs match expected values.
 */

import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { getDeviceDefinition, DEVICE_INDEX } from "@/tools/logic/lib/devices";
import type {
  DeviceId,
  PinName,
  SignalValue,
  DeviceTestCase,
  DeviceTestSequenceStep,
} from "@/tools/logic/lib/types";

/**
 * Result for a single test case
 */
export interface TestCaseResult {
  description?: string;
  passed: boolean;
  inputs: Record<PinName, SignalValue>;
  expected: Record<PinName, SignalValue>;
  actual: Record<PinName, SignalValue>;
  ticksRun: number;
  error?: string;
}

/**
 * Result for a sequence test
 */
export interface SequenceTestResult {
  description: string;
  passed: boolean;
  steps: Array<{
    tick: number;
    passed: boolean;
    expected?: Record<PinName, SignalValue>;
    actual?: Record<PinName, SignalValue>;
    error?: string;
  }>;
}

/**
 * Complete test result for a device
 */
export interface DeviceTestResult {
  deviceType: string;
  displayName: string;
  passed: boolean;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  truthTableResults: TestCaseResult[];
  sequenceResults: SequenceTestResult[];
}

/**
 * Run all test cases for a specific device type
 *
 * @param deviceType The device type identifier (e.g., "BUFFER", "AND")
 * @returns DeviceTestResult with all test outcomes
 */
export function runDeviceTests(deviceType: string): DeviceTestResult {
  const definition = getDeviceDefinition(deviceType);
  if (!definition) {
    return {
      deviceType,
      displayName: "Unknown",
      passed: false,
      totalTests: 0,
      passedTests: 0,
      failedTests: 1,
      truthTableResults: [{
        passed: false,
        inputs: {},
        expected: {},
        actual: {},
        ticksRun: 0,
        error: `Device type "${deviceType}" not found`,
      }],
      sequenceResults: [],
    };
  }

  const testCases = definition.testCases;
  if (!testCases) {
    return {
      deviceType,
      displayName: definition.displayName,
      passed: true,
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      truthTableResults: [],
      sequenceResults: [],
    };
  }

  const truthTableResults: TestCaseResult[] = [];
  const sequenceResults: SequenceTestResult[] = [];

  // Run truth table tests
  if (testCases.truthTable) {
    for (const testCase of testCases.truthTable) {
      const result = runSingleTruthTableTest(deviceType, testCase);
      truthTableResults.push(result);
    }
  }

  // Run sequence tests
  if (testCases.sequences) {
    for (const sequence of testCases.sequences) {
      const result = runSequenceTest(
        deviceType,
        sequence.description,
        sequence.steps,
        sequence.config,
        sequence.initialState
      );
      sequenceResults.push(result);
    }
  }

  const passedTruthTable = truthTableResults.filter(r => r.passed).length;
  const passedSequences = sequenceResults.filter(r => r.passed).length;
  const totalTruthTable = truthTableResults.length;
  const totalSequences = sequenceResults.length;

  return {
    deviceType,
    displayName: definition.displayName,
    passed: passedTruthTable === totalTruthTable && passedSequences === totalSequences,
    totalTests: totalTruthTable + totalSequences,
    passedTests: passedTruthTable + passedSequences,
    failedTests: (totalTruthTable - passedTruthTable) + (totalSequences - passedSequences),
    truthTableResults,
    sequenceResults,
  };
}

/**
 * Run a single truth table test case
 */
/**
 * Read an output pin as the test should see it.
 *
 * A pin the device never wrote is unconnected (null). Reading with `?? null`
 * instead would fold `undefined` - which this codebase uses for Invalid /
 * Conflict, see SignalValue in core/types.ts - into that same answer, so a
 * tri-state or open-collector part could never fail a test that expected a
 * driven value.
 */
function readOutput(
  device: { context: { output: Map<PinName, SignalValue> } },
  pinName: PinName
): SignalValue {
  return device.context.output.has(pinName)
    ? (device.context.output.get(pinName) as SignalValue)
    : null;
}

/** Why the device under test stopped computing, if its compute threw. */
function faultOf(runtime: LogicRuntime, deviceId: DeviceId): string | undefined {
  const fault = runtime.getFaultedDevices().get(deviceId);
  return fault ? `Device faulted: ${fault.message}` : undefined;
}

/**
 * Apply one step's inputs to the device under test.
 *
 * Two pin names are not pins: `<CLICK>` and `<CLICK:id>` are the virtual keys
 * the runtime uses for a user click on a switch or button, and have to go
 * through triggerClick. Everything else, bus values included, is a pin.
 */
function applyTestInputs(
  runtime: LogicRuntime,
  deviceId: DeviceId,
  inputs: Record<PinName, SignalValue>
): void {
  for (const [pinName, value] of Object.entries(inputs)) {
    const click = /^<CLICK(?::(.+))?>$/.exec(pinName);
    if (click) {
      if (value) runtime.triggerClick(deviceId, click[1]);
      continue;
    }
    // A key that is there with the value `undefined` is an Invalid input,
    // which is how this codebase writes Invalid, and is applied as one. It
    // used to be skipped, so an "Undefined input" case ran on the pin's
    // resting value. A pin the case does not name is simply not in `inputs`.
    runtime.triggerInput(deviceId, pinName, value);
  }
}

function runSingleTruthTableTest(
  deviceType: string,
  testCase: DeviceTestCase
): TestCaseResult {
  const runtime = new LogicRuntime();
  const deviceId = runtime.addDevice(deviceType, testCase.config);
  const ticksToSettle = testCase.ticksToSettle ?? 10;

  try {
    applyTestInputs(runtime, deviceId, testCase.inputs);

    // Run simulation
    for (let i = 0; i < ticksToSettle; i++) {
      runtime.loop();
    }

    // Get actual outputs
    const device = runtime.getDevice(deviceId);
    if (!device) {
      return {
        description: testCase.description,
        passed: false,
        inputs: testCase.inputs,
        expected: testCase.expectedOutputs,
        actual: {},
        ticksRun: ticksToSettle,
        error: "Device not found after creation",
      };
    }

    // A device whose compute threw has its outputs driven Invalid, which a
    // case that expects Invalid would take for a pass.
    const fault = faultOf(runtime, deviceId);
    if (fault) {
      return {
        description: testCase.description,
        passed: false,
        inputs: testCase.inputs,
        expected: testCase.expectedOutputs,
        actual: {},
        ticksRun: ticksToSettle,
        error: fault,
      };
    }

    const actual: Record<PinName, SignalValue> = {};
    for (const pinName of Object.keys(testCase.expectedOutputs)) {
      actual[pinName] = readOutput(device, pinName);
    }

    // Compare outputs
    const passed = compareOutputs(testCase.expectedOutputs, actual);

    return {
      description: testCase.description,
      passed,
      inputs: testCase.inputs,
      expected: testCase.expectedOutputs,
      actual,
      ticksRun: ticksToSettle,
    };
  } catch (err) {
    return {
      description: testCase.description,
      passed: false,
      inputs: testCase.inputs,
      expected: testCase.expectedOutputs,
      actual: {},
      ticksRun: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Run a sequence test
 */
function runSequenceTest(
  deviceType: string,
  description: string,
  steps: DeviceTestSequenceStep[],
  config?: Record<string, unknown>,
  initialState?: Record<string, unknown>
): SequenceTestResult {
  const runtime = new LogicRuntime();
  // Config goes in at construction. setConfig after the fact does not rebuild
  // the pin map, and any compute that ran during creation would have used the
  // default config - which is how a randomised generator could sample its
  // default probability before the test's own config was applied.
  const deviceId = runtime.addDevice(deviceType, config, undefined, initialState);

  const stepResults: SequenceTestResult["steps"] = [];
  let allPassed = true;

  // Sort steps by tick
  const sortedSteps = [...steps].sort((a, b) => a.tick - b.tick);
  let currentTick = 0;

  for (const step of sortedSteps) {
    try {
      // Run ticks to reach the step's tick
      while (currentTick < step.tick) {
        runtime.loop();
        currentTick++;
      }

      if (step.inputs) {
        applyTestInputs(runtime, deviceId, step.inputs);
      }

      // Run one more tick to process inputs
      runtime.loop();
      currentTick++;

      // A device whose compute threw has its outputs driven Invalid, which a
      // step that expects Invalid would take for a pass.
      const fault = faultOf(runtime, deviceId);
      if (fault) {
        stepResults.push({ tick: step.tick, passed: false, error: fault });
        allPassed = false;
        continue;
      }

      // Check expected outputs if specified
      if (step.expectedOutputs) {
        const device = runtime.getDevice(deviceId);
        if (!device) {
          stepResults.push({
            tick: step.tick,
            passed: false,
            error: "Device not found",
          });
          allPassed = false;
          continue;
        }

        const actual: Record<PinName, SignalValue> = {};
        for (const pinName of Object.keys(step.expectedOutputs)) {
          actual[pinName] = readOutput(device, pinName);
        }

        const passed = compareOutputs(step.expectedOutputs, actual);
        stepResults.push({
          tick: step.tick,
          passed,
          expected: step.expectedOutputs,
          actual,
        });

        if (!passed) allPassed = false;
      } else {
        stepResults.push({
          tick: step.tick,
          passed: true,
        });
      }

      // Check expected state if specified
      if (step.expectedState) {
        const device = runtime.getDevice(deviceId);
        if (device) {
          for (const [key, expectedValue] of Object.entries(step.expectedState)) {
            const actualValue = device.context.state.get(key);
            if (!deepEqual(expectedValue, actualValue)) {
              const lastResult = stepResults[stepResults.length - 1];
              lastResult.passed = false;
              lastResult.error = `State mismatch for "${key}": expected ${JSON.stringify(expectedValue)}, got ${JSON.stringify(actualValue)}`;
              allPassed = false;
            }
          }
        }
      }
    } catch (err) {
      stepResults.push({
        tick: step.tick,
        passed: false,
        error: err instanceof Error ? err.message : String(err),
      });
      allPassed = false;
    }
  }

  return {
    description,
    passed: allPassed,
    steps: stepResults,
  };
}

/**
 * Run tests for all devices that have testCases defined
 *
 * @returns Array of DeviceTestResult for all tested devices
 */
export function runAllDeviceTests(): DeviceTestResult[] {
  const results: DeviceTestResult[] = [];

  for (const deviceType of Object.keys(DEVICE_INDEX)) {
    const definition = getDeviceDefinition(deviceType);
    if (definition?.testCases) {
      results.push(runDeviceTests(deviceType));
    }
  }

  return results;
}

/**
 * Get a list of device types that have test cases defined
 */
export function getDevicesWithTests(): string[] {
  const devices: string[] = [];

  for (const [deviceType, definition] of Object.entries(DEVICE_INDEX)) {
    if (definition.testCases) {
      devices.push(deviceType);
    }
  }

  return devices;
}

/**
 * Compare expected outputs to actual outputs
 */
function compareOutputs(
  expected: Record<PinName, SignalValue>,
  actual: Record<PinName, SignalValue>
): boolean {
  for (const [pinName, expectedValue] of Object.entries(expected)) {
    const actualValue = actual[pinName];
    if (!signalValuesEqual(expectedValue, actualValue)) {
      return false;
    }
  }
  return true;
}

/**
 * Compare two signal values for equality
 */
function signalValuesEqual(a: SignalValue, b: SignalValue): boolean {
  if (a === b) return true;
  if (a === null || b === null) return a === b;
  if (a === undefined || b === undefined) return a === b;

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

/**
 * Deep equality check for state values
 */
function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return a === b;
  if (typeof a !== typeof b) return false;

  if (typeof a === "object" && typeof b === "object") {
    const objA = a as Record<string, unknown>;
    const objB = b as Record<string, unknown>;
    const keysA = Object.keys(objA);
    const keysB = Object.keys(objB);
    if (keysA.length !== keysB.length) return false;
    for (const key of keysA) {
      if (!deepEqual(objA[key], objB[key])) return false;
    }
    return true;
  }

  return false;
}
