"use client";

/**
 * TruthTablePanel Component
 *
 * Displays the truth table evaluation interface.
 * Shows evaluate button, progress, and results table.
 */

import { memo, useMemo } from "react";
import type { TruthTableResults, TruthTableRow, SignalValue } from "@/tools/logic/lib/types";
import { useSchematicMode, useSchematicRuntime, useSchematicDebug } from "@/tools/logic/lib/SchematicContext";
import { useTruthTableEvaluation } from "@/tools/logic/hooks/useTruthTableEvaluation";
import { formatSignalValue, getSignalValueColor } from "@/tools/logic/lib/utils";
import { ON_FILL_COLOR } from "@/tools/logic/lib/constants";
import { rowStatusText, truthTableProblem } from "@/tools/logic/lib/truth-table";
import { formatCount } from "@/core/lib/utils/formatting";

/**
 * Format a signal value for display (wrapper for utils function)
 */
function formatValue(value: SignalValue): string {
  const result = formatSignalValue(value);
  // Convert format for truth table display (1/0 instead of H/L)
  if (result === "1") return "1";
  if (result === "0") return "0";
  if (result === "Z") return "Z";
  if (result === "?") return "X";
  return result;
}

/**
 * Get color for a signal value (wrapper for utils function)
 */
function getValueColor(value: SignalValue): string {
  return getSignalValueColor(value);
}

/**
 * Get status color
 */
function getStatusColor(status: TruthTableRow["status"]): string {
  switch (status) {
    case "stable":
      return "var(--status-ok)";
    case "oscillating":
      return "var(--status-warn)";
    case "timeout":
      return "var(--status-error)";
  }
}

/**
 * Get status label
 */
function getStatusLabel(status: TruthTableRow["status"]): string {
  switch (status) {
    case "stable":
      return "OK";
    case "oscillating":
      return "OSC";
    case "timeout":
      return "T/O";
  }
}

/**
 * TruthTablePanel component
 */
