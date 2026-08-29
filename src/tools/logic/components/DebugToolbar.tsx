"use client";

/**
 * DebugToolbar Component
 *
 * Right-side vertical toolbar for debug mode.
 * Shows Add Sniffer and Delete Sniffer actions.
 * Sniffers are probe points for monitoring signals like a digital logic analyzer.
 */

import { memo, useState, type ReactNode } from "react";
import { useSchematicMode, useSchematicSelection, useSchematicDebug } from "@/tools/logic/lib/SchematicContext";

export type DebugToolbarProps = Record<string, never>;

/** SVG Icons */
const AddSnifferIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    {/* Oscilloscope/probe icon */}
    <circle cx="9" cy="6" r="3" stroke="currentColor" strokeWidth="1.5" />
    <path d="M9 9V15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M6 15H12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M14 3L15 2M14 6H16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const DeleteSnifferIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <circle cx="9" cy="6" r="3" stroke="currentColor" strokeWidth="1.5" />
    <path d="M9 9V15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M6 15H12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M13 4L16 7M16 4L13 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/**
 * DebugToolbar component
 */
function DebugToolbarComponent({}: DebugToolbarProps) {
  const { mode } = useSchematicMode();
  const { highlightedPin } = useSchematicSelection();
  const { selectedSniffer, removeSniffer, addSniffer } = useSchematicDebug();

  // Only show in debug mode
  if (mode !== "debug") {
    return <div style={{ display: "none" }} />;
  }

  const hasSnifferSelection = selectedSniffer !== null;

  // Can add sniffer when a pin is highlighted
  const canAddSniffer = highlightedPin !== null;

  const handleAddSniffer = () => {
    if (highlightedPin) {
      addSniffer(highlightedPin);
    }
  };

  const handleDeleteSniffer = () => {
    if (selectedSniffer) {
      removeSniffer(selectedSniffer);
    }
  };

  return (
    <div style={toolbarStyles.container}>
      <IconButton
        tooltip={canAddSniffer ? "Add Sniffer" : "Highlight a pin to add sniffer"}
        onClick={handleAddSniffer}
        disabled={!canAddSniffer}
      >
        <AddSnifferIcon />
      </IconButton>
      <IconButton
        tooltip="Delete Sniffer"
        onClick={handleDeleteSniffer}
        disabled={!hasSnifferSelection}
        destructive
      >
        <DeleteSnifferIcon />
      </IconButton>
    </div>
  );
}

/**
 * Icon button with tooltip
 */
function IconButton({
  children,
  tooltip,
  onClick,
  disabled,
  destructive,
}: {
  children: ReactNode;
  tooltip: string;
  onClick?: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={onClick}
        disabled={disabled}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        style={{
          width: 40,
          height: 40,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: disabled
            ? "var(--surface-secondary)"
            : destructive
              ? "var(--status-error)"
              : "var(--border-default)",
          color: disabled
            ? "var(--border-strong)"
            : destructive
              ? "var(--status-error)"
              : "var(--text-primary)",
          border: "none",
          borderRadius: 6,
          cursor: disabled ? "not-allowed" : "pointer",
          opacity: disabled ? 0.5 : 1,
          transition: "background-color 0.15s ease",
        }}
      >
        {children}
      </button>
      {showTooltip && (
        <div style={toolbarStyles.tooltip}>
          {tooltip}
        </div>
      )}
    </div>
  );
}

/** Toolbar styles */
const toolbarStyles = {
  container: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 8,
    padding: 8,
    backgroundColor: "var(--surface-secondary)",
    borderLeft: "1px solid var(--border-default)",
  },
  tooltip: {
    position: "absolute" as const,
    right: "100%",
    top: "50%",
    transform: "translateY(-50%)",
    marginRight: 8,
    padding: "6px 10px",
    backgroundColor: "var(--retro-dark)",
    color: "var(--text-primary)",
    fontSize: 12,
    borderRadius: 4,
    whiteSpace: "nowrap" as const,
    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.3)",
    border: "1px solid var(--border-default)",
    zIndex: 100,
  },
};

export const DebugToolbar = memo(DebugToolbarComponent);
DebugToolbar.displayName = "DebugToolbar";
