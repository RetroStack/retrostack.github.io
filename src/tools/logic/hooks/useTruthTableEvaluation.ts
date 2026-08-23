/**
 * useTruthTableEvaluation Hook
 *
 * Hook for evaluating combinational circuits with automated truth table testing.
 * Finds all TRUTH_TABLE_INPUT devices, generates 2^N test rows,
 * and evaluates the circuit for each input combination.
 */

import { useState, useCallback, useRef } from "react";
import type {
  TruthTableEvaluationState,
  TruthTableRow,
  TruthTableInputLabel,
  SignalValue,
  DeviceId,
  Sniffer,
  SnifferId,
} from "@/tools/logic/lib/types";
import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";

/** Max ticks before considering a row as timeout */
const MAX_TICKS = 1000;
/** Number of idle ticks (no queue activity) before considering settled */
const SETTLE_TICKS = 50;
/** Window size for oscillation detection */
const OSCILLATION_WINDOW = 20;

export interface UseTruthTableEvaluationOptions {
  runtime: LogicRuntime;
  sniffers: Map<SnifferId, Sniffer>;
  onSetConfig: (deviceId: DeviceId, key: string, value: boolean) => void;
}

export interface UseTruthTableEvaluationReturn {
  /** Current evaluation state */
  evaluationState: TruthTableEvaluationState;
  /** Start the evaluation process */
  startEvaluation: () => void;
  /** Cancel ongoing evaluation */
  cancelEvaluation: () => void;
  /** Get the ordered truth table inputs */
  getTruthTableInputs: () => Array<{ deviceId: DeviceId; label: TruthTableInputLabel }>;
}

/**
 * Hook for truth table evaluation
 */
