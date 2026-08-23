"use client";

/**
 * HeadlessRunnerPanel Component
 *
 * Panel for manually testing schematics using the HeadlessLogicRuntime.
 * Provides controls for setting inputs, running simulation, and viewing outputs.
 */

import { memo, useState, useCallback, useMemo } from "react";
import { useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import { useRuntimeStatus } from "@/tools/logic/hooks/useRuntimeStatus";
import type { SignalValue } from "@/tools/logic/lib/types";
import { formatSignalValue, getSignalValueColor } from "@/tools/logic/lib/utils";

interface OutputLogEntry {
  tick: number;
  label: string;
  oldValue: SignalValue;
  newValue: SignalValue;
}

/**
 * HeadlessRunnerPanel component
 */
function HeadlessRunnerPanelComponent() {
  const { runtime } = useSchematicRuntime();
  const logicRuntime = runtime.runtime;

  // Get sheet inputs and outputs
  const sheetInputs = useMemo(
    () => logicRuntime.getSheetInputDevices(),
    [logicRuntime]
  );
  const sheetOutputs = useMemo(
    () => logicRuntime.getSheetOutputDevices(),
    [logicRuntime]
  );

  // State for input values
  const [inputValues, setInputValues] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const input of sheetInputs) {
      initial[input.label] = false;
    }
    return initial;
  });

  // State for output log
  const [outputLog, setOutputLog] = useState<OutputLogEntry[]>([]);

  // State for previous output values (to detect changes)
  const [prevOutputValues, setPrevOutputValues] = useState<Record<string, SignalValue>>({});

  // Current tick count of this panel's own stepping, which drives the
  // runtime directly and so bypasses the shared status store
  const [tickCount, setTickCount] = useState(0);
  // Ticks run by the shared simulation loop move the outputs too
  const sharedTickCount = useRuntimeStatus(runtime.status, (s) => s.tickCount);

  // Get current output values
  const outputValues = useMemo(() => {
    const values: Record<string, SignalValue> = {};
    for (const output of sheetOutputs) {
      values[output.label] = logicRuntime.getSheetOutputValue(output.deviceId);
    }
    return values;
  }, [logicRuntime, sheetOutputs, tickCount, sharedTickCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Check for output changes and log them
  const checkAndLogOutputChanges = useCallback(() => {
    const currentTick = logicRuntime.getTickCount();
    const newEntries: OutputLogEntry[] = [];

    for (const output of sheetOutputs) {
      const newValue = logicRuntime.getSheetOutputValue(output.deviceId);
      const oldValue = prevOutputValues[output.label];

      if (!signalValuesEqual(oldValue, newValue)) {
        newEntries.push({
          tick: currentTick,
          label: output.label,
          oldValue,
          newValue,
        });
      }
    }

    if (newEntries.length > 0) {
      setOutputLog((prev) => [...prev, ...newEntries]);
      const newPrevValues: Record<string, SignalValue> = {};
      for (const output of sheetOutputs) {
        newPrevValues[output.label] = logicRuntime.getSheetOutputValue(output.deviceId);
      }
      setPrevOutputValues(newPrevValues);
    }
  }, [logicRuntime, sheetOutputs, prevOutputValues]);

  // Handle input toggle
  const handleInputToggle = useCallback(
    (label: string) => {
      const newValue = !inputValues[label];
      setInputValues((prev) => ({ ...prev, [label]: newValue }));

      // Find the device and set its value
      const inputDevice = sheetInputs.find((i) => i.label === label);
      if (inputDevice) {
        logicRuntime.setSheetInputValue(inputDevice.deviceId, newValue);
      }
    },
    [inputValues, sheetInputs, logicRuntime]
  );

  // Handle step (single tick)
  const handleStep = useCallback(() => {
    logicRuntime.loop();
    setTickCount(logicRuntime.getTickCount());
    checkAndLogOutputChanges();
  }, [logicRuntime, checkAndLogOutputChanges]);

  // Handle run (multiple ticks)
  const handleRun = useCallback(
    (ticks: number) => {
      for (let i = 0; i < ticks; i++) {
        logicRuntime.loop();
      }
      setTickCount(logicRuntime.getTickCount());
      checkAndLogOutputChanges();
    },
    [logicRuntime, checkAndLogOutputChanges]
  );

  // Handle reset
  const handleReset = useCallback(() => {
    logicRuntime.reset();
    setTickCount(0);
    setOutputLog([]);
    setPrevOutputValues({});
    setInputValues(() => {
      const initial: Record<string, boolean> = {};
      for (const input of sheetInputs) {
        initial[input.label] = false;
      }
      return initial;
    });
  }, [logicRuntime, sheetInputs]);

  // Handle clear log
  const handleClearLog = useCallback(() => {
    setOutputLog([]);
  }, []);

  const hasSheetIO = sheetInputs.length > 0 || sheetOutputs.length > 0;

  if (!hasSheetIO) {
    return (
      <div style={styles.emptyState}>
        <p>No Sheet I/O devices in schematic.</p>
        <p style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>
          Add Sheet Input and Sheet Output devices to use the headless runner.
        </p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Left section: Info and Inputs */}
      <div style={styles.leftSection}>
        {/* Schematic Info */}
        <div style={styles.infoSection}>
          <div style={styles.sectionTitle}>Schematic Info</div>
          <div style={styles.infoGrid}>
            <span style={styles.infoLabel}>Devices:</span>
            <span style={styles.infoValue}>{logicRuntime.getAllDevices().length}</span>
            <span style={styles.infoLabel}>Connections:</span>
            <span style={styles.infoValue}>{logicRuntime.getConnections().length}</span>
            <span style={styles.infoLabel}>Inputs:</span>
            <span style={styles.infoValue}>{sheetInputs.length}</span>
            <span style={styles.infoLabel}>Outputs:</span>
            <span style={styles.infoValue}>{sheetOutputs.length}</span>
          </div>
        </div>

        {/* Inputs */}
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Inputs</div>
          <div style={styles.ioGrid}>
            {sheetInputs.map((input) => (
              <div key={input.label} style={styles.ioRow}>
                <span style={styles.ioLabel}>{input.label}</span>
                <button
                  onClick={() => handleInputToggle(input.label)}
                  style={{
                    ...styles.valueButton,
                    backgroundColor: inputValues[input.label] ? "#22c55e" : "#374151",
                  }}
                >
                  {inputValues[input.label] ? "H" : "L"}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Outputs */}
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Outputs</div>
          <div style={styles.ioGrid}>
            {sheetOutputs.map((output) => {
              const value = outputValues[output.label];
              return (
                <div key={output.label} style={styles.ioRow}>
                  <span style={styles.ioLabel}>{output.label}</span>
                  <span
                    style={{
                      ...styles.outputValue,
                      color: getSignalValueColor(value),
                    }}
                  >
                    {formatSignalValue(value)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right section: Controls and Log */}
      <div style={styles.rightSection}>
        {/* Controls */}
        <div style={styles.controls}>
          <button onClick={handleStep} style={styles.controlButton}>
            Step
          </button>
          <button onClick={() => handleRun(10)} style={styles.controlButton}>
            Run 10
          </button>
          <button onClick={() => handleRun(100)} style={styles.controlButton}>
            Run 100
          </button>
          <button onClick={handleReset} style={styles.resetButton}>
            Reset
          </button>
          <span style={styles.tickDisplay}>Tick: {tickCount}</span>
        </div>

        {/* Output Log */}
        <div style={styles.logSection}>
          <div style={styles.logHeader}>
            <span style={styles.sectionTitle}>Output Changes</span>
            <button onClick={handleClearLog} style={styles.clearButton}>
              Clear
            </button>
          </div>
          <div style={styles.logContainer}>
            {outputLog.length === 0 ? (
              <div style={styles.emptyLog}>No changes recorded</div>
            ) : (
              outputLog.map((entry, index) => (
                <div key={index} style={styles.logEntry}>
                  <span style={styles.logTick}>T{entry.tick}</span>
                  <span style={styles.logLabel}>{entry.label}</span>
                  <span style={{ color: getSignalValueColor(entry.oldValue) }}>
                    {formatSignalValue(entry.oldValue)}
                  </span>
                  <span style={styles.logArrow}>&rarr;</span>
                  <span style={{ color: getSignalValueColor(entry.newValue) }}>
                    {formatSignalValue(entry.newValue)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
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

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "flex",
    height: "100%",
    overflow: "hidden",
    gap: 12,
    padding: 12,
  },
  leftSection: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: 12,
    minWidth: 0,
  },
  rightSection: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    minWidth: 200,
  },
  infoSection: {
    backgroundColor: "#0f172a",
    borderRadius: 4,
    padding: 8,
  },
  infoGrid: {
    display: "grid",
    gridTemplateColumns: "auto auto",
    gap: "4px 12px",
    fontSize: 11,
  },
  infoLabel: {
    color: "#64748b",
  },
  infoValue: {
    color: "#e2e8f0",
    fontWeight: 500,
  },
  section: {
    backgroundColor: "#0f172a",
    borderRadius: 4,
    padding: 8,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: "#94a3b8",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    marginBottom: 8,
  },
  ioGrid: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  ioRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ioLabel: {
    fontSize: 12,
    color: "#e2e8f0",
    fontWeight: 500,
  },
  valueButton: {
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
  outputValue: {
    fontSize: 12,
    fontWeight: 600,
    fontFamily: "monospace",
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
  resetButton: {
    padding: "6px 12px",
    fontSize: 11,
    backgroundColor: "#7c3aed",
    color: "white",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
  },
  tickDisplay: {
    marginLeft: "auto",
    fontSize: 11,
    color: "#94a3b8",
    fontFamily: "monospace",
  },
  logSection: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
  },
  logHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  clearButton: {
    padding: "2px 8px",
    fontSize: 10,
    backgroundColor: "#334155",
    color: "#94a3b8",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
  },
  logContainer: {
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

export const HeadlessRunnerPanel = memo(HeadlessRunnerPanelComponent);
HeadlessRunnerPanel.displayName = "HeadlessRunnerPanel";
