"use client";

/**
 * PropertyPanel Component
 *
 * Side panel for viewing and editing properties of selected items.
 * Shows device properties, pin configurations (with iOS-style toggles),
 * and wire info. Organized into clear collapsible sections.
 * In run mode, shows RuntimeControlPanel instead of properties.
 */

import { memo, useCallback } from "react";
import type { CompositePin } from "@/tools/logic/lib/types";
import { useSchematicMode, useSchematicRuntime, useSchematicDocument, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import { RuntimeControlPanel } from "@/tools/logic/components/RuntimeControlPanel";
import { NOTHING_SELECTED } from "@/tools/logic/lib/notices";
import { DeviceProperties } from "@/tools/logic/components/property-panel/DeviceProperties";
import { MultiDeviceProperties } from "@/tools/logic/components/property-panel/MultiDeviceProperties";
import { WireProperties } from "@/tools/logic/components/property-panel/WireProperties";
import { DecorationProperties } from "@/tools/logic/components/property-panel/DecorationProperties";

export interface PropertyPanelProps {
  onPinHighlight?: (pin: CompositePin | null) => void;
}

/** Panel styles */
const panelStyles = {
  container: {
    width: 260,
    backgroundColor: "var(--surface-secondary)",
    borderRight: "1px solid var(--border-default)",
    display: "flex" as const,
    flexDirection: "column" as const,
    overflow: "hidden",
  },
  header: {
    padding: "12px 16px",
    fontSize: 14,
    fontWeight: 600,
    color: "var(--text-primary)",
    borderBottom: "1px solid var(--border-default)",
  },
  content: {
    flex: 1,
    padding: 16,
    overflowY: "auto" as const,
  },
  empty: {
    padding: 16,
    color: "var(--text-muted)",
    fontSize: 13,
    textAlign: "center" as const,
  },
};

/**
 * PropertyPanel component
 */
function PropertyPanelComponent({ onPinHighlight }: PropertyPanelProps) {
  const { mode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const { wires, positions } = useSchematicDocument();
  const { selection, setHighlightedPin } = useSchematicSelection();

  const handlePinClick = useCallback(
    (pin: CompositePin) => {
      setHighlightedPin(pin);
      onPinHighlight?.(pin);
    },
    [setHighlightedPin, onPinHighlight]
  );

  // In run or debug mode, show RuntimeControlPanel instead of properties
  if (mode === "run" || mode === "debug") {
    const headerTitle = mode === "debug" ? "Debug" : "Runtime";
    return (
      <div style={panelStyles.container}>
        <div style={panelStyles.header}>{headerTitle}</div>
        <div style={panelStyles.content}>
          <RuntimeControlPanel initialCollapsed={false} mode={mode} />
        </div>
      </div>
    );
  }

  if (!selection) {
    return (
      <div style={panelStyles.container}>
        <div style={panelStyles.header}>Properties</div>
        <div style={panelStyles.empty}>{NOTHING_SELECTED}</div>
      </div>
    );
  }

  return (
    <div style={panelStyles.container}>
      <div style={panelStyles.header}>Properties</div>
      <div style={panelStyles.content}>
        {selection.type === "device" && (
          <DeviceProperties
            deviceId={selection.deviceId}
            mode={mode}
            runtime={runtime}
            positions={positions}
            onPinClick={handlePinClick}
          />
        )}
        {selection.type === "multi" && selection.deviceIds.length > 0 && (
          <MultiDeviceProperties
            deviceIds={selection.deviceIds}
            mode={mode}
            runtime={runtime}
          />
        )}
        {selection.type === "wire" && (
          <WireProperties wireId={selection.wireId} wires={wires} />
        )}
        {selection.type === "decoration" && (
          <DecorationProperties decorationId={selection.decorationId} />
        )}
      </div>
    </div>
  );
}

export const PropertyPanel = memo(PropertyPanelComponent);
PropertyPanel.displayName = "PropertyPanel";
