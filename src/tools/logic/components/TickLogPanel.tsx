"use client";

/**
 * TickLogPanel Component
 *
 * Displays the compute history for debugging.
 * Shows device computes grouped by tick, with details about inputs, outputs, and state changes.
 */

import { memo, useState, useCallback } from "react";
import type { TickLogData, ComputeLogEntry, DeviceId, LogicValue, SignalValue, BusValue } from "@/tools/logic/lib/types";
import { isBusValue } from "@/tools/logic/lib/types";
import { useSchematicMode, useSchematicRuntime, useSchematicSelection, useSchematicDebug } from "@/tools/logic/lib/SchematicContext";
import { formatDeviceIdentifier, formatBusValue } from "@/tools/logic/lib/utils";

/** Clear history icon */
const ClearIcon = () => (
  <svg width="14" height="14" viewBox="0 0 18 18" fill="none">
    <path d="M3 6h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path
      d="M14 6v9a1 1 0 01-1 1H5a1 1 0 01-1-1V6m2-3h6v3H6V3z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Chevron icon for expand/collapse */
const ChevronIcon = ({ expanded }: { expanded: boolean }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    style={{
      transform: expanded ? "rotate(90deg)" : "rotate(0deg)",
      transition: "transform 0.15s ease",
    }}
  >
    <path d="M4 2L8 6L4 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Format a logic value for display
 */
function formatValue(value: SignalValue): string {
  if (isBusValue(value)) {
    return formatBusValue(value);
  }
  if (value === true) return "1";
  if (value === false) return "0";
  if (value === null) return "Z";
  return "X";
}

/**
 * Get color for a signal value (single-bit or bus)
 */
function getValueColor(value: SignalValue): string {
  if (isBusValue(value)) {
    const signals = Object.values(value);
    if (signals.length === 0) return "var(--text-muted)";
    const hasInvalid = signals.some((s) => s === undefined);
    if (hasInvalid) return "var(--status-warn)";
    const hasHigh = signals.some((s) => s === true);
    const hasLow = signals.some((s) => s === false);
    if (hasHigh && hasLow) return "#a855f7"; // Purple for mixed
    if (hasHigh) return "var(--status-ok)";
    if (hasLow) return "var(--status-error)";
    return "var(--text-muted)";
  }
  if (value === true) return "var(--status-ok)";
  if (value === false) return "var(--status-error)";
  if (value === null) return "var(--text-muted)";
  return "var(--status-warn)";
}

/**
 * TickLogPanel component
 */
function TickLogPanelComponent() {
  const { mode } = useSchematicMode();
  const { setSelection } = useSchematicSelection();
  const { tickLogs, clearTickLogs } = useSchematicDebug();
  const [expandedTicks, setExpandedTicks] = useState<Set<number>>(() => new Set());
  // The open groups are kept by tick number, and a log that is cleared may
  // start its numbers again: tick 0 of the next run came up open.
  if (tickLogs.length === 0 && expandedTicks.size > 0) {
    setExpandedTicks(new Set());
  }

  // Toggle tick expansion
  const toggleTick = useCallback((tickNumber: number) => {
    setExpandedTicks((prev) => {
      const next = new Set(prev);
      if (next.has(tickNumber)) {
        next.delete(tickNumber);
      } else {
        next.add(tickNumber);
      }
      return next;
    });
  }, []);

  // Handle device click (select device)
  const handleDeviceClick = useCallback(
    (deviceId: DeviceId) => {
      setSelection({ type: "device", deviceId });
    },
    [setSelection]
  );

  // Only show in debug mode
  if (mode !== "debug") {
    return <div style={styles.empty}>Enter debug mode to view tick logs</div>;
  }

  if (tickLogs.length === 0) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <span style={styles.title}>Tick Log</span>
        </div>
        <div style={styles.empty}>
          No activity yet. Step through ticks to see compute history.
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.title}>Tick Log</span>
        <button onClick={clearTickLogs} title="Clear logs" style={styles.clearButton}>
          <ClearIcon />
        </button>
      </div>

      {/* Tick groups (newest first) */}
      <div style={styles.logList}>
        {tickLogs.map((tickLog) => (
          <TickGroup
            key={tickLog.tickNumber}
            tickLog={tickLog}
            isExpanded={expandedTicks.has(tickLog.tickNumber)}
            onToggle={() => toggleTick(tickLog.tickNumber)}
            onDeviceClick={handleDeviceClick}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * A collapsible tick group
 */
function TickGroup({
  tickLog,
  isExpanded,
  onToggle,
  onDeviceClick,
}: {
  tickLog: TickLogData;
  isExpanded: boolean;
  onToggle: () => void;
  onDeviceClick: (deviceId: DeviceId) => void;
}) {
  return (
    <div style={styles.tickGroup}>
      {/* Tick header */}
      <button onClick={onToggle} style={styles.tickHeader}>
        <ChevronIcon expanded={isExpanded} />
        <span style={styles.tickNumber}>Tick {tickLog.tickNumber}</span>
        <span style={styles.entryCount}>({tickLog.entries.length})</span>
      </button>

      {/* Entries (when expanded) */}
      {isExpanded && (
        <div style={styles.entriesList}>
          {tickLog.entries.map((entry, index) => (
            <LogEntry
              key={index}
              entry={entry}
              onDeviceClick={() => onDeviceClick(entry.deviceId)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * A single compute log entry
 */
function LogEntry({
  entry,
  onDeviceClick,
}: {
  entry: ComputeLogEntry;
  onDeviceClick: () => void;
}) {
  const { runtime } = useSchematicRuntime();
  const inputEntries = Object.entries(entry.inputs);
  const outputEntries = Object.entries(entry.outputs);
  const stateEntries = Object.entries(entry.stateChanges);
  const deviceRef = runtime.getConfig<string>(entry.deviceId, "ref");

  return (
    <div style={styles.entry}>
      {/* Device header */}
      <div style={styles.entryHeader}>
        <button onClick={onDeviceClick} style={styles.deviceButton}>
          {formatDeviceIdentifier(entry.deviceId, deviceRef, entry.deviceType)}
        </button>
        {entry.tickDelay > 0 && (
          <span style={styles.tickDelay}>+{entry.tickDelay}t</span>
        )}
      </div>

      {/* Inputs */}
      {inputEntries.length > 0 && (
        <div style={styles.pinRow}>
          <span style={styles.pinLabel}>IN:</span>
          <div style={styles.pinValues}>
            {inputEntries.map(([pin, value]) => (
              <span key={pin} style={styles.pinValue}>
                <span style={styles.pinName}>{pin}</span>
                <span style={{ color: getValueColor(value) }}>{formatValue(value)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Outputs */}
      {outputEntries.length > 0 && (
        <div style={styles.pinRow}>
          <span style={styles.pinLabel}>OUT:</span>
          <div style={styles.pinValues}>
            {outputEntries.map(([pin, value]) => (
              <span key={pin} style={styles.pinValue}>
                <span style={styles.pinName}>{pin}</span>
                <span style={{ color: getValueColor(value) }}>{formatValue(value)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* State changes */}
      {stateEntries.length > 0 && (
        <div style={styles.stateRow}>
          <span style={styles.pinLabel}>State:</span>
          <div style={styles.stateValues}>
            {stateEntries.map(([key, change]) => (
              <span key={key} style={styles.stateValue}>
                <span style={styles.stateName}>{key}</span>
                <span style={styles.stateChange}>
                  {JSON.stringify(change.before)} → {JSON.stringify(change.after)}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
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
    padding: "8px 0",
    borderBottom: "1px solid var(--border-default)",
    marginBottom: 8,
  },
  title: {
    fontSize: 11,
    fontWeight: 600,
    color: "var(--text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  },
  clearButton: {
    background: "none",
    border: "none",
    color: "var(--text-secondary)",
    cursor: "pointer",
    padding: 4,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 4,
  },
  empty: {
    color: "var(--text-muted)",
    fontSize: 12,
    textAlign: "center" as const,
    padding: 20,
    fontStyle: "italic" as const,
  },
  logList: {
    flex: 1,
    overflow: "auto",
    display: "flex",
    flexDirection: "column" as const,
    gap: 4,
  },
  tickGroup: {
    backgroundColor: "var(--retro-dark)",
    borderRadius: 6,
    overflow: "hidden",
  },
  tickHeader: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    width: "100%",
    padding: "8px 10px",
    background: "none",
    border: "none",
    color: "var(--text-primary)",
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 500,
  },
  tickNumber: {
    fontFamily: "monospace",
  },
  entryCount: {
    color: "var(--text-muted)",
    fontSize: 10,
    marginLeft: "auto",
  },
  entriesList: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 1,
    borderTop: "1px solid var(--surface-secondary)",
  },
  entry: {
    padding: "8px 10px",
    backgroundColor: "var(--surface-secondary)",
    fontSize: 10,
  },
  entryHeader: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  deviceButton: {
    background: "none",
    border: "1px solid var(--retro-cyan)",
    borderRadius: 4,
    color: "var(--retro-cyan)",
    cursor: "pointer",
    padding: "2px 6px",
    fontSize: 10,
    fontFamily: "monospace",
    fontWeight: 600,
  },
  deviceType: {
    color: "var(--text-secondary)",
    fontSize: 10,
  },
  tickDelay: {
    color: "var(--status-warn)",
    fontSize: 9,
    marginLeft: "auto",
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    padding: "1px 4px",
    borderRadius: 3,
  },
  pinRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 2,
  },
  pinLabel: {
    color: "var(--text-muted)",
    fontSize: 9,
    minWidth: 30,
  },
  pinValues: {
    display: "flex",
    flexWrap: "wrap" as const,
    gap: 6,
  },
  pinValue: {
    display: "flex",
    alignItems: "center",
    gap: 3,
    backgroundColor: "var(--retro-dark)",
    padding: "1px 4px",
    borderRadius: 3,
  },
  pinName: {
    color: "var(--text-secondary)",
    fontSize: 9,
  },
  stateRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 4,
    paddingTop: 4,
    borderTop: "1px dashed var(--border-default)",
  },
  stateValues: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 2,
  },
  stateValue: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    fontSize: 9,
  },
  stateName: {
    color: "#a855f7",
  },
  stateChange: {
    color: "var(--text-muted)",
    fontFamily: "monospace",
    fontSize: 8,
  },
};

export const TickLogPanel = memo(TickLogPanelComponent);
TickLogPanel.displayName = "TickLogPanel";
