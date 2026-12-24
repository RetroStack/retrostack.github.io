"use client";

/**
 * ShowcaseSchematicViewer - Renders a single device showcase schematic
 *
 * Displays the schematic title, description, and an interactive simulation.
 */

import { LogicSchematicLoader } from "@/tools/logic/components/LogicSchematicLoader";
import type { ShowcaseSchematic } from "@/tools/logic/lib/devices/device-definition";

export interface ShowcaseSchematicViewerProps {
  /** The showcase schematic to display */
  showcase: ShowcaseSchematic;
  /** Device type key for identification */
  deviceType: string;
  /** Hide the header (title/description) - useful when shown in full-page view */
  hideHeader?: boolean;
  /** Serve the demo's simulation tools to agents (the Device Showcase page; default: false) */
  agentTools?: boolean;
}

/**
 * ShowcaseSchematicViewer component
 *
 * Renders a showcase schematic with its title, description, and interactive simulation.
 */
export function ShowcaseSchematicViewer({ showcase, deviceType, hideHeader, agentTools }: ShowcaseSchematicViewerProps) {
  const schematicJson = JSON.stringify(showcase.schematic);

  return (
    <div
      style={{
        backgroundColor: "var(--surface-secondary)",
        borderRadius: hideHeader ? 0 : 8,
        overflow: "hidden",
        border: hideHeader ? "none" : "1px solid var(--border-default)",
        height: hideHeader ? "100%" : "auto",
        display: hideHeader ? "flex" : "block",
        flexDirection: "column",
      }}
    >
      {/* Header - only shown when not in full-page mode */}
      {!hideHeader && (
        <div
          style={{
            padding: "12px 16px",
            borderBottom: "1px solid var(--border-default)",
            backgroundColor: "var(--retro-dark)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 4,
            }}
          >
            <span
              style={{
                fontSize: 12,
                color: "var(--text-muted)",
                fontFamily: "monospace",
                backgroundColor: "var(--surface-secondary)",
                padding: "2px 6px",
                borderRadius: 4,
              }}
            >
              {deviceType}
            </span>
            <h3
              style={{
                margin: 0,
                fontSize: 14,
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              {showcase.title}
            </h3>
          </div>
          <p
            style={{
              margin: 0,
              fontSize: 12,
              color: "var(--text-muted)",
              lineHeight: 1.4,
            }}
          >
            {showcase.description}
          </p>
        </div>
      )}

      {/* Schematic */}
      <div style={{ padding: hideHeader ? 0 : 8, flex: hideHeader ? 1 : "none", minHeight: 0 }}>
        {/*
          The catalogue opens its demos running, not in edit mode.

          Two reasons. The captions describe a running circuit - "Both inputs are
          connected to VCC, so the LED lights" - and in edit mode the LED is dark,
          so the page contradicted itself until the reader thought to press Run.
          And edit mode exposed the file toolbar: clicking New Schematic emptied
          the demo (4 devices to 0), recoverable only by re-picking the device
          from the dropdown, on a page nobody expects to be able to break.
        */}
        <LogicSchematicLoader
          schematicJson={schematicJson}
          width={hideHeader ? "100%" : showcase.width}
          height={hideHeader ? "100%" : showcase.height}
          initialMode="run"
          agentTools={agentTools ? "demo" : undefined}
        />
      </div>
    </div>
  );
}
