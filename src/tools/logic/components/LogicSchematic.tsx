"use client";

/**
 * LogicSchematic - Base component for displaying and simulating logic circuits
 *
 * This is the core schematic component that accepts mode as a prop.
 * It does NOT include mode toggling - the parent controls the mode. The
 * simulator page composes the toolbar and sidebars around it.
 *
 * Mode behaviors:
 * - Edit mode: Device selection, placement, dragging, wire drawing, pin configuration
 * - Run mode: Runtime simulation active, signal visualization, interactive inputs
 */

import { useState, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { ToastContext } from "@/core/components/toast/ToastProvider";
import { isInsideModal } from "@/core/hooks/useKeyboardShortcuts";
import type { ComponentMode, SchematicData, DeviceId, WireId } from "@/tools/logic/lib/types";
import { SchematicProvider, useSchematicMode, useSchematicSelection, useSchematicInteraction, useSchematicActions, useSchematicFile } from "@/tools/logic/lib/SchematicContext";
import { SchematicToolbar } from "@/tools/logic/components/SchematicToolbar";
import { TopToolbar } from "@/tools/logic/components/TopToolbar";
import { NoticeBanner } from "@/tools/logic/components/shared/NoticeBanner";
import { loadFailureNotice, loadSuccessNotice } from "@/tools/logic/lib/notices";
import { NEW_OVER_UNSAVED_SCHEMATIC, OPEN_OVER_UNSAVED_SCHEMATIC } from "@/tools/logic/lib/unsaved-work";
import { useUnsavedSchematicGuard } from "@/tools/logic/hooks/useUnsavedSchematicGuard";
import { useSchematicAutoSave } from "@/tools/logic/hooks/useSchematicAutoSave";
import { RecoverChangesDialog } from "@/core/components/dialogs/RecoverChangesDialog";
import { LeftToolbar } from "@/tools/logic/components/LeftToolbar";
import { SchematicCanvas, type SchematicViewport } from "@/tools/logic/components/SchematicCanvas";
import { useLogicEditAgentTools, type LogicEditAgentToolsOptions } from "@/tools/logic/hooks/useLogicEditAgentTools";
import { SchematicFileStrip, type SchematicFilesHandle } from "@/tools/logic/components/SchematicFileStrip";
import { useLogicRunAgentTools } from "@/tools/logic/hooks/useLogicRunAgentTools";
import { useDemoAgentTools } from "@/tools/logic/hooks/useDemoAgentTools";
import { DeviceCatalogModal } from "@/tools/logic/components/DeviceCatalogModal";
import { TabbedSidePanel } from "@/tools/logic/components/TabbedSidePanel";
import { ActionToolbar } from "@/tools/logic/components/ActionToolbar";
import { DebugToolbar } from "@/tools/logic/components/DebugToolbar";
import { TabbedBottomPanel } from "@/tools/logic/components/TabbedBottomPanel";
import { WarningsPanel } from "@/tools/logic/components/WarningsPanel";
import { ExportModal } from "@/tools/logic/components/ExportModal";
import { SCHEMATIC_CANVAS_ATTR } from "@/tools/logic/lib/svg-export";
import { useIsSmallScreen } from "@/core/hooks/useMediaQuery";

export interface LogicSchematicProps {
  /** Schematic data for initialization */
  schematicData: SchematicData;
  /** Simulation tick interval in milliseconds (default: 16ms ~60fps) */
  tickInterval?: number;
  /** Initial mode (default: "edit") */
  initialMode?: ComponentMode;
  /** Whether to show the property panel (default: true) */
  showPropertyPanel?: boolean;
  /** Whether to show zoom controls (default: true) */
  showZoomControls?: boolean;
  /** Callback when a device is selected */
  onDeviceSelect?: (deviceId: DeviceId | null) => void;
  /** Callback when a wire is selected */
  onWireSelect?: (wireId: WireId | null) => void;
  /** Which agent tools to serve: the editor's, a showcase demo's, or none (default). */
  agentTools?: SchematicAgentTools;
}

/** The Logic Simulator's editor serves every tool; a showcase demo, the simulation ones under its page's prefix. */
export type SchematicAgentTools = "editor" | "demo";

/**
 * LogicSchematic component
 *
 * The base entry point for the logic schematic; the parent supplies the mode
 * and any surrounding chrome.
 */
export function LogicSchematic({
  schematicData,
  tickInterval = 16,
  initialMode = "edit",
  showPropertyPanel = true,
  showZoomControls = true,
  onDeviceSelect,
  onWireSelect,
  agentTools,
}: LogicSchematicProps) {
  return (
    <SchematicProvider
      schematicData={schematicData}
      options={{ initialMode, tickInterval }}
    >
      <LogicSchematicContent
        showPropertyPanel={showPropertyPanel}
        showZoomControls={showZoomControls}
        onDeviceSelect={onDeviceSelect}
        onWireSelect={onWireSelect}
        agentTools={agentTools}
      />
    </SchematicProvider>
  );
}

/**
 * Internal component that uses the schematic context
 */
function LogicSchematicContent({
  showPropertyPanel,
  showZoomControls,
  onDeviceSelect,
  onWireSelect,
  agentTools,
}: {
  showPropertyPanel: boolean;
  showZoomControls: boolean;
  onDeviceSelect?: (deviceId: DeviceId | null) => void;
  onWireSelect?: (wireId: WireId | null) => void;
  agentTools?: SchematicAgentTools;
}) {
  const { mode } = useSchematicMode();
  const { selection } = useSchematicSelection();
  const { startDevicePlacement, lastAddedDeviceType } = useSchematicInteraction();
  const { deleteSelected, copy, cut, paste } = useSchematicActions();
  const { newSchematic, loadSchematic, saveSchematic, isDirty, notice, showNotice, dismissNotice, undo, redo, canUndo, canRedo } =
    useSchematicFile();
  // Read rather than required: the schematic is also mounted where no toasts are.
  const toast = useContext(ToastContext);
  // Which of New and Open is waiting for an answer about unsaved changes.
  const [replaceQuestion, setReplaceQuestion] = useState<"new" | "open" | null>(null);
  // Whether the file being picked was confirmed over unsaved changes.
  const openWasConfirmed = useRef(false);

  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const isSmallScreen = useIsSmallScreen();
  // Closed by default on a small screen: the canvas is what the user came for,
  // and the panel is one tap away.
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  /** The strip that ties the sheet to a file in Files, where the editor renders it. */
  const filesRef = useRef<SchematicFilesHandle | null>(null);
  const forgetFile = useCallback(() => filesRef.current?.forget(), []);
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<SchematicViewport | null>(null);

  // The canvas SVG is looked up under this editor's root, never page-wide.
  const getCanvasSvg = useCallback(
    () => rootRef.current?.querySelector<SVGSVGElement>(`svg[${SCHEMATIC_CANVAS_ATTR}]`) ?? null,
    []
  );

  // Notify parent of selection changes
  useEffect(() => {
    if (selection?.type === "device") {
      onDeviceSelect?.(selection.deviceId);
      onWireSelect?.(null);
    } else if (selection?.type === "wire") {
      onDeviceSelect?.(null);
      onWireSelect?.(selection.wireId);
    } else {
      onDeviceSelect?.(null);
      onWireSelect?.(null);
    }
  }, [selection, onDeviceSelect, onWireSelect]);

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

  // File operations
  const handleNewSchematic = useCallback(() => {
    // Nothing to lose on a sheet that is blank or already in a file.
    if (isDirty) setReplaceQuestion("new");
    else newSchematic();
  }, [isDirty, newSchematic]);

  /**
   * Both ways of opening a file go through here, so the warning cannot be
   * present on one and missing on the other. Opening replaces the whole
   * schematic; since the history watches the document rather than being called
   * at each mutation, an Open now lands on the undo stack like any other change,
   * so Ctrl+Z brings the previous schematic back. The question stays, for a
   * sheet with unsaved changes, because discovering that by accident is not a
   * pleasant way to learn it.
   */
  const requestLoadSchematic = useCallback(() => {
    if (isDirty) {
      setReplaceQuestion("open");
      return;
    }
    openWasConfirmed.current = false;
    fileInputRef.current?.click();
  }, [isDirty]);

  const handleConfirmReplace = useCallback(() => {
    const asked = replaceQuestion;
    setReplaceQuestion(null);
    if (asked === "new") {
      newSchematic();
      toast?.success("Started a new schematic.");
    } else if (asked === "open") {
      // The toast waits for the file: confirming only opens the picker.
      openWasConfirmed.current = true;
      fileInputRef.current?.click();
    }
  }, [replaceQuestion, newSchematic, toast]);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        void loadSchematic(file).then((result) => {
          // What went wrong, or what the user should know of the file that opened
          const notice = loadFailureNotice(result) ?? loadSuccessNotice(result);
          if (notice) showNotice(notice);
          if (result.ok && openWasConfirmed.current) toast?.success(`Opened "${file.name}".`);
          openWasConfirmed.current = false;
        });
      }
      // Reset input so the same file can be selected again
      e.target.value = "";
    },
    [loadSchematic, showNotice, toast]
  );

  const handleSaveSchematic = useCallback(() => {
    saveSchematic();
  }, [saveSchematic]);

  const handleSaveSnapshot = useCallback(() => {
    saveSchematic({ includeState: true });
  }, [saveSchematic]);

  // Export operation
  const handleExport = useCallback(() => {
    setIsExportModalOpen(true);
  }, []);

  const handleCloseExportModal = useCallback(() => {
    setIsExportModalOpen(false);
  }, []);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // The shortcuts are the sheet's. With the catalog or the export dialog
      // open over it - or any modal dialog the key was pressed in - Backspace
      // on a focused button deleted the selection behind it.
      if (isCatalogOpen || isExportModalOpen || isInsideModal(e.target)) {
        return;
      }

      // Save and Open are the page's wherever the cursor is. Lower-cased: with
      // Caps Lock on the key arrives as a capital.
      const chord = e.ctrlKey || e.metaKey ? e.key.toLowerCase() : null;

      // Ctrl/Cmd+S saves the circuit; with Shift it saves a snapshot with state.
      // It is taken in every mode and in a field as well, or the browser offers
      // to save the web page; only an edited sheet is saved.
      if (chord === "s") {
        e.preventDefault();
        if (mode === "edit") saveSchematic(e.shiftKey ? { includeState: true } : undefined);
        return;
      }

      // Ctrl/Cmd+O to open
      if (chord === "o" && mode === "edit") {
        e.preventDefault();
        requestLoadSchematic();
        return;
      }

      // Every other key is the field's own while one is being typed in: its
      // characters, and its copy, paste and undo.
      const activeElement = document.activeElement;
      const isTyping =
        activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement ||
        activeElement?.getAttribute("contenteditable") === "true";

      if (isTyping) {
        return; // Let the input handle the key
      }

      // Delete selected item
      if ((e.key === "Delete" || e.key === "Backspace") && mode === "edit" && selection) {
        e.preventDefault();
        deleteSelected();
      }

      // Undo and redo. Ctrl/Cmd+Z, with Ctrl/Cmd+Shift+Z and Ctrl+Y both
      // redoing — the first is the Mac convention, the second the Windows one,
      // and there is no reason to make the user find out which this is.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && mode === "edit") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
      if (e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "y" && mode === "edit") {
        e.preventDefault();
        redo();
      }

      // Clipboard. Guarded on `isTyping` above, so these do not steal the
      // browser's own copy/paste from the search box or a text property.
      if ((e.ctrlKey || e.metaKey) && mode === "edit") {
        const key = e.key.toLowerCase();
        if (key === "c" && selection) {
          e.preventDefault();
          copy();
        } else if (key === "x" && selection) {
          e.preventDefault();
          cut();
        } else if (key === "v") {
          e.preventDefault();
          paste();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mode, selection, deleteSelected, saveSchematic, requestLoadSchematic, undo, redo, copy, cut, paste, isCatalogOpen, isExportModalOpen]);

  return (
    <div
      ref={rootRef}
      className="logic-schematic"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        backgroundColor: "var(--retro-dark)",
        color: "var(--text-primary)",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <ConfirmDialog
        isOpen={replaceQuestion !== null}
        {...(replaceQuestion === "open" ? OPEN_OVER_UNSAVED_SCHEMATIC : NEW_OVER_UNSAVED_SCHEMATIC)}
        variant="warning"
        onConfirm={handleConfirmReplace}
        onCancel={() => setReplaceQuestion(null)}
      />

      {/* Hidden file input for loading schematics */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      {/* Mode Selector Toolbar */}
      <SchematicToolbar />

      {/* Top Toolbar (file ops, export) */}
      <TopToolbar
        onNewSchematic={handleNewSchematic}
        onLoadSchematic={requestLoadSchematic}
        onSaveSchematic={handleSaveSchematic}
        onSaveSnapshot={handleSaveSnapshot}
        onExport={handleExport}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
      />

      {/* The sheet's file in Files (the editor only: a demo keeps no document) */}
      {agentTools === "editor" && <SchematicFileStrip handle={filesRef} />}

      <NoticeBanner notice={notice} onDismiss={dismissNotice} />

      {/* Main content area */}
      <div
        style={{
          flex: 1,
          display: "flex",
          overflow: "hidden",
          position: "relative",
        }}
      >
        {/*
          Tabbed Side Panel (optional, LEFT side).

          Below `lg` it floats over the canvas instead of taking a column of its
          own. Its 280px, plus roughly 56px for each of the two rails, came to
          392px of fixed chrome — more than a 390px viewport — and since every
          child here except the canvas is `flexShrink: 0`, the canvas was the one
          that absorbed the deficit and measured 0px wide. There was no drawing
          surface at all on a phone.
        */}
        {showPropertyPanel && (
          <>
            {isSmallScreen && sidePanelOpen && (
              <button
                type="button"
                aria-label="Close panel"
                onClick={() => setSidePanelOpen(false)}
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 19,
                  background: "rgba(0,0,0,0.4)",
                  border: "none",
                  cursor: "pointer",
                }}
              />
            )}
            {(!isSmallScreen || sidePanelOpen) && <TabbedSidePanel floating={isSmallScreen} />}
            {isSmallScreen && !sidePanelOpen && (
              <button
                type="button"
                aria-label="Open panel"
                title="Properties and Items"
                onClick={() => setSidePanelOpen(true)}
                style={{
                  position: "absolute",
                  left: 0,
                  top: 8,
                  zIndex: 18,
                  padding: "8px 6px",
                  minHeight: 44,
                  background: "var(--surface-secondary)",
                  color: "var(--text-secondary)",
                  border: "1px solid var(--border-default)",
                  borderLeft: "none",
                  borderRadius: "0 6px 6px 0",
                  cursor: "pointer",
                }}
              >
                ›
              </button>
            )}
          </>
        )}

        {/* Left Toolbar (decoration tools) */}
        <LeftToolbar />

        {/* Center content: Canvas + Digital Analyzer stacked vertically */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          {/* Canvas with zoom controls */}
          <div style={{ flex: 1, position: "relative", minWidth: 0 }}>
            <SchematicCanvas showZoomControls={showZoomControls} viewportRef={viewportRef} />
          </div>

          {/* Bottom Panel with Digital Analyzer & Truth Table (debug mode only) */}
          <TabbedBottomPanel />
        </div>

        {/* Action Toolbar (RIGHT side, edit mode) */}
        <ActionToolbar
          onAddDeviceClick={handleAddDeviceClick}
          onQuickAddClick={handleQuickAdd}
          lastAddedDeviceType={lastAddedDeviceType}
        />

        {/* Debug Toolbar (RIGHT side, debug mode) */}
        <DebugToolbar />
      </div>

      {/* Warnings Panel (bottom, full width) */}
      <WarningsPanel />

      {agentTools === "editor" && <EditorOnly getSvg={getCanvasSvg} viewportRef={viewportRef} files={filesRef} forgetFile={forgetFile} />}
      {agentTools === "demo" && <DemoAgentTools />}

      {/* Device Catalog Modal */}
      <DeviceCatalogModal
        isOpen={isCatalogOpen}
        onClose={handleCloseCatalog}
        onSelectDevice={handleSelectDevice}
      />

      {/* Export Modal */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={handleCloseExportModal}
        getSvg={getCanvasSvg}
      />
    </div>
  );
}

