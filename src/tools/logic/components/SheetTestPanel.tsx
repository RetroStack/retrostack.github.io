"use client";

/**
 * SheetTestPanel Component
 *
 * Panel for testing sheet I/O devices with test scripts.
 * Provides a table for defining input sequences and tracks output changes.
 */

import { memo, useCallback, useMemo } from "react";
import { useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import {
  useSheetTest,
  type TestScriptRow,
  type OutputChangeEntry,
} from "@/tools/logic/hooks/useSheetTest";
import type { SignalValue } from "@/tools/logic/lib/types";
import { formatSignalValue, getSignalValueColor } from "@/tools/logic/lib/utils";

/**
 * Format a signal value for display (wrapper for utils function)
 */
function formatLogicValue(value: SignalValue): string {
  return formatSignalValue(value);
}

/**
 * Get color for a signal value (wrapper for utils function)
 */
function getValueColor(value: SignalValue): string {
  return getSignalValueColor(value);
}

/**
 * SheetTestPanel component
 */
function SheetTestPanelComponent() {
  const { runtime } = useSchematicRuntime();

  const sheetTest = useSheetTest({ runtime: runtime.runtime });

  const {
    sheetInputs,
    sheetOutputs,
    hasSheetInputs,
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
  } = sheetTest;

  // Handle input cell click (toggle value)
  const handleInputToggle = useCallback(
    (rowIndex: number, label: string) => {
      const row = testScript[rowIndex];
      if (!row) return;
      const currentValue = row.inputs[label] ?? false;
      updateTestRow(rowIndex, label, !currentValue);
    },
    [testScript, updateTestRow]
  );

  // Handle tick edit
  const handleTickChange = useCallback(
    (rowIndex: number, e: React.ChangeEvent<HTMLInputElement>) => {
      const value = parseInt(e.target.value, 10);
      if (!isNaN(value)) {
        updateTestRowTick(rowIndex, value);
      }
    },
    [updateTestRowTick]
  );

  if (!hasSheetInputs) {
    return (
      <div style={styles.emptyState}>
        <p>No Sheet Input devices in schematic.</p>
        <p style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>
          Add Sheet Input devices to create test scripts.
        </p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Left section: Test Script Table */}
      <div style={styles.leftSection}>
        <div style={styles.sectionHeader}>
          <span style={styles.sectionTitle}>Test Script</span>
          <button onClick={addTestRow} style={styles.addButton}>
            + Add Row
          </button>
        </div>
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Tick</th>
                {sheetInputs.map((input) => (
                  <th key={input.label} style={styles.th}>
                    {input.label}
                  </th>
                ))}
                <th style={styles.thAction}></th>
              </tr>
            </thead>
            <tbody>
              {testScript.map((row, index) => (
                <TestScriptRowComponent
                  key={index}
                  row={row}
                  rowIndex={index}
                  sheetInputs={sheetInputs}
                  isCurrentTick={row.tick === currentTestTick}
                  onInputToggle={handleInputToggle}
                  onTickChange={handleTickChange}
                  onRemove={removeTestRow}
                />
              ))}
            </tbody>
          </table>
          {testScript.length === 0 && (
            <div style={styles.emptyTable}>
              Click &quot;+ Add Row&quot; to define input sequences
            </div>
          )}
        </div>
      </div>

      {/* Right section: Controls and Output Log */}
      <div style={styles.rightSection}>
        {/* Controls */}
        <div style={styles.controls}>
          <button
            onClick={isRunning ? stopTest : runTest}
            style={{
              ...styles.controlButton,
              ...(isRunning ? styles.stopButton : styles.runButton),
            }}
          >
            {isRunning ? "Stop" : "Run"}
          </button>
          <button
            onClick={stepTest}
            style={styles.controlButton}
            disabled={isRunning}
          >
            Step
          </button>
          <button onClick={resetTest} style={styles.controlButton}>
            Reset
          </button>
          <button onClick={clearAll} style={styles.controlButton}>
            Clear
          </button>
          <span style={styles.tickDisplay}>Tick: {currentTestTick}</span>
        </div>

        {/* Output Log */}
        <div style={styles.sectionHeader}>
          <span style={styles.sectionTitle}>Output Changes</span>
        </div>
        <div style={styles.outputLog}>
          {sheetOutputs.length === 0 ? (
            <div style={styles.emptyLog}>No Sheet Output devices</div>
          ) : outputLog.length === 0 ? (
            <div style={styles.emptyLog}>No changes recorded</div>
          ) : (
            outputLog.map((entry, index) => (
              <OutputLogEntry key={index} entry={entry} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Test script row component
 */
const TestScriptRowComponent = memo(function TestScriptRowComponent({
  row,
  rowIndex,
  sheetInputs,
  isCurrentTick,
  onInputToggle,
  onTickChange,
  onRemove,
}: {
  row: TestScriptRow;
  rowIndex: number;
  sheetInputs: Array<{ deviceId: string; label: string }>;
  isCurrentTick: boolean;
  onInputToggle: (rowIndex: number, label: string) => void;
  onTickChange: (rowIndex: number, e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: (rowIndex: number) => void;
}) {
  return (
    <tr style={isCurrentTick ? styles.currentTickRow : undefined}>
      <td style={styles.td}>
        <input
          type="number"
          value={row.tick}
          onChange={(e) => onTickChange(rowIndex, e)}
          style={styles.tickInput}
          min={0}
        />
      </td>
      {sheetInputs.map((input) => {
        const value = row.inputs[input.label] ?? false;
        return (
          <td key={input.label} style={styles.td}>
            <button
              onClick={() => onInputToggle(rowIndex, input.label)}
              style={{
                ...styles.valueCell,
                backgroundColor: value ? "#22c55e" : "#374151",
              }}
            >
              {value ? "H" : "L"}
            </button>
          </td>
        );
      })}
      <td style={styles.tdAction}>
        <button
          onClick={() => onRemove(rowIndex)}
          style={styles.removeButton}
          title="Remove row"
        >
          x
        </button>
      </td>
    </tr>
  );
});

/**
 * Output log entry component
 */
const OutputLogEntry = memo(function OutputLogEntry({
  entry,
}: {
  entry: OutputChangeEntry;
}) {
  return (
    <div style={styles.logEntry}>
      <span style={styles.logTick}>T{entry.tick}</span>
      <span style={styles.logLabel}>{entry.outputLabel}</span>
      <span style={{ color: getValueColor(entry.oldValue) }}>
        {formatLogicValue(entry.oldValue)}
      </span>
      <span style={styles.logArrow}>&rarr;</span>
      <span style={{ color: getValueColor(entry.newValue) }}>
        {formatLogicValue(entry.newValue)}
      </span>
    </div>
  );
});

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "flex",
    height: "100%",
    overflow: "hidden",
    gap: 12,
    padding: 12,
  },
  leftSection: {
    flex: 2,
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },
  rightSection: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    minWidth: 200,
  },
  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: 600,
    color: "#94a3b8",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  addButton: {
    padding: "4px 8px",
    fontSize: 11,
    backgroundColor: "#3b82f6",
    color: "white",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
  },
  tableWrapper: {
    flex: 1,
    overflow: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 12,
  },
  th: {
    padding: "6px 8px",
    textAlign: "center",
    backgroundColor: "#0f172a",
    color: "#94a3b8",
    fontWeight: 500,
    borderBottom: "1px solid #334155",
  },
  thAction: {
    width: 30,
    padding: "6px 4px",
    backgroundColor: "#0f172a",
    borderBottom: "1px solid #334155",
  },
  td: {
    padding: "4px 8px",
    textAlign: "center",
    borderBottom: "1px solid #1e293b",
  },
  tdAction: {
    padding: "4px",
    textAlign: "center",
    borderBottom: "1px solid #1e293b",
  },
  currentTickRow: {
    backgroundColor: "rgba(59, 130, 246, 0.15)",
  },
  tickInput: {
    width: 50,
    padding: "2px 4px",
    fontSize: 12,
    backgroundColor: "#0f172a",
    color: "#e2e8f0",
    border: "1px solid #334155",
    borderRadius: 4,
    textAlign: "center",
  },
  valueCell: {
    width: 28,
    height: 24,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 11,
    fontWeight: 600,
    color: "white",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
  },
  removeButton: {
    width: 20,
    height: 20,
    padding: 0,
    fontSize: 12,
    color: "#64748b",
    backgroundColor: "transparent",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
  },
  emptyTable: {
    padding: 16,
    textAlign: "center",
    color: "#64748b",
    fontSize: 12,
  },
  controls: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    flexWrap: "wrap",
  },
  controlButton: {
    padding: "6px 12px",
    fontSize: 11,
    backgroundColor: "#334155",
    color: "#e2e8f0",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
  },
  runButton: {
    backgroundColor: "#22c55e",
    color: "white",
  },
  stopButton: {
    backgroundColor: "#ef4444",
    color: "white",
  },
  tickDisplay: {
    marginLeft: "auto",
    fontSize: 11,
    color: "#94a3b8",
  },
  outputLog: {
    flex: 1,
    overflow: "auto",
    backgroundColor: "#0f172a",
    borderRadius: 4,
    padding: 8,
  },
  emptyLog: {
    color: "#64748b",
    fontSize: 11,
    textAlign: "center",
    padding: 16,
  },
  logEntry: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "4px 0",
    fontSize: 11,
    borderBottom: "1px solid #1e293b",
  },
  logTick: {
    color: "#64748b",
    fontFamily: "monospace",
    minWidth: 30,
  },
  logLabel: {
    color: "#e2e8f0",
    fontWeight: 500,
    minWidth: 40,
  },
  logArrow: {
    color: "#64748b",
  },
  emptyState: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
    color: "#94a3b8",
    fontSize: 13,
  },
};

export const SheetTestPanel = memo(SheetTestPanelComponent);
SheetTestPanel.displayName = "SheetTestPanel";
