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

export type SchematicToolbarProps = Record<string, never>;

/**
 * SchematicToolbar component
 */
function SchematicToolbarComponent({}: SchematicToolbarProps) {
  const { mode, setMode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const isRunning = useRuntimeStatus(runtime.status, (s) => s.isRunning);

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
        backgroundColor: "#0f172a",
        borderBottom: "1px solid #334155",
      }}
    >
      {/* Left section: Mode buttons */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {/* Mode selector */}
        <ModeButton
          label="Edit"
          isActive={mode === "edit"}
          onClick={handleSetEdit}
          activeColor="#3b82f6"
        />
        <ModeButton
          label="Run"
          isActive={mode === "run"}
          onClick={handleSetRun}
          activeColor="#22c55e"
          prefix="▶"
        />
        <ModeButton
          label="Debug"
          isActive={mode === "debug"}
          onClick={handleSetDebug}
          activeColor="#eab308"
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
        <span>{getModeLabel(mode, isRunning)}</span>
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
      style={{
        padding: "6px 12px",
        backgroundColor: isActive ? activeColor : "#374151",
        color: isActive ? "#fff" : "#9ca3af",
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
      return "#22c55e";
    case "debug":
      return "#eab308";
    case "edit":
    default:
      return "#3b82f6";
  }
}

/**
 * Get mode status label
 */
function getModeLabel(mode: ComponentMode, isRunning: boolean): string {
  switch (mode) {
    case "run":
      return isRunning ? "Running" : "Paused";
    case "debug":
      return "Debug Mode";
    case "edit":
    default:
      return "Edit Mode";
  }
}

export const SchematicToolbar = memo(SchematicToolbarComponent);
SchematicToolbar.displayName = "SchematicToolbar";
