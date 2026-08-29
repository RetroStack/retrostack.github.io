"use client";

/**
 * iOS-style toggle switch component
 */

import { memo } from "react";

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleSwitchComponent({ checked, onChange }: ToggleSwitchProps) {
  return (
    <button
      onClick={() => onChange(!checked)}
      style={{
        width: 44,
        height: 24,
        borderRadius: 12,
        backgroundColor: checked ? "var(--status-ok)" : "var(--border-default)",
        border: "none",
        cursor: "pointer",
        position: "relative",
        transition: "background-color 0.2s ease",
        flexShrink: 0,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 2,
          left: checked ? 22 : 2,
          width: 20,
          height: 20,
          borderRadius: "50%",
          backgroundColor: "var(--text-primary)",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.3)",
          transition: "left 0.2s ease",
        }}
      />
    </button>
  );
}

export const ToggleSwitch = memo(ToggleSwitchComponent);
ToggleSwitch.displayName = "ToggleSwitch";
