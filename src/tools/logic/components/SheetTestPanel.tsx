"use client";

/**
 * SheetTestPanel Component
 *
 * Panel for testing sheet I/O devices with test scripts.
 * Provides a table for defining input sequences and tracks output changes.
 */

import { memo, useCallback, useContext, useState } from "react";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { ToastContext } from "@/core/components/toast/ToastProvider";
import { useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import { useSheetTest } from "@/tools/logic/hooks/useSheetTest";
import type { OutputChangeEntry, TestScriptRow } from "@/tools/logic/lib/sheet-test";
import type { SignalValue } from "@/tools/logic/lib/types";
import { formatSignalValue, getSignalValueColor } from "@/tools/logic/lib/utils";
import { ON_FILL_COLOR } from "@/tools/logic/lib/constants";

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
  const { runtime, schematicVersion, configVersion } = useSchematicRuntime();
  // Read rather than required: the panel is also mounted where no toasts are.
  const toast = useContext(ToastContext);

  const sheetTest = useSheetTest({ runtime: runtime.runtime, version: `${schematicVersion}|${configVersion}` });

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

  // Clear empties the script, which nothing brings back: it asks first.
  const [confirmingClear, setConfirmingClear] = useState(false);
  const handleClear = useCallback(() => {
    if (testScript.length === 0) clearAll();
    else setConfirmingClear(true);
  }, [testScript.length, clearAll]);
  const handleConfirmClear = useCallback(() => {
    setConfirmingClear(false);
    clearAll();
    toast?.success("Test script cleared.");
  }, [clearAll, toast]);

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
        <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
          Add Sheet Input devices to create test scripts.
        </p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <ConfirmDialog
        isOpen={confirmingClear}
        title="Clear Test Script?"
        message={`The script's ${testScript.length === 1 ? "row" : `${testScript.length} rows`} and the output log will be removed. This cannot be undone.`}
        confirmLabel="Clear Script"
        variant="danger"
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmingClear(false)}
      />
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
          <button onClick={handleClear} style={styles.controlButton}>
            Clear Script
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
          aria-label={`Tick of row ${rowIndex + 1}`}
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
              aria-label={`${input.label}, row ${rowIndex + 1}`}
              aria-pressed={value}
              style={{
                ...styles.valueCell,
                backgroundColor: value ? "var(--status-ok)" : "var(--border-default)",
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
          aria-label={`Remove row ${rowIndex + 1}`}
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
        {formatSignalValue(entry.oldValue)}
      </span>
      <span style={styles.logArrow}>&rarr;</span>
      <span style={{ color: getValueColor(entry.newValue) }}>
        {formatSignalValue(entry.newValue)}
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
    color: "var(--text-secondary)",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  addButton: {
    padding: "4px 8px",
    fontSize: 11,
    backgroundColor: "var(--retro-cyan)",
    color: ON_FILL_COLOR,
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
    backgroundColor: "var(--retro-dark)",
    color: "var(--text-secondary)",
    fontWeight: 500,
    borderBottom: "1px solid var(--border-default)",
  },
  thAction: {
    width: 30,
    padding: "6px 4px",
    backgroundColor: "var(--retro-dark)",
    borderBottom: "1px solid var(--border-default)",
  },
  td: {
    padding: "4px 8px",
    textAlign: "center",
    borderBottom: "1px solid var(--surface-secondary)",
  },
  tdAction: {
    padding: "4px",
    textAlign: "center",
    borderBottom: "1px solid var(--surface-secondary)",
  },
  currentTickRow: {
    backgroundColor: "rgba(59, 130, 246, 0.15)",
  },
  tickInput: {
    width: 50,
    padding: "2px 4px",
    fontSize: 12,
    backgroundColor: "var(--retro-dark)",
    color: "var(--text-primary)",
    border: "1px solid var(--border-default)",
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
    color: "var(--text-muted)",
    backgroundColor: "transparent",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
  },
  emptyTable: {
    padding: 16,
    textAlign: "center",
    color: "var(--text-muted)",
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
    backgroundColor: "var(--border-default)",
    color: "var(--text-primary)",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
  },
  runButton: {
    backgroundColor: "var(--status-ok)",
    color: ON_FILL_COLOR,
  },
  stopButton: {
    backgroundColor: "var(--status-error)",
    color: ON_FILL_COLOR,
  },
  tickDisplay: {
    marginLeft: "auto",
    fontSize: 11,
    color: "var(--text-secondary)",
  },
  outputLog: {
    flex: 1,
    overflow: "auto",
    backgroundColor: "var(--retro-dark)",
    borderRadius: 4,
    padding: 8,
  },
  emptyLog: {
    color: "var(--text-muted)",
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
    borderBottom: "1px solid var(--surface-secondary)",
  },
  logTick: {
    color: "var(--text-muted)",
    fontFamily: "monospace",
    minWidth: 30,
  },
  logLabel: {
    color: "var(--text-primary)",
    fontWeight: 500,
    minWidth: 40,
  },
  logArrow: {
    color: "var(--text-muted)",
  },
  emptyState: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
    color: "var(--text-secondary)",
    fontSize: 13,
  },
};

export const SheetTestPanel = memo(SheetTestPanelComponent);
SheetTestPanel.displayName = "SheetTestPanel";
