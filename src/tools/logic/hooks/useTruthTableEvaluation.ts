/**
 * useTruthTableEvaluation Hook
 *
 * Hook for evaluating combinational circuits with automated truth table testing.
 * Finds all TRUTH_TABLE_INPUT devices, generates 2^N test rows,
 * and evaluates the circuit for each input combination.
 */

import { useState, useCallback, useRef } from "react";
import type { DeviceId, Sniffer, SnifferId, TruthTableEvaluationState, TruthTableInputLabel, TruthTableRow } from "@/tools/logic/lib/types";
import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { evaluateTruthTableRow, rowInputValues, truthTableInputs, truthTableProblem } from "@/tools/logic/lib/truth-table";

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

  const getTruthTableInputs = useCallback(() => truthTableInputs(runtime), [runtime]);

  const evaluateRow = useCallback(
    (inputValues: Record<TruthTableInputLabel, boolean>): TruthTableRow => evaluateTruthTableRow(runtime, sniffers, inputValues, onSetConfig),
    [runtime, sniffers, onSetConfig],
  );

  // Start evaluation
  const startEvaluation = useCallback(() => {
    const inputs = getTruthTableInputs();
    const snifferList = Array.from(sniffers.values());

    const problem = truthTableProblem(inputs.length, snifferList.length);
    if (problem) {
      setEvaluationState({ status: "error", message: problem });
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
