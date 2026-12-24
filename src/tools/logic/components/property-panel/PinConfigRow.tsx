"use client";

/**
 * Pin config row with multiple toggle options
 * Shows available options based on pin direction
 */

import { memo, useCallback } from "react";
import type { DeviceId, PinConfigInfo, PinConfigOptionType } from "@/tools/logic/lib/types";
import { ToggleSwitch } from "@/tools/logic/components/property-panel/ToggleSwitch";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";

export interface PinConfigRowProps {
  pinConfig: PinConfigInfo;
  deviceId: DeviceId;
  runtime: UseLogicRuntimeReturn;
  onClick: () => void;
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
};

/** Human-readable labels for pin config options */
const OPTION_LABELS: Record<PinConfigOptionType, string> = {
  inverted: "Inverted",
  openCollector: "Open-Collector",
  terminated: "Terminated",
};

function PinConfigRowComponent({
  pinConfig,
  deviceId,
  runtime,
  onClick,
}: PinConfigRowProps) {
  const handleToggle = useCallback(
    (option: PinConfigOptionType) => (checked: boolean) => {
      // Through the hook, not the runtime under it: the device is run again and the panel redrawn.
      runtime.setPinConfigOption(deviceId, pinConfig.pinName, option, checked);
    },
    [runtime, deviceId, pinConfig.pinName]
  );

  const directionLabel = pinConfig.direction === "bidirectional" ? "bidir" : pinConfig.direction;

  return (
    <div
      style={styles.pinConfigRow}
      onClick={onClick}
      role="button"
      tabIndex={0}
    >
      <div style={styles.pinHeader}>
        <span style={styles.pinName}>{pinConfig.pinName}</span>
        <span style={styles.pinDirection}>{directionLabel}</span>
      </div>
      <div style={styles.optionsContainer}>
        {pinConfig.availableOptions.map((option) => (
          <div key={option} style={styles.optionRow}>
            <span style={styles.optionLabel}>{OPTION_LABELS[option]}</span>
            <ToggleSwitch
              label={`${pinConfig.pinName} ${OPTION_LABELS[option]}`}
              checked={pinConfig.options[option] ?? false}
              onChange={handleToggle(option)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export const PinConfigRow = memo(PinConfigRowComponent);
PinConfigRow.displayName = "PinConfigRow";
