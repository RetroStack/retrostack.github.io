"use client";

/**
 * Batch pin config row with mixed state support for multi-select
 * Shows multiple toggle options with tri-state for mixed values
 */

import { memo, useCallback } from "react";
import type { DeviceId, PinDirection, PinConfigOptionType } from "@/tools/logic/lib/types";
import { TriStateToggle } from "@/tools/logic/components/property-panel/TriStateToggle";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";

/**
 * Option value with mixed state support
 */
export type BatchOptionValue = boolean | "mixed";

/**
 * Pin config info with mixed state support for batch operations
 */
export type BatchPinConfigInfo = {
  pinName: string;
  direction: PinDirection;
  /** Values for each available option (may be "mixed" if devices differ) */
  optionValues: Record<PinConfigOptionType, BatchOptionValue>;
  /** Which options are available for this pin direction */
  availableOptions: PinConfigOptionType[];
};

export interface BatchPinConfigRowProps {
  pinInfo: BatchPinConfigInfo;
  deviceIds: DeviceId[];
  runtime: UseLogicRuntimeReturn;
}

const styles = {
  pinConfigRow: {
    display: "flex" as const,
    flexDirection: "column" as const,
    padding: "8px 10px",
    backgroundColor: "var(--retro-dark)",
    borderRadius: 6,
    cursor: "pointer",
    transition: "background-color 0.15s ease",
    gap: 8,
  },
  pinHeader: {
    display: "flex" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
  },
  pinName: {
    fontSize: 13,
    color: "var(--text-primary)",
    fontWeight: 500,
  },
  pinDirection: {
    fontSize: 10,
    color: "var(--text-muted)",
    textTransform: "uppercase" as const,
  },
  optionsContainer: {
    display: "flex" as const,
    flexDirection: "column" as const,
    gap: 6,
  },
  optionRow: {
    display: "flex" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
  },
  optionLabel: {
    fontSize: 11,
    color: "var(--text-secondary)",
  },
  mixedIndicator: {
    color: "var(--retro-violet)",
    fontStyle: "italic" as const,
    marginLeft: 4,
  },
};

/** Human-readable labels for pin config options */
const OPTION_LABELS: Record<PinConfigOptionType, string> = {
  inverted: "Inverted",
  openCollector: "Open-Collector",
  terminated: "Terminated",
};

function BatchPinConfigRowComponent({
  pinInfo,
  deviceIds,
  runtime,
}: BatchPinConfigRowProps) {
  const handleToggle = useCallback(
    (option: PinConfigOptionType) => (checked: boolean) => {
      // Apply to all selected devices
      for (const deviceId of deviceIds) {
        runtime.setPinConfigOption(deviceId, pinInfo.pinName, option, checked);
      }
    },
    [runtime, deviceIds, pinInfo.pinName]
  );

  const directionLabel = pinInfo.direction === "bidirectional" ? "bidir" : pinInfo.direction;

  return (
    <div style={styles.pinConfigRow}>
      <div style={styles.pinHeader}>
        <span style={styles.pinName}>{pinInfo.pinName}</span>
        <span style={styles.pinDirection}>{directionLabel}</span>
      </div>
      <div style={styles.optionsContainer}>
        {pinInfo.availableOptions.map((option) => {
          const value = pinInfo.optionValues[option];
          const isMixed = value === "mixed";
          return (
            <div key={option} style={styles.optionRow}>
              <span style={styles.optionLabel}>
                {OPTION_LABELS[option]}
                {isMixed && <span style={styles.mixedIndicator}>(mixed)</span>}
              </span>
              <TriStateToggle
                label={`${pinInfo.pinName} ${OPTION_LABELS[option]}`}
                checked={isMixed ? null : (value as boolean)}
                onChange={handleToggle(option)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const BatchPinConfigRow = memo(BatchPinConfigRowComponent);
BatchPinConfigRow.displayName = "BatchPinConfigRow";
