"use client";

/**
 * Tri-state toggle switch (on/off/mixed)
 * Used for batch editing where selected items have different values.
 */

import { memo } from "react";

export interface TriStateToggleProps {
  /** Current state: true = on, false = off, null = mixed/indeterminate */
  checked: boolean | null;
  onChange: (checked: boolean) => void;
  /** What it switches, for a screen reader: the text beside it is not tied to it */
  label?: string;
}

function TriStateToggleComponent({ checked, onChange, label }: TriStateToggleProps) {
  const isMixed = checked === null;

  return (
    <button
      role="switch"
      aria-checked={isMixed ? "mixed" : checked}
      aria-label={label}
      onClick={() => onChange(isMixed ? true : !checked)}
      style={{
        width: 44,
        height: 24,
        borderRadius: 12,
        backgroundColor: isMixed ? "var(--retro-violet)" : checked ? "var(--status-ok)" : "var(--border-default)",
        border: "none",
        cursor: "pointer",
        position: "relative",
        transition: "background-color 0.2s ease",
        flexShrink: 0,
      }}
      title={isMixed ? "Mixed values - click to set all" : undefined}
    >
      <span
        style={{
          position: "absolute",
          top: 2,
          left: isMixed ? 12 : checked ? 22 : 2,
          width: 20,
          height: 20,
          borderRadius: "50%",
          backgroundColor: "var(--text-primary)",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.3)",
          transition: "left 0.2s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {isMixed && (
          <span style={{ fontSize: 12, color: "var(--retro-violet)", fontWeight: 600 }}>?</span>
        )}
      </span>
    </button>
  );
}

export const TriStateToggle = memo(TriStateToggleComponent);
TriStateToggle.displayName = "TriStateToggle";
