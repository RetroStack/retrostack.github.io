"use client";

/**
 * SchematicToolbar Component
 *
 * Top toolbar for the LogicSchematic view.
 * Contains mode selector and status indicator.
 * Action buttons (Add, Delete, Duplicate) are now in ActionToolbar.
 * Mouse mode buttons (Select/Pan) are now in ActionToolbar.
 * Runtime controls are now in PropertyPanel during run mode.
 */

import { memo, useCallback } from "react";
import type { ComponentMode } from "@/tools/logic/lib/types";
import { useSchematicMode, useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import { useRuntimeStatus } from "@/tools/logic/hooks/useRuntimeStatus";
import { ON_FILL_COLOR } from "@/tools/logic/lib/constants";
import { runtimeStateLabel } from "@/tools/logic/lib/runtime-controls";

export type SchematicToolbarProps = Record<string, never>;

/**
 * SchematicToolbar component
 */
function SchematicToolbarComponent({}: SchematicToolbarProps) {
  const { mode, setMode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const runState = useRuntimeStatus(runtime.status, runtimeStateLabel);

  const handleSetEdit = useCallback(() => {
    setMode("edit");
  }, [setMode]);

  const handleSetRun = useCallback(() => {
    setMode("run");
  }, [setMode]);

  const handleSetDebug = useCallback(() => {
    setMode("debug");
  }, [setMode]);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 8,
        gap: 16,
        backgroundColor: "var(--retro-dark)",
        borderBottom: "1px solid var(--border-default)",
      }}
    >
      {/* Left section: Mode buttons */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {/* Mode selector */}
        <ModeButton
          label="Edit"
          isActive={mode === "edit"}
          onClick={handleSetEdit}
          activeColor="var(--retro-cyan)"
        />
        <ModeButton
          label="Run"
          isActive={mode === "run"}
          onClick={handleSetRun}
          activeColor="var(--status-ok)"
          prefix="▶"
        />
        <ModeButton
          label="Debug"
          isActive={mode === "debug"}
          onClick={handleSetDebug}
          activeColor="var(--status-warn)"
          prefix="⏸"
        />
      </div>

      {/* Right section: Status indicator */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: 12,
          color: getModeColor(mode),
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            backgroundColor: getModeColor(mode),
          }}
        />
        <span>{getModeLabel(mode, runState)}</span>
      </div>
    </div>
  );
}

/**
 * Mode button component
 */
function ModeButton({
  label,
  isActive,
  onClick,
  activeColor,
  prefix,
}: {
  label: string;
  isActive: boolean;
  onClick: () => void;
  activeColor: string;
  prefix?: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={isActive}
      style={{
        padding: "6px 12px",
        backgroundColor: isActive ? activeColor : "var(--border-default)",
        color: isActive ? ON_FILL_COLOR : "var(--text-muted)",
        border: "none",
        borderRadius: 4,
        cursor: "pointer",
        fontSize: 13,
        fontWeight: isActive ? 500 : 400,
        display: "flex",
        alignItems: "center",
        gap: 4,
      }}
    >
      {prefix && <span>{prefix}</span>}
      <span>{label}</span>
    </button>
  );
}

/**
 * Get mode indicator color
 */
function getModeColor(mode: ComponentMode): string {
  switch (mode) {
    case "run":
      return "var(--status-ok)";
    case "debug":
      return "var(--status-warn)";
    case "edit":
    default:
      return "var(--retro-cyan)";
  }
}

/**
 * Get mode status label
 */
function getModeLabel(mode: ComponentMode, runState: "Running" | "Paused"): string {
  switch (mode) {
    case "run":
      return runState;
    case "debug":
      return "Debug Mode";
    case "edit":
    default:
      return "Edit Mode";
  }
}

export const SchematicToolbar = memo(SchematicToolbarComponent);
SchematicToolbar.displayName = "SchematicToolbar";