export function useTruthTableEvaluation({
  runtime,
  sniffers,
  onSetConfig,
}: UseTruthTableEvaluationOptions): UseTruthTableEvaluationReturn {
  const [evaluationState, setEvaluationState] = useState<TruthTableEvaluationState>({
    status: "idle",
  });
  const cancelledRef = useRef(false);

  // Get all truth table inputs ordered by label
  const getTruthTableInputs = useCallback((): Array<{ deviceId: DeviceId; label: TruthTableInputLabel }> => {
    const inputs: Array<{ deviceId: DeviceId; label: TruthTableInputLabel }> = [];

    for (const deviceId of runtime.getAllDevices()) {
      const device = runtime.getDevice(deviceId);
      if (device && device.type === "TRUTH_TABLE_INPUT") {
        const label = device.context.config.get("label") as TruthTableInputLabel;
        inputs.push({ deviceId, label });
      }
    }

    // Sort by label (A, B, C, ...)
    inputs.sort((a, b) => a.label.localeCompare(b.label));

    return inputs;
  }, [runtime]);

  // Detect oscillation in output values
  const detectOscillation = useCallback((history: SignalValue[]): boolean => {
    if (history.length < 4) return false;

    // Check for period-2 oscillation (most common)
    const last = history.length - 1;
    if (
      history[last] !== history[last - 1] &&
      history[last] === history[last - 2] &&
      history[last - 1] === history[last - 3]
    ) {
      return true;
    }

    // Check for period-3 oscillation
    if (history.length >= 6) {
      if (
        history[last] === history[last - 3] &&
        history[last - 1] === history[last - 4] &&
        history[last - 2] === history[last - 5]
      ) {
        return true;
      }
    }

    return false;
  }, []);

  // Evaluate a single row
  const evaluateRow = useCallback(
    (inputValues: Record<TruthTableInputLabel, boolean>): TruthTableRow => {
      const inputs = getTruthTableInputs();
      const snifferList = Array.from(sniffers.values());

      // Reset runtime
      runtime.reset();

      // Set input values
      for (const { deviceId, label } of inputs) {
        onSetConfig(deviceId, "value", inputValues[label]);
      }

      // Process initial propagation (tick 0 to start)
      runtime.loop();

      // Track sniffer output history for oscillation detection
      const outputHistory: Map<SnifferId, SignalValue[]> = new Map();
      for (const sniffer of snifferList) {
        outputHistory.set(sniffer.id, []);
      }

      let idleTicks = 0;
      let totalTicks = 0;
      let oscillating = false;

      // Run until settled, timeout, or oscillation
      while (totalTicks < MAX_TICKS && idleTicks < SETTLE_TICKS && !oscillating) {
        const queueSizeBefore = runtime.getQueueSize();
        runtime.loop();
        const queueSizeAfter = runtime.getQueueSize();
        totalTicks++;

        // A tick drains propagation to quiescence, so a feedback loop that
        // toggles within a tick never shows up in per-tick samples; the
        // runtime reports it instead. The samples below still catch a
        // circuit that toggles from one tick to the next.
        if (runtime.getRuntimeDiagnostics().warnings.some((w) => w.code === "QUEUE_OVERFLOW")) {
          oscillating = true;
        }

        // Track if queue had activity
        if (queueSizeAfter === 0 && queueSizeBefore === 0) {
          idleTicks++;
        } else {
          idleTicks = 0;
        }

        // Record sniffer values and check for oscillation
        for (const sniffer of snifferList) {
          const device = runtime.getDevice(sniffer.target.deviceId);
          const layout = runtime.getDeviceLayout(sniffer.target.deviceId);
          if (!device || !layout) continue;

          const pinDef = layout.pins[sniffer.target.pinName];
          let value: SignalValue = null;
          if (pinDef?.direction === "output") {
            value = device.context.output.get(sniffer.target.pinName) ?? null;
          } else if (pinDef?.direction === "input") {
            value = device.context.input.get(sniffer.target.pinName) ?? null;
          }

          const history = outputHistory.get(sniffer.id)!;
          history.push(value);

          // Keep only the last OSCILLATION_WINDOW values
          if (history.length > OSCILLATION_WINDOW) {
            history.shift();
          }

          // Check for oscillation
          if (detectOscillation(history)) {
            oscillating = true;
          }
        }
      }

      // Determine status
      let status: TruthTableRow["status"];
      if (oscillating) {
        status = "oscillating";
      } else if (totalTicks >= MAX_TICKS) {
        status = "timeout";
      } else {
        status = "stable";
      }

      // Get final output values
      const outputs: Record<string, SignalValue> = {};
      for (const sniffer of snifferList) {
        const device = runtime.getDevice(sniffer.target.deviceId);
        const layout = runtime.getDeviceLayout(sniffer.target.deviceId);
        if (!device || !layout) {
          outputs[sniffer.name] = null;
          continue;
        }

        const pinDef = layout.pins[sniffer.target.pinName];
        if (pinDef?.direction === "output") {
          outputs[sniffer.name] = device.context.output.get(sniffer.target.pinName) ?? null;
        } else if (pinDef?.direction === "input") {
          outputs[sniffer.name] = device.context.input.get(sniffer.target.pinName) ?? null;
        } else {
          outputs[sniffer.name] = null;
        }
      }

      return {
        inputs: inputValues,
        outputs,
        status,
        settleTime: totalTicks,
      };
    },
    [runtime, sniffers, getTruthTableInputs, onSetConfig, detectOscillation]
  );

  // Start evaluation
  const startEvaluation = useCallback(() => {
    const inputs = getTruthTableInputs();
    const snifferList = Array.from(sniffers.values());

    // Validate inputs
    if (inputs.length === 0) {
      setEvaluationState({
        status: "error",
        message: "No Truth Table Input devices found. Add TRUTH_TABLE_INPUT devices to the schematic.",
      });
      return;
    }

    if (snifferList.length === 0) {
      setEvaluationState({
        status: "error",
        message: "No sniffers found. Add sniffers to outputs you want to monitor.",
      });
      return;
    }

    if (inputs.length > 8) {
      setEvaluationState({
        status: "error",
        message: "Too many inputs. Maximum 8 Truth Table Inputs supported.",
      });
      return;
    }

    // Generate all input combinations
    const totalRows = Math.pow(2, inputs.length);
    cancelledRef.current = false;

    setEvaluationState({
      status: "running",
      currentRow: 0,
      totalRows,
    });

    // Use setTimeout to allow UI updates between rows
    const evaluateNextRow = (rowIndex: number, results: TruthTableRow[]) => {
      if (cancelledRef.current) {
        setEvaluationState({ status: "idle" });
        return;
      }

      if (rowIndex >= totalRows) {
        // All rows evaluated
        const inputLabels = inputs.map((i) => i.label);
        const outputNames = snifferList.map((s) => s.name);

        setEvaluationState({
          status: "complete",
          results: {
            inputs: inputLabels,
            outputs: outputNames,
            rows: results,
          },
        });
        return;
      }

      // Generate input values for this row
      const inputValues: Record<TruthTableInputLabel, boolean> = {} as Record<TruthTableInputLabel, boolean>;
      for (let i = 0; i < inputs.length; i++) {
        const bitValue = (rowIndex >> (inputs.length - 1 - i)) & 1;
        inputValues[inputs[i].label] = bitValue === 1;
      }

      // Evaluate this row
      const row = evaluateRow(inputValues);
      results.push(row);

      // Update progress
      setEvaluationState({
        status: "running",
        currentRow: rowIndex + 1,
        totalRows,
      });

      // Schedule next row
      setTimeout(() => evaluateNextRow(rowIndex + 1, results), 0);
    };

    // Start evaluation
    evaluateNextRow(0, []);
  }, [getTruthTableInputs, sniffers, evaluateRow]);

  // Cancel evaluation
  const cancelEvaluation = useCallback(() => {
    cancelledRef.current = true;
    setEvaluationState({ status: "idle" });
  }, []);

  return {
    evaluationState,
    startEvaluation,
    cancelEvaluation,
    getTruthTableInputs,
  };
}
