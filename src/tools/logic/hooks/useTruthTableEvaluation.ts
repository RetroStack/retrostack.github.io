/**
 * useTruthTableEvaluation Hook
 *
 * Hook for evaluating combinational circuits with automated truth table testing.
 * Finds all TRUTH_TABLE_INPUT devices, generates 2^N test rows,
 * and evaluates the circuit for each input combination.
 */

import { useState, useCallback, useEffect, useRef } from "react";
import type { DeviceId, Sniffer, SnifferId, TruthTableEvaluationState, TruthTableInputLabel, TruthTableRow } from "@/tools/logic/lib/types";
import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { evaluateTruthTableRow, holdTruthTableInputs, isTruthTableRunning, rowInputValues, TRUTH_TABLE_BUSY, truthTableInputs, truthTableProblem } from "@/tools/logic/lib/truth-table";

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
  // The run that is going: its timer between rows, and how to put the
  // inputs back. Ending it, by its last row, Cancel, another Run or the
  // panel going away, clears the timer, so no row of it runs afterwards.
  // A flag that Cancel set and Run cleared let the chain outlive the panel
  // and let a second Run start a second chain beside the first.
  const runRef = useRef<{ timer: ReturnType<typeof setTimeout> | null; restore: () => void } | null>(null);
  const endRun = useCallback(() => {
    const run = runRef.current;
    if (!run) return;
    runRef.current = null;
    if (run.timer !== null) clearTimeout(run.timer);
    run.restore();
  }, []);
  useEffect(() => endRun, [endRun]);

  const getTruthTableInputs = useCallback(() => truthTableInputs(runtime), [runtime]);

  const evaluateRow = useCallback(
    (inputValues: Record<TruthTableInputLabel, boolean>): TruthTableRow => evaluateTruthTableRow(runtime, sniffers, inputValues, onSetConfig),
    [runtime, sniffers, onSetConfig],
  );

  // Start evaluation
  const startEvaluation = useCallback(() => {
    const inputs = getTruthTableInputs();
    const snifferList = Array.from(sniffers.values());

    const problem = truthTableProblem(inputs.map((input) => input.label), snifferList.length);
    if (problem) {
      setEvaluationState({ status: "error", message: problem });
      return;
    }

    // Generate all input combinations
    const totalRows = Math.pow(2, inputs.length);
    endRun();
    // Another run has the inputs: an agent's call runs the same table, a
    // row to a task. Starting inside it would note one of its rows as the
    // values to put back.
    if (isTruthTableRunning(runtime)) {
      setEvaluationState({ status: "error", message: TRUTH_TABLE_BUSY });
      return;
    }
    const run = { timer: null as ReturnType<typeof setTimeout> | null, restore: holdTruthTableInputs(runtime, onSetConfig) };
    runRef.current = run;

    setEvaluationState({
      status: "running",
      currentRow: 0,
      totalRows,
    });

    // Use setTimeout to allow UI updates between rows
    const evaluateNextRow = (rowIndex: number, results: TruthTableRow[]) => {
      run.timer = null;
      if (runRef.current !== run) return;

      if (rowIndex >= totalRows) {
        // All rows evaluated
        endRun();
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

      const inputValues = rowInputValues(inputs, rowIndex);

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
      run.timer = setTimeout(() => evaluateNextRow(rowIndex + 1, results), 0);
    };

    // Start evaluation
    evaluateNextRow(0, []);
  }, [getTruthTableInputs, sniffers, evaluateRow, endRun, runtime, onSetConfig]);

  // Cancel evaluation
  const cancelEvaluation = useCallback(() => {
    endRun();
    setEvaluationState({ status: "idle" });
  }, [endRun]);

  return {
    evaluationState,
    startEvaluation,
    cancelEvaluation,
    getTruthTableInputs,
  };
}