/**
 * What only the editor has: its agent tools, registered while it is mounted,
 * the questions before the page is left with unsaved work, and the recovery
 * copy of that work with the question the next visit opens on.
 */
function EditorOnly({ forgetFile, ...options }: Omit<LogicEditAgentToolsOptions, "recovery"> & { forgetFile(): void }) {
  const autoSave = useSchematicAutoSave();
  const { recover: recoverSheet } = autoSave;
  // A recovered sheet is no file's: a file opened before the answer does not become what Save writes it into.
  const recover = useCallback(() => {
    forgetFile();
    recoverSheet();
  }, [forgetFile, recoverSheet]);
  const recovery = useMemo(
    () => ({ available: autoSave.hasRecoveryData, recover, discard: autoSave.discard }),
    [autoSave.hasRecoveryData, recover, autoSave.discard],
  );
  useUnsavedSchematicGuard(useSchematicFile().isDirty);
  useLogicEditAgentTools({ ...options, recovery });
  useLogicRunAgentTools();
  return (
    <RecoverChangesDialog
      isOpen={autoSave.hasRecoveryData}
      message="We found a sheet with unsaved changes from a previous visit. Would you like to recover it?"
      lastEdited={autoSave.lastEdited}
      onRecover={recover}
      onDiscard={autoSave.discard}
    />
  );
}

/** A showcase demo's agent tools, registered while the demo is mounted. */
function DemoAgentTools() {
  useDemoAgentTools();
  return null;
}
