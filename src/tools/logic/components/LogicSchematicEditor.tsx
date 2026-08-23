"use client";

/**
 * LogicSchematicEditor - Full-featured editor with mode toggles and sidebar
 *
 * Provides the complete editing experience with:
 * - Mode switching (Edit/Run/View)
 * - Toolbar with actions (Add, Delete, Duplicate)
 * - Collapsible property panel sidebar
 * - Device catalog modal
 * - Keyboard shortcuts
 *
 * Use this component when you need the full editing UI.
 * For embedding or minimal views, use LogicSchematicViewer.
 */

import { useState, useCallback, useEffect } from "react";
import type { ComponentMode, SchematicData } from "@/tools/logic/lib/types";
import { SchematicProvider, useSchematicMode, useSchematicSelection, useSchematicInteraction, useSchematicActions } from "@/tools/logic/lib/SchematicContext";
import { SchematicToolbar } from "@/tools/logic/components/SchematicToolbar";
import { SchematicCanvas } from "@/tools/logic/components/SchematicCanvas";
import { DeviceCatalogModal } from "@/tools/logic/components/DeviceCatalogModal";
import { PropertyPanel } from "@/tools/logic/components/PropertyPanel";
import { CollapsibleSidebar } from "@/tools/logic/components/CollapsibleSidebar";
import { ActionToolbar } from "@/tools/logic/components/ActionToolbar";

export interface LogicSchematicEditorProps {
  /** Schematic data for initialization */
  schematicData: SchematicData;
  /** Simulation tick interval in milliseconds (default: 16ms ~60fps) */
  tickInterval?: number;
  /** Initial mode (default: "edit") */
  initialMode?: ComponentMode;
  /** Callback when mode changes */
  onModeChange?: (mode: ComponentMode) => void;
  /** Callback when schematic data changes */
  onSchematicChange?: (data: SchematicData) => void;
  /** Whether to show the toolbar (default: true) */
  showToolbar?: boolean;
  /** Whether to show the sidebar (default: true) */
  showSidebar?: boolean;
}

/**
 * LogicSchematicEditor component
 *
 * The main entry point for the complete logic schematic editor.
 * Wraps everything in a SchematicProvider for state management.
 */
export function LogicSchematicEditor({
  schematicData,
  tickInterval = 16,
  initialMode = "edit",
  onModeChange,
  onSchematicChange,
  showToolbar = true,
  showSidebar = true,
}: LogicSchematicEditorProps) {
  return (
    <SchematicProvider
      schematicData={schematicData}
      options={{ initialMode, tickInterval }}
    >
      <LogicSchematicEditorContent
        showToolbar={showToolbar}
        showSidebar={showSidebar}
        onModeChange={onModeChange}
        onSchematicChange={onSchematicChange}
      />
    </SchematicProvider>
  );
}

/**
 * Internal component that uses the schematic context
 */
function LogicSchematicEditorContent({
  showToolbar,
  showSidebar,
  onModeChange,
  onSchematicChange,
}: {
  showToolbar: boolean;
  showSidebar: boolean;
  onModeChange?: (mode: ComponentMode) => void;
  onSchematicChange?: (data: SchematicData) => void;
}) {
  const { mode } = useSchematicMode();
  const { selection } = useSchematicSelection();
  const { startDevicePlacement, lastAddedDeviceType } = useSchematicInteraction();
  const { deleteSelected } = useSchematicActions();
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Notify parent of mode changes
  useEffect(() => {
    onModeChange?.(mode);
  }, [mode, onModeChange]);

  // Handle opening device catalog
  const handleAddDeviceClick = useCallback(() => {
    setIsCatalogOpen(true);
  }, []);

  // Handle device selection from catalog
  const handleSelectDevice = useCallback(
    (deviceType: string) => {
      startDevicePlacement(deviceType);
    },
    [startDevicePlacement]
  );

  // Handle quick add (add last device type again)
  const handleQuickAdd = useCallback(() => {
    if (lastAddedDeviceType) {
      startDevicePlacement(lastAddedDeviceType);
    }
  }, [lastAddedDeviceType, startDevicePlacement]);

  // Handle closing catalog
  const handleCloseCatalog = useCallback(() => {
    setIsCatalogOpen(false);
  }, []);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Delete selected item
      if ((e.key === "Delete" || e.key === "Backspace") && mode === "edit" && selection) {
        e.preventDefault();
        deleteSelected();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mode, selection, deleteSelected]);

  return (
    <div
      className="logic-schematic-editor"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        backgroundColor: "#0f172a",
        color: "#e2e8f0",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      {/* Toolbar */}
      {showToolbar && <SchematicToolbar />}

      {/* Main content area */}
      <div
        style={{
          flex: 1,
          display: "flex",
          overflow: "hidden",
          position: "relative",
        }}
      >
        {/* Property Panel with Collapsible Sidebar (LEFT side) */}
        {showSidebar && (
          <CollapsibleSidebar
            position="left"
            defaultCollapsed={isSidebarCollapsed}
            onCollapsedChange={setIsSidebarCollapsed}
          >
            <PropertyPanel />
          </CollapsibleSidebar>
        )}

        {/* Canvas */}
        <div style={{ flex: 1, position: "relative", minWidth: 0 }}>
          <SchematicCanvas />
        </div>

        {/* Action Toolbar (RIGHT side) */}
        <ActionToolbar />
      </div>

      {/* Device Catalog Modal */}
      <DeviceCatalogModal
        isOpen={isCatalogOpen}
        onClose={handleCloseCatalog}
        onSelectDevice={handleSelectDevice}
      />
    </div>
  );
}
