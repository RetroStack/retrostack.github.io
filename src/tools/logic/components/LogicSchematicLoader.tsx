"use client";

/**
 * LogicSchematicLoader - Wrapper component that loads schematic from JSON string
 *
 * Parses a stringified JSON schematic definition and renders LogicSchematic.
 * Handles parsing errors gracefully with error display.
 */

import { useMemo } from "react";
import { LogicSchematic, type SchematicAgentTools } from "@/tools/logic/components/LogicSchematic";
import type { ComponentMode } from "@/tools/logic/lib/types";
import { parseSchematicJson } from "@/tools/logic/lib/schematic-parser";

export interface LogicSchematicLoaderProps {
  /** Stringified JSON of the schematic definition */
  schematicJson: string;
  /** Simulation tick interval in milliseconds (default: 16ms ~60fps) */
  tickInterval?: number;
  /** Container width - use number for pixels, "100%" for fill (default: 800) */
  width?: number | "100%";
  /** Container height - use number for pixels, "100%" for fill (default: 600) */
  height?: number | "100%";
  /** Initial mode (default: "edit") */
  initialMode?: ComponentMode;
  /** Which agent tools to serve (default: none) */
  agentTools?: SchematicAgentTools;
}

/**
 * LogicSchematicLoader component
 *
 * Parses a JSON string and renders the LogicSchematic component.
 * Displays an error message if parsing fails.
 */
export function LogicSchematicLoader({
  schematicJson,
  tickInterval,
  width = 800,
  height = 600,
  initialMode,
  agentTools,
}: LogicSchematicLoaderProps) {
  // Parse the JSON
  const parseResult = useMemo(() => parseSchematicJson(schematicJson), [schematicJson]);

  // Determine if we're in fill mode (100%)
  const isFillWidth = width === "100%";
  const isFillHeight = height === "100%";

  const containerStyle: React.CSSProperties = {
    width: isFillWidth ? "100%" : width,
    height: isFillHeight ? "100%" : height,
    // When using 100% dimensions, ensure proper flex behavior
    ...(isFillWidth || isFillHeight
      ? { display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }
      : {}),
  };

  // Render error state
  if (!parseResult.success) {
    return (
      <div
        className="logic-schematic-error"
        style={{
          ...containerStyle,
          backgroundColor: "var(--surface-secondary)",
          borderRadius: 4,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--status-error)",
          padding: 20,
          boxSizing: "border-box",
        }}
      >
        <div style={{ fontSize: 16, fontWeight: "bold", marginBottom: 8 }}>Schematic Parse Error</div>
        <div style={{ fontSize: 14, color: "var(--status-error)", textAlign: "center" }}>{parseResult.error}</div>
      </div>
    );
  }

  // Render the schematic (wrapped in a container with specified dimensions)
  return (
    <div style={containerStyle}>
      <LogicSchematic
        schematicData={parseResult.data}
        tickInterval={tickInterval}
        initialMode={initialMode}
        agentTools={agentTools}
      />
    </div>
  );
}
