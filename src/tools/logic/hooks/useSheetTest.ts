/**
 * useSheetTest Hook
 *
 * Hook for managing sheet I/O test scripts.
 * Provides state for test script rows, output logs, and test execution.
 */

import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import type { DeviceId, SignalValue } from "@/tools/logic/lib/types";
import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import {
  applySheetInputs,
  sheetOutputChanges,
  type OutputChangeEntry,
  type SheetDeviceInfo,
  type TestScriptRow,
} from "@/tools/logic/lib/sheet-test";

export interface UseSheetTestOptions {
  runtime: LogicRuntime;
  /**
   * Changes whenever the sheet's devices or their config may have: the
   * runtime is one object, changed in place, so it cannot say so itself.
   */
  version?: unknown;
}

export interface UseSheetTestReturn {
  // Sheet device info
  sheetInputs: SheetDeviceInfo[];
  sheetOutputs: SheetDeviceInfo[];
  hasSheetInputs: boolean;
  hasSheetOutputs: boolean;

  // Test script state
  testScript: TestScriptRow[];
  outputLog: OutputChangeEntry[];
  isRunning: boolean;
  currentTestTick: number;

  // Actions
  addTestRow: () => void;
  removeTestRow: (index: number) => void;
  updateTestRow: (index: number, label: string, value: boolean) => void;
  updateTestRowTick: (index: number, tick: number) => void;
  runTest: () => void;
  stopTest: () => void;
  stepTest: () => void;
  resetTest: () => void;
  clearAll: () => void;

  // For external refresh when devices change
  refreshSheetDevices: () => void;
}

/**
 * Hook for managing sheet I/O test scripts
 */
