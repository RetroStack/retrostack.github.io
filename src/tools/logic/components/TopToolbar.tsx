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
import { ToolbarSeparator } from "@/tools/logic/components/shared/ToolbarSeparator";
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
        <IconButton tooltip="Load Schematic" onClick={onLoadSchematic} tooltipPosition="bottom">
          <LoadFileIcon />
        </IconButton>
        <ExpandableToolButton
          icon={<SaveFileIcon />}
          tooltip="Save"
          tooltipPosition="bottom"
          options={[
            {
              id: "circuit",
              icon: <SaveFileIcon />,
              label: `Save circuit (${formatShortcutHint("Ctrl+S")})`,
              onClick: () => onSaveSchematic?.(),
            },
            {
              id: "snapshot",
              icon: <SaveSnapshotIcon />,
              label: `Save snapshot with state (${formatShortcutHint("Ctrl+Shift+S")})`,
              onClick: () => onSaveSnapshot?.(),
            },
          ]}
        />
      </div>

      <ToolbarSeparator orientation="vertical" />

      {/* Export */}
      <IconButton tooltip="Export" onClick={onExport} tooltipPosition="bottom">
        <ExportIcon />
      </IconButton>
    </div>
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
    backgroundColor: "#1e293b",
    borderBottom: "1px solid #334155",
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
