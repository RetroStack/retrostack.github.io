"use client";

/**
 * RuntimeControlPanel Component
 *
 * Panel for simulation runtime controls.
 * - Run mode: Automated tick, basic stats, reset button
 * - Debug mode: Step-by-step execution, tick count, queue visualization
 */

import { memo, useState, useCallback, useRef } from "react";
import type { PinName, LogicValue, SignalValue, DeviceId } from "@/tools/logic/lib/types";
import { isBusValue } from "@/tools/logic/lib/types";
import { useSchematicRuntime, useSchematicSelection, useSchematicDebug } from "@/tools/logic/lib/SchematicContext";
import { useRuntimeStatus } from "@/tools/logic/hooks/useRuntimeStatus";
import type { QueueItem } from "@/tools/logic/lib/LogicRuntime";
import { formatDeviceIdentifier } from "@/tools/logic/lib/utils";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";

export interface RuntimeControlPanelProps {
  /** Whether panel starts collapsed */
  initialCollapsed?: boolean;
  /** Display mode - "run" for automated, "debug" for step-by-step */
  mode?: "run" | "debug";
}

/** Clock frequency presets for debug mode (in Hz) */
const FREQUENCY_PRESETS = [
  { label: "0.25 Hz", value: 4000 },
  { label: "0.5 Hz", value: 2000 },
  { label: "1 Hz", value: 1000 },
  { label: "2 Hz", value: 500 },
  { label: "5 Hz", value: 200 },
  { label: "10 Hz", value: 100 },
  { label: "20 Hz", value: 50 },
  { label: "60 Hz", value: 16 },
  { label: "Max", value: 0 },
];

/** Step size presets (number of ticks per step) */
const STEP_SIZE_PRESETS = [
  { label: "1", value: 1 },
  { label: "2", value: 2 },
  { label: "5", value: 5 },
  { label: "10", value: 10 },
  { label: "25", value: 25 },
  { label: "50", value: 50 },
  { label: "100", value: 100 },
];

/**
 * RuntimeControlPanel component
 */