export function useSheetTest(options: UseSheetTestOptions): UseSheetTestReturn {
  const { runtime, version } = options;

  // Sheet device info
  const [sheetInputs, setSheetInputs] = useState<SheetDeviceInfo[]>(() => runtime.getSheetInputDevices());
  const [sheetOutputs, setSheetOutputs] = useState<SheetDeviceInfo[]>(() => runtime.getSheetOutputDevices());

  // Test script state
  const [testScript, setTestScript] = useState<TestScriptRow[]>([]);
  const [outputLog, setOutputLog] = useState<OutputChangeEntry[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [currentTestTick, setCurrentTestTick] = useState(-1);

  // Track previous output values for change detection
  const previousOutputsRef = useRef<Record<DeviceId, SignalValue>>({});

  // Timer ref for running tests
  const testIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Mirror of isRunning for the callbacks: two runTest calls before React
  // re-renders both saw the stale state and each started an interval, and
  // the first one leaked
  const isRunningRef = useRef(false);

  /** Stop the interval, if one is live, and record that nothing runs. */
  const clearTestInterval = useCallback(() => {
    if (testIntervalRef.current) {
      clearInterval(testIntervalRef.current);
      testIntervalRef.current = null;
    }
    isRunningRef.current = false;
  }, []);

  // Ref to track test script index
  const testIndexRef = useRef(0);
  // The tick the test stands at, for the step itself; the state of the same
  // name is what the panel shows. The step used to read the state, and the
  // interval kept the step of the render in which Run was pressed: every call
  // worked out the same next tick, so a run repeated its first tick for ever.
  const currentTickRef = useRef(-1);

  // Refresh sheet device info from runtime
  const refreshSheetDevices = useCallback(() => {
    const inputs = runtime.getSheetInputDevices();
    const outputs = runtime.getSheetOutputDevices();
    setSheetInputs(inputs);
    setSheetOutputs(outputs);
  }, [runtime]);

  // Re-read when the runtime instance changes, or its devices may have
  // (previous-value pattern, during render). Only the instance was watched:
  // a Sheet Input that was added or renamed did not reach the script's columns.
  const [devicesFrom, setDevicesFrom] = useState({ runtime, version });
  if (devicesFrom.runtime !== runtime || devicesFrom.version !== version) {
    setDevicesFrom({ runtime, version });
    setSheetInputs(runtime.getSheetInputDevices());
    setSheetOutputs(runtime.getSheetOutputDevices());
  }

  // Derived values
  const hasSheetInputs = sheetInputs.length > 0;
  const hasSheetOutputs = sheetOutputs.length > 0;

  // Create default input values for a new test row
  const createDefaultInputs = useCallback((): Record<string, boolean> => {
    const inputs: Record<string, boolean> = {};
    for (const input of sheetInputs) {
      inputs[input.label] = false;
    }
    return inputs;
  }, [sheetInputs]);

  // Add a new test row
  const addTestRow = useCallback(() => {
    setTestScript((prev) => {
      const lastTick = prev.length > 0 ? prev[prev.length - 1].tick : -1;
      return [
        ...prev,
        {
          tick: lastTick + 1,
          inputs: createDefaultInputs(),
        },
      ];
    });
  }, [createDefaultInputs]);

  // Remove a test row
  const removeTestRow = useCallback((index: number) => {
    setTestScript((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // Update a test row's input value
  const updateTestRow = useCallback((index: number, label: string, value: boolean) => {
    setTestScript((prev) => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index] = {
          ...updated[index],
          inputs: {
            ...updated[index].inputs,
            [label]: value,
          },
        };
      }
      return updated;
    });
  }, []);

  // Update a test row's tick number
  const updateTestRowTick = useCallback((index: number, tick: number) => {
    setTestScript((prev) => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index] = {
          ...updated[index],
          tick: Math.max(0, tick),
        };
      }
      // Sort by tick after updating
      return updated.sort((a, b) => a.tick - b.tick);
    });
  }, []);

  // Record output changes
  const recordOutputChanges = useCallback(
    (tick: number) => {
      const changes = sheetOutputChanges(runtime, sheetOutputs, previousOutputsRef.current, tick);
      if (changes.length > 0) {
        setOutputLog((prev) => [...prev, ...changes]);
      }
    },
    [runtime, sheetOutputs]
  );

  // Apply inputs for a given tick
  const applyInputsForTick = useCallback(
    (tick: number) => applySheetInputs(runtime, testScript, sheetInputs, tick),
    [testScript, sheetInputs, runtime]
  );

  // Execute one step of the test
  const executeTestStep = useCallback(() => {
    const nextTick = currentTickRef.current + 1;
    currentTickRef.current = nextTick;

    // Apply inputs for this tick
    applyInputsForTick(nextTick);

    // Run one simulation tick
    runtime.loop();

    // Record output changes
    recordOutputChanges(nextTick);

    setCurrentTestTick(nextTick);

    // Check if test is complete (no more script rows after this tick)
    const maxTick = testScript.length > 0 ? Math.max(...testScript.map((r) => r.tick)) : -1;
    if (nextTick > maxTick) {
      // Run a few more ticks to let signals settle
      testIndexRef.current++;
      if (testIndexRef.current > 3) {
        setIsRunning(false);
        clearTestInterval();
      }
    }
  }, [applyInputsForTick, runtime, recordOutputChanges, testScript, clearTestInterval]);

  // The step as it is now, for the interval: a row edited while the test runs
  // is the row that is applied.
  const executeTestStepRef = useRef(executeTestStep);
  useEffect(() => {
    executeTestStepRef.current = executeTestStep;
  }, [executeTestStep]);

  // Run the test
  const runTest = useCallback(() => {
    if (isRunningRef.current) return;

    // Reset output tracking
    previousOutputsRef.current = {};
    for (const output of sheetOutputs) {
      previousOutputsRef.current[output.deviceId] = runtime.getSheetOutputValue(output.deviceId);
    }

    // Reset test state if starting fresh
    if (currentTickRef.current < 0) {
      setOutputLog([]);
      testIndexRef.current = 0;
    }

    // Clear before set: whatever interval is live must never be orphaned
    clearTestInterval();
    isRunningRef.current = true;
    setIsRunning(true);

    // Run at 10Hz by default
    testIntervalRef.current = setInterval(() => {
      executeTestStepRef.current();
    }, 100);
  }, [sheetOutputs, runtime, clearTestInterval]);

  // Stop the test
  const stopTest = useCallback(() => {
    setIsRunning(false);
    clearTestInterval();
  }, [clearTestInterval]);

  // Step one tick manually
  const stepTest = useCallback(() => {
    if (isRunning) return;

    // Initialize output tracking if first step
    if (currentTickRef.current < 0) {
      previousOutputsRef.current = {};
      for (const output of sheetOutputs) {
        previousOutputsRef.current[output.deviceId] = runtime.getSheetOutputValue(output.deviceId);
      }
      setOutputLog([]);
      testIndexRef.current = 0;
    }

    executeTestStep();
  }, [isRunning, sheetOutputs, runtime, executeTestStep]);

  // Reset the test to beginning
  const resetTest = useCallback(() => {
    stopTest();
    currentTickRef.current = -1;
    setCurrentTestTick(-1);
    setOutputLog([]);
    testIndexRef.current = 0;

    // Reset all sheet inputs to false
    for (const input of sheetInputs) {
      runtime.setSheetInputValue(input.deviceId, false);
    }

    // Reset runtime
    runtime.reset();
  }, [stopTest, sheetInputs, runtime]);

  // Clear all test data
  const clearAll = useCallback(() => {
    resetTest();
    setTestScript([]);
  }, [resetTest]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTestInterval();
    };
  }, [clearTestInterval]);

  return useMemo(
    () => ({
      sheetInputs,
      sheetOutputs,
      hasSheetInputs,
      hasSheetOutputs,
      testScript,
      outputLog,
      isRunning,
      currentTestTick,
      addTestRow,
      removeTestRow,
      updateTestRow,
      updateTestRowTick,
      runTest,
      stopTest,
      stepTest,
      resetTest,
      clearAll,
      refreshSheetDevices,
    }),
    [
      sheetInputs,
      sheetOutputs,
      hasSheetInputs,
      hasSheetOutputs,
      testScript,
      outputLog,
      isRunning,
      currentTestTick,
      addTestRow,
      removeTestRow,
      updateTestRow,
      updateTestRowTick,
      runTest,
      stopTest,
      stepTest,
      resetTest,
      clearAll,
      refreshSheetDevices,
    ]
  );
}
