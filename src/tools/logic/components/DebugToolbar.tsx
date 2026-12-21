"use client";

/**
 * DebugToolbar Component
 *
 * Right-side vertical toolbar for debug mode.
 * Shows Add Sniffer and Delete Sniffer actions.
 * Sniffers are probe points for monitoring signals like a digital logic analyzer.
 */

import { memo } from "react";
import { IconButton } from "@/tools/logic/components/shared/IconButton";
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
      {/* The shared button, sized as this toolbar always was; a disabled one still says what it is waiting for. */}
      <IconButton
        tooltip={canAddSniffer ? "Add Sniffer" : "Highlight a pin to add sniffer"}
        onClick={handleAddSniffer}
        disabled={!canAddSniffer}
        tooltipWhenDisabled
        size={40}
      >
        <AddSnifferIcon />
      </IconButton>
      <IconButton
        tooltip="Delete Sniffer"
        onClick={handleDeleteSniffer}
        disabled={!hasSnifferSelection}
        tooltipWhenDisabled
        destructive
        size={40}
      >
        <DeleteSnifferIcon />
      </IconButton>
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
};

export const DebugToolbar = memo(DebugToolbarComponent);
DebugToolbar.displayName = "DebugToolbar";