function TruthTablePanelComponent() {
  const { mode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const { sniffers } = useSchematicDebug();

  const { evaluationState, startEvaluation, cancelEvaluation, getTruthTableInputs } = useTruthTableEvaluation({
    runtime: runtime.runtime,
    sniffers,
    onSetConfig: runtime.setConfig,
  });

  // Get input count for display
  const inputCount = useMemo(() => getTruthTableInputs().length, [getTruthTableInputs]);
  const snifferCount = sniffers.size;
  /** Why this sheet cannot be tabulated, as Evaluate would find: nothing to offer while there is a reason. */
  const problem = truthTableProblem(inputCount, snifferCount);

  // Only show in debug mode
  if (mode !== "debug") {
    return <div style={styles.empty}>Enter debug mode to use truth table evaluation</div>;
  }

  return (
    <div style={styles.container}>
      {/* Header with controls */}
      <div style={styles.header}>
        <div style={styles.headerInfo}>
          <span style={styles.title}>Truth Table</span>
          <span style={styles.stats}>
            {formatCount(inputCount, "input")}, {formatCount(snifferCount, "output")}
          </span>
        </div>

        {evaluationState.status === "running" ? (
          <button onClick={cancelEvaluation} style={styles.cancelButton}>
            Cancel
          </button>
        ) : (
          <button
            onClick={startEvaluation}
            disabled={problem !== null}
            style={{
              ...styles.evaluateButton,
              opacity: problem !== null ? 0.5 : 1,
              cursor: problem !== null ? "not-allowed" : "pointer",
            }}
          >
            Evaluate
          </button>
        )}
      </div>

      {/* Content based on state */}
      {evaluationState.status === "idle" && inputCount === 0 && (
        <div style={styles.empty}>
          Add Truth Table Input devices (A, B, ...) to your schematic to create test inputs.
        </div>
      )}

      {evaluationState.status === "idle" && inputCount > 0 && snifferCount === 0 && (
        <div style={styles.empty}>
          Add sniffers to outputs you want to monitor before evaluating.
        </div>
      )}

      {/* More inputs than a table takes: the limit, where this promised 2^n combinations that Evaluate then refused. */}
      {evaluationState.status === "idle" && inputCount > 0 && snifferCount > 0 && (
        <div style={styles.empty}>
          {problem ?? `Click "Evaluate" to test all ${Math.pow(2, inputCount)} input combinations.`}
        </div>
      )}

      {evaluationState.status === "running" && (
        <div style={styles.progress}>
          <div style={styles.progressBar}>
            <div
              style={{
                ...styles.progressFill,
                width: `${(evaluationState.currentRow / evaluationState.totalRows) * 100}%`,
              }}
            />
          </div>
          <span style={styles.progressText}>
            Evaluating row {evaluationState.currentRow} of {evaluationState.totalRows}...
          </span>
        </div>
      )}

      {evaluationState.status === "error" && (
        <div style={styles.error}>
          {evaluationState.message}
        </div>
      )}

      {evaluationState.status === "complete" && (
        <ResultsTable results={evaluationState.results} />
      )}
    </div>
  );
}

/**
 * Results table component
 */
function ResultsTable({ results }: { results: TruthTableResults }) {
  return (
    <div style={styles.tableContainer}>
      <table style={styles.table}>
        <thead>
          <tr>
            {/* Input headers */}
            {results.inputs.map((label) => (
              <th key={label} style={styles.inputHeader}>
                {label}
              </th>
            ))}
            {/* Separator */}
            <th style={styles.separator}></th>
            {/* Output headers */}
            {results.outputs.map((name) => (
              <th key={name} style={styles.outputHeader} title={name}>
                {name.length > 8 ? name.slice(0, 8) + "..." : name}
              </th>
            ))}
            {/* Status header */}
            <th style={styles.statusHeader}>Status</th>
          </tr>
        </thead>
        <tbody>
          {results.rows.map((row, index) => (
            <tr key={index} style={styles.tableRow}>
              {/* Input values */}
              {results.inputs.map((label) => (
                <td
                  key={label}
                  style={{
                    ...styles.inputCell,
                    color: getValueColor(row.inputs[label]),
                  }}
                >
                  {formatValue(row.inputs[label])}
                </td>
              ))}
              {/* Separator */}
              <td style={styles.separatorCell}></td>
              {/* Output values */}
              {results.outputs.map((name) => (
                <td
                  key={name}
                  style={{
                    ...styles.outputCell,
                    color: getValueColor(row.outputs[name]),
                  }}
                >
                  {formatValue(row.outputs[name])}
                </td>
              ))}
              {/* Status */}
              <td
                style={{
                  ...styles.statusCell,
                  color: getStatusColor(row.status),
                }}
                title={rowStatusText(row)}
              >
                {getStatusLabel(row.status)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    flexDirection: "column" as const,
    height: "100%",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "8px 12px",
    backgroundColor: "var(--retro-dark)",
    borderBottom: "1px solid var(--border-default)",
  },
  headerInfo: {
    display: "flex",
    alignItems: "center",
    gap: 12,
  },
  title: {
    color: "var(--text-primary)",
    fontSize: 13,
    fontWeight: 600,
  },
  stats: {
    color: "var(--text-muted)",
    fontSize: 11,
    backgroundColor: "var(--border-default)",
    padding: "2px 6px",
    borderRadius: 4,
  },
  evaluateButton: {
    backgroundColor: "var(--retro-cyan)",
    color: ON_FILL_COLOR,
    border: "none",
    borderRadius: 4,
    padding: "6px 12px",
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
  },
  cancelButton: {
    backgroundColor: "var(--status-error)",
    color: ON_FILL_COLOR,
    border: "none",
    borderRadius: 4,
    padding: "6px 12px",
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
  },
  empty: {
    color: "var(--text-muted)",
    fontSize: 12,
    textAlign: "center" as const,
    padding: 20,
    fontStyle: "italic" as const,
  },
  progress: {
    padding: 20,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: 8,
  },
  progressBar: {
    width: "100%",
    maxWidth: 300,
    height: 8,
    backgroundColor: "var(--border-default)",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "var(--retro-cyan)",
    transition: "width 0.1s ease",
  },
  progressText: {
    color: "var(--text-secondary)",
    fontSize: 11,
  },
  error: {
    color: "var(--status-error)",
    fontSize: 12,
    textAlign: "center" as const,
    padding: 20,
  },
  tableContainer: {
    flex: 1,
    overflow: "auto",
    padding: "8px 12px",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
    fontSize: 11,
    fontFamily: "monospace",
  },
  inputHeader: {
    padding: "6px 8px",
    textAlign: "center" as const,
    color: "var(--retro-cyan)",
    fontWeight: 600,
    borderBottom: "2px solid var(--border-default)",
    backgroundColor: "var(--retro-dark)",
    position: "sticky" as const,
    top: 0,
  },
  outputHeader: {
    padding: "6px 8px",
    textAlign: "center" as const,
    color: "var(--status-ok)",
    fontWeight: 600,
    borderBottom: "2px solid var(--border-default)",
    backgroundColor: "var(--retro-dark)",
    position: "sticky" as const,
    top: 0,
    maxWidth: 80,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap" as const,
  },
  separator: {
    width: 16,
    borderBottom: "2px solid var(--border-default)",
    backgroundColor: "var(--retro-dark)",
    position: "sticky" as const,
    top: 0,
  },
  statusHeader: {
    padding: "6px 8px",
    textAlign: "center" as const,
    color: "var(--text-muted)",
    fontWeight: 600,
    borderBottom: "2px solid var(--border-default)",
    backgroundColor: "var(--retro-dark)",
    position: "sticky" as const,
    top: 0,
  },
  tableRow: {
    backgroundColor: "var(--surface-secondary)",
  },
  inputCell: {
    padding: "6px 8px",
    textAlign: "center" as const,
    borderBottom: "1px solid var(--border-default)",
    fontWeight: 500,
  },
  outputCell: {
    padding: "6px 8px",
    textAlign: "center" as const,
    borderBottom: "1px solid var(--border-default)",
    fontWeight: 500,
  },
  separatorCell: {
    borderBottom: "1px solid var(--border-default)",
    borderLeft: "2px solid var(--border-strong)",
  },
  statusCell: {
    padding: "6px 8px",
    textAlign: "center" as const,
    borderBottom: "1px solid var(--border-default)",
    fontSize: 9,
    fontWeight: 600,
  },
};

export const TruthTablePanel = memo(TruthTablePanelComponent);
TruthTablePanel.displayName = "TruthTablePanel";
