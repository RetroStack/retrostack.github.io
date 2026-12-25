"use client";

/**
 * TopToolbar Component
 *
 * Horizontal toolbar with file operations and export buttons.
 * Only visible in edit mode.
 */

import { memo } from "react";
import { formatShortcutHint } from "@/core/hooks/useKeyboardShortcuts";
import { useSchematicMode } from "@/tools/logic/lib/SchematicContext";
import { IconButton } from "@/tools/logic/components/shared/IconButton";
import { ExpandableToolButton } from "@/tools/logic/components/shared/ExpandableToolButton";
import { ToolbarSeparator } from "@/core/editor/components/ToolbarSeparator";
import {
  NewFileIcon,
  LoadFileIcon,
  SaveFileIcon,
  SaveSnapshotIcon,
  ExportIcon,
} from "@/tools/logic/components/shared/ToolbarIcons";

export interface TopToolbarProps {
  onNewSchematic?: () => void;
  onLoadSchematic?: () => void;
  /** Save the circuit: devices, wiring and layout, no runtime state. */
  onSaveSchematic?: () => void;
  /** Save a snapshot: the circuit plus every device's state and the tick count. */
  onSaveSnapshot?: () => void;
  onExport?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
}

/**
 * TopToolbar component
 */
function TopToolbarComponent({
  onNewSchematic,
  onLoadSchematic,
  onSaveSchematic,
  onSaveSnapshot,
  onExport,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
}: TopToolbarProps) {
  const { mode } = useSchematicMode();

  // Only show in edit mode
  if (mode !== "edit") {
    return null;
  }

  return (
    <div style={toolbarStyles.container}>
      {/* File Operations */}
      <div style={toolbarStyles.group}>
        <IconButton tooltip="New Schematic" onClick={onNewSchematic} tooltipPosition="bottom">
          <NewFileIcon />
        </IconButton>
        <IconButton tooltip={`Open Schematic (${formatShortcutHint("Ctrl+O")})`} onClick={onLoadSchematic} tooltipPosition="bottom" ariaLabel="Open Schematic">
          <LoadFileIcon />
        </IconButton>
        <ExpandableToolButton
          icon={<SaveFileIcon />}
          tooltip="Download"
          tooltipPosition="bottom"
          options={[
            {
              id: "circuit",
              icon: <SaveFileIcon />,
              label: `Download Circuit (${formatShortcutHint("Ctrl+S")})`,
              onClick: () => onSaveSchematic?.(),
            },
            {
              id: "snapshot",
              icon: <SaveSnapshotIcon />,
              label: `Download Snapshot with State (${formatShortcutHint("Ctrl+Shift+S")})`,
              onClick: () => onSaveSnapshot?.(),
            },
          ]}
        />
      </div>

      <ToolbarSeparator orientation="horizontal" />

      {/* Undo / Redo */}
      <div style={toolbarStyles.group}>
        <IconButton
          tooltip={`Undo (${formatShortcutHint("Ctrl+Z")})`}
          onClick={onUndo}
          disabled={!canUndo}
          tooltipPosition="bottom"
          ariaLabel="Undo"
        >
          <UndoIcon />
        </IconButton>
        <IconButton
          tooltip={`Redo (${formatShortcutHint("Ctrl+Shift+Z")})`}
          onClick={onRedo}
          disabled={!canRedo}
          tooltipPosition="bottom"
          ariaLabel="Redo"
        >
          <RedoIcon />
        </IconButton>
      </div>

      <ToolbarSeparator orientation="horizontal" />

      {/* Export */}
      <IconButton tooltip="Export" onClick={onExport} tooltipPosition="bottom">
        <ExportIcon />
      </IconButton>
    </div>
  );
}

/** Counter-clockwise arrow. */
function UndoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 7v6h6" />
      <path d="M3 13a9 9 0 1 0 3-7.7L3 8" />
    </svg>
  );
}

/** The same arrow, mirrored. */
function RedoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 7v6h-6" />
      <path d="M21 13a9 9 0 1 1-3-7.7L21 8" />
    </svg>
  );
}

/** Toolbar styles */
const toolbarStyles = {
  container: {
    display: "flex",
    flexDirection: "row" as const,
    alignItems: "center",
    gap: 4,
    padding: "4px 8px",
    backgroundColor: "var(--surface-secondary)",
    borderBottom: "1px solid var(--border-default)",
    flexShrink: 0,
  },
  group: {
    display: "flex",
    flexDirection: "row" as const,
    alignItems: "center",
    gap: 4,
  },
};

export const TopToolbar = memo(TopToolbarComponent);
TopToolbar.displayName = "TopToolbar";
