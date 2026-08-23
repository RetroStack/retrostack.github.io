"use client";

/**
 * LogicSchematicViewer - Minimal run-mode viewer component
 *
 * Provides a lightweight interactive view with:
 * - Run mode (simulation active with interactive inputs)
 * - Optional zoom controls
 * - No editing capabilities, no sidebar, no toolbar
 *
 * Use this component for:
 * - Embedding interactive schematics
 * - Showcase demos with working simulation
 *
 * For static previews without simulation, use SchematicPreview instead.
 */

import type { SchematicData } from "@/tools/logic/lib/types";
import { SchematicProvider } from "@/tools/logic/lib/SchematicContext";
import { SchematicCanvas } from "@/tools/logic/components/SchematicCanvas";

export interface LogicSchematicViewerProps {
  /** Schematic data to display */
  schematicData: SchematicData;
  /** Whether to show zoom controls (default: true) */
  showZoomControls?: boolean;
  /** Simulation tick interval in milliseconds (default: 16ms ~60fps) */
  tickInterval?: number;
}

/**
 * LogicSchematicViewer component
 *
 * Minimal viewer for embedding schematics in run mode with interactive simulation.
 */
export function LogicSchematicViewer({
  schematicData,
  showZoomControls = true,
  tickInterval = 16,
}: LogicSchematicViewerProps) {
  return (
    <SchematicProvider
      schematicData={schematicData}
      options={{ initialMode: "run", tickInterval }}
    >
      <div
        className="logic-schematic-viewer"
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#0f172a",
        }}
      >
        <SchematicCanvas showZoomControls={showZoomControls} />
      </div>
    </SchematicProvider>
  );
}