function RuntimeControlPanelComponent({
  initialCollapsed = false,
  mode = "run",
}: RuntimeControlPanelProps) {
  const { runtime } = useSchematicRuntime();
  const { setSelection } = useSchematicSelection();
  const { recordSnifferValues, clearSnifferHistory } = useSchematicDebug();
  // This panel renders the tick, queue and speed figures, so it follows
  // every status change.
  const status = useRuntimeStatus(runtime.status);

  // Handle device click from queue item
  const handleDeviceClick = useCallback(
    (deviceId: DeviceId) => {
      setSelection({ type: "device", deviceId });
    },
    [setSelection],
  );
  const [showAllQueueItems, setShowAllQueueItems] = useState(false);
  const [stepSize, setStepSize] = useState(1);

  // Track queue items from before the last step (to identify newly added items)
  const prevQueueItemsRef = useRef<Set<string>>(new Set());
  const [newItemKeys, setNewItemKeys] = useState<Set<string>>(() => new Set());

  const handleStep = useCallback(() => {
    // Before stepping, record current queue items
    const debugInfo = runtime.getQueueDebugInfo();
    const currentKeys = new Set(debugInfo.items.map((item) => getQueueItemKey(item)));
    prevQueueItemsRef.current = currentKeys;

    // Execute the configured number of steps
    for (let i = 0; i < stepSize; i++) {
      runtime.step();
      // Record sniffer values after each step
      recordSnifferValues();
    }

    // After stepping, identify new items
    const newDebugInfo = runtime.getQueueDebugInfo();
    const newKeys = new Set<string>();
    for (const item of newDebugInfo.items) {
      const key = getQueueItemKey(item);
      if (!prevQueueItemsRef.current.has(key)) {
        newKeys.add(key);
      }
    }
    setNewItemKeys(newKeys);
  }, [runtime, recordSnifferValues, stepSize]);

  const handleReset = useCallback(() => {
    runtime.reset();
    prevQueueItemsRef.current.clear();
    setNewItemKeys(new Set());
    clearSnifferHistory();
  }, [runtime, clearSnifferHistory]);

  // Handle play/pause for debug mode
  const handlePlay = useCallback(() => {
    runtime.setStepMode(false);
    runtime.start();
  }, [runtime]);

  const handlePause = useCallback(() => {
    runtime.stop();
    runtime.setStepMode(true);
  }, [runtime]);

  const handleFrequencyChange = useCallback(
    (value: number) => {
      runtime.setTickInterval(value);
    },
    [runtime],
  );

  const isDebugMode = mode === "debug";
  const isDebugRunning = isDebugMode && status.isRunning && !status.isStepMode;
  const isDebugPaused = isDebugMode && (!status.isRunning || status.isStepMode);

  const statusColor = isDebugMode
    ? isDebugRunning
      ? "var(--status-ok)" // Green for running
      : "var(--status-warn)" // Yellow for paused
    : status.isRunning
      ? "var(--status-ok)" // Green for running
      : "var(--status-error)"; // Red for stopped

  const statusText = isDebugMode ? (isDebugRunning ? "Running" : "Paused") : status.isRunning ? "Running" : "Stopped";

  return (
    <>
      {/* Status Section */}
      <div style={styles.section}>
        <div style={styles.sectionTitle}>Status</div>
        <div style={styles.row}>
          <span style={styles.label}>State</span>
          <span style={{ ...styles.value, display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                backgroundColor: statusColor,
              }}
            />
            {statusText}
          </span>
        </div>
        <div style={styles.row}>
          <span style={styles.label}>Tick</span>
          <span style={styles.value}>{status.tickCount}</span>
        </div>
        <div style={styles.row}>
          <span style={styles.label}>Queue Size</span>
          <span style={styles.value}>{status.queueSize}</span>
        </div>
        {/* Show actual Hz when running */}
        {status.isRunning && (
          <div style={styles.row}>
            <span style={styles.label}>Actual Speed</span>
            <span style={styles.value}>{status.actualHz} Hz</span>
          </div>
        )}
      </div>

      {/* Clock frequency section - debug mode only, when running */}
      {isDebugMode && !isDebugPaused && (
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Clock Speed</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {FREQUENCY_PRESETS.map((preset) => (
              <button
                key={preset.value}
                onClick={() => handleFrequencyChange(preset.value)}
                style={{
                  padding: "4px 8px",
                  fontSize: 11,
                  backgroundColor: status.tickInterval === preset.value ? "var(--retro-cyan)" : "var(--retro-dark)",
                  color: status.tickInterval === preset.value ? "var(--text-primary)" : "var(--text-secondary)",
                  border: "none",
                  borderRadius: 4,
                  cursor: "pointer",
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step Size section - debug mode only, when paused */}
      {isDebugMode && isDebugPaused && (
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Step Size (ticks)</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {STEP_SIZE_PRESETS.map((preset) => (
              <button
                key={preset.value}
                onClick={() => setStepSize(preset.value)}
                style={{
                  padding: "4px 8px",
                  fontSize: 11,
                  backgroundColor: stepSize === preset.value ? "var(--retro-cyan)" : "var(--retro-dark)",
                  color: stepSize === preset.value ? "var(--text-primary)" : "var(--text-secondary)",
                  border: "none",
                  borderRadius: 4,
                  cursor: "pointer",
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Controls Section */}
      <div style={styles.section}>
        <div style={styles.sectionTitle}>Controls</div>
        <div style={{ display: "flex", gap: 8 }}>
          {isDebugMode && (
            <>
              {/* Play/Pause button */}
              {isDebugPaused ? (
                <button onClick={handlePlay} style={styles.primaryButton}>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M3 2L10 6L3 10V2Z" fill="currentColor" />
                  </svg>
                  <span>Play</span>
                </button>
              ) : (
                <button onClick={handlePause} style={styles.primaryButton}>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <rect x="2" y="2" width="3" height="8" fill="currentColor" />
                    <rect x="7" y="2" width="3" height="8" fill="currentColor" />
                  </svg>
                  <span>Pause</span>
                </button>
              )}
              {/* Step button - only enabled when paused */}
              <button
                onClick={handleStep}
                disabled={!isDebugPaused}
                style={{
                  ...styles.secondaryButton,
                  opacity: isDebugPaused ? 1 : 0.5,
                  cursor: isDebugPaused ? "pointer" : "not-allowed",
                }}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                  <path d="M2 2L2 10L5 10L5 2L2 2Z" fill="currentColor" />
                  <path d="M7 6L11 2L11 10L7 6Z" fill="currentColor" />
                </svg>
                <span>Step{stepSize > 1 ? ` ×${stepSize}` : ""}</span>
              </button>
            </>
          )}
          <button onClick={handleReset} style={styles.secondaryButton}>
            <span>↺</span>
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Queue Section - Debug mode only */}
      {isDebugMode && (
        <div style={styles.section}>
          <div
            style={{ ...styles.sectionTitle, display: "flex", justifyContent: "space-between", alignItems: "center" }}
          >
            <span>Queue</span>
            <button
              onClick={() => setShowAllQueueItems(!showAllQueueItems)}
              style={{
                padding: "2px 8px",
                fontSize: 10,
                backgroundColor: showAllQueueItems ? "var(--retro-cyan)" : "var(--retro-dark)",
                color: showAllQueueItems ? "var(--text-primary)" : "var(--text-secondary)",
                border: "none",
                borderRadius: 3,
                cursor: "pointer",
                textTransform: "none",
                fontWeight: 400,
                letterSpacing: "normal",
              }}
            >
              {showAllQueueItems ? "All" : "Current"}
            </button>
          </div>

          {/* Legend */}
          <div style={{ display: "flex", gap: 12, marginBottom: 8, fontSize: 10 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: "var(--status-ok)" }} />
              <span style={{ color: "var(--text-muted)" }}>Current</span>
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: "var(--status-warn)" }} />
              <span style={{ color: "var(--text-muted)" }}>New</span>
            </span>
            {showAllQueueItems && (
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: "var(--text-muted)" }} />
                <span style={{ color: "var(--text-muted)" }}>Pending</span>
              </span>
            )}
          </div>

          {/* Queue items */}
          <QueueVisualization
            runtime={runtime}
            tickCount={status.tickCount}
            showAllItems={showAllQueueItems}
            newItemKeys={newItemKeys}
            onDeviceClick={handleDeviceClick}
          />
        </div>
      )}
    </>
  );
}

/**
 * Generate a unique key for a queue item
 */
function getQueueItemKey(item: QueueItem): string {
  const outputKeys = item.output ? Object.keys(item.output).sort().join(",") : "";
  return `${item.deviceId}-${item.ticks}-${outputKeys}`;
}

/**
 * Format output values for display
 */
function formatOutputs(output?: Record<PinName, SignalValue>): string {
  if (!output) return "-";
  const entries = Object.entries(output);
  if (entries.length === 0) return "-";
  return entries
    .map(([pin, value]) => {
      if (isBusValue(value)) {
        // Format bus value as hex or signal list
        const signals = Object.values(value);
        const allBoolean = signals.every((s) => s === true || s === false);
        if (allBoolean && signals.length <= 16) {
          // Convert to hex
          let binary = "";
          for (const [, v] of Object.entries(value).sort(([a], [b]) => a.localeCompare(b))) {
            binary += v === true ? "1" : "0";
          }
          const decimal = parseInt(binary, 2);
          return `${pin}=0x${decimal.toString(16).toUpperCase()}`;
        }
        return `${pin}=[bus]`;
      }
      const v = value === true ? "1" : value === false ? "0" : value === null ? "Z" : "X";
      return `${pin}=${v}`;
    })
    .join(", ");
}

/**
 * Queue visualization component for debug mode
 */
function QueueVisualization({
  runtime,
  tickCount,
  showAllItems,
  newItemKeys,
  onDeviceClick,
}: {
  runtime: UseLogicRuntimeReturn;
  tickCount: number;
  showAllItems: boolean;
  newItemKeys: Set<string>;
  onDeviceClick: (deviceId: DeviceId) => void;
}) {
  const debugInfo = runtime.getQueueDebugInfo();
  const itemsToShow = showAllItems ? debugInfo.items : debugInfo.currentTickItems;

  if (itemsToShow.length === 0) {
    return (
      <div
        style={{
          fontSize: 11,
          color: "var(--text-muted)",
          textAlign: "center",
          padding: 12,
          backgroundColor: "var(--retro-dark)",
          borderRadius: 4,
        }}
      >
        Queue empty
      </div>
    );
  }

  return (
    <>
      <div style={styles.queueList}>
        {itemsToShow.map((item: QueueItem, index: number) => {
          const itemKey = getQueueItemKey(item);
          const isNew = newItemKeys.has(itemKey);
          const isCurrent = item.ticks <= 1;
          const deviceRef = runtime.getConfig<string>(item.deviceId as DeviceId, "ref");
          const deviceType = runtime.runtime.getDevice(item.deviceId as DeviceId)?.type;

          return (
            <div
              key={`${itemKey}-${index}`}
              onClick={() => onDeviceClick(item.deviceId as DeviceId)}
              style={{
                ...styles.queueItem,
                backgroundColor: isNew ? "rgba(245, 158, 11, 0.15)" : isCurrent ? "rgba(34, 197, 94, 0.1)" : "var(--retro-dark)",
                borderLeft: `2px solid ${isNew ? "var(--status-warn)" : isCurrent ? "var(--status-ok)" : "var(--border-default)"}`,
              }}
            >
              {/* Tick timing indicator */}
              <span
                style={{
                  fontSize: 10,
                  color: isCurrent ? "var(--status-ok)" : "var(--text-muted)",
                  fontFamily: "monospace",
                  minWidth: 40,
                }}
                title={`Scheduled for tick ${tickCount + item.ticks - 1}`}
              >
                {isCurrent ? "Now" : `+${item.ticks - 1}`}
              </span>
              {/* Device ID */}
              <span style={styles.queueDeviceId}>{formatDeviceIdentifier(item.deviceId, deviceRef, deviceType)}</span>
              {/* Outputs */}
              <span style={styles.queueOutputs}>{formatOutputs(item.output)}</span>
            </div>
          );
        })}
      </div>

      {/* Summary */}
      {showAllItems && debugInfo.pendingItems.length > 0 && (
        <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 4, textAlign: "right" }}>
          {debugInfo.currentTickItems.length} current, {debugInfo.pendingItems.length} pending
        </div>
      )}
    </>
  );
}

/** Styles matching TabbedSidePanel/PropertiesContent */
const styles = {
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: "var(--text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    marginBottom: 8,
    paddingBottom: 6,
    borderBottom: "1px solid var(--border-default)",
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 12,
    padding: "4px 0",
  },
  label: {
    color: "var(--text-secondary)",
  },
  value: {
    color: "var(--text-primary)",
    fontFamily: "monospace",
    fontSize: 11,
  },
  primaryButton: {
    flex: 1,
    padding: "8px 12px",
    fontSize: 12,
    backgroundColor: "var(--retro-cyan)",
    color: "var(--text-primary)",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  } as const,
  secondaryButton: {
    flex: 1,
    padding: "8px 12px",
    fontSize: 12,
    backgroundColor: "var(--retro-dark)",
    color: "var(--text-primary)",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  } as const,
  queueList: {
    maxHeight: 150,
    overflowY: "auto" as const,
    display: "flex",
    flexDirection: "column" as const,
    gap: 2,
  },
  queueItem: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 8px",
    borderRadius: 4,
    cursor: "pointer",
  } as const,
  queueDeviceId: {
    fontSize: 11,
    color: "var(--text-primary)",
    fontFamily: "monospace",
    fontWeight: 500,
  },
  queueOutputs: {
    fontSize: 10,
    color: "var(--text-secondary)",
    fontFamily: "monospace",
    flex: 1,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap" as const,
  },
};

export const RuntimeControlPanel = memo(RuntimeControlPanelComponent);
RuntimeControlPanel.displayName = "RuntimeControlPanel";
