"use client";

import { useState, useCallback, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import {
  ToolLayout,
  ToolContent,
} from "@/components/layout/ToolLayout";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/hooks/useToast";
import { useBinaryEditor } from "@/hooks/binary-editor/useBinaryEditor";
import { useBinarySnapshots } from "@/hooks/binary-editor/useBinarySnapshots";
import {
  type BinaryDocument,
  type ByteSelection,
  type DisplaySettings,
  createEmptyDocument,
  createDocumentFromFile,
} from "@/lib/binary-editor/types";
import { base64ToBytes } from "@/lib/binary-editor/utils/conversion";
import {
  formatFileSize,
  formatOffset,
  formatSelectionRange,
} from "@/lib/binary-editor/utils/formatting";
import {
  parseHighlightParams,
  getBinaryEditorNavData,
  getNavDataBytes,
  isFromCharacterEditor,
} from "@/lib/binary-editor/utils/crossNavigation";
import { HexDataGrid } from "@/components/binary-editor/core/HexDataGrid";
import { CharacterRomPanel } from "@/components/binary-editor/panels/CharacterRomPanel";
import { EditorHeader } from "@/components/binary-editor/editor/EditorHeader";
import { EditorFooter } from "@/components/binary-editor/editor/EditorFooter";
import { EditorToolbar } from "@/components/binary-editor/toolbar/EditorToolbar";
import { BinaryHistorySlider } from "@/components/binary-editor/toolbar/BinaryHistorySlider";
import { SnapshotsModal } from "@/components/binary-editor/modals/SnapshotsModal";
import { ShareModal } from "@/components/binary-editor/modals/ShareModal";
import { MetadataEditModal } from "@/components/binary-editor/modals/MetadataEditModal";
import { KeyboardShortcutsHelp } from "@/components/binary-editor/help/KeyboardShortcutsHelp";
import { useKeyboardShortcuts } from "@/hooks/binary-editor/useKeyboardShortcuts";

/**
 * Main editor view for the Binary ROM Editor
 */
export function EditView() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  // Initial document loading state
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [initialDocument, setInitialDocument] = useState<BinaryDocument | null>(null);

  // Use the main binary editor hook
  const editor = useBinaryEditor({
    initialDocument: initialDocument,
    autoSaveInterval: 30000,
    onSave: (doc) => {
      showToast(`Saved ${doc.name}`, "success");
    },
  });

  // Snapshots management
  const snapshots = useBinarySnapshots(editor.document?.id || null);

  // UI state
  const [highlightedRegion, setHighlightedRegion] = useState<{
    start: number;
    end: number;
  } | null>(null);

  // Modal states
  const [showSnapshotsModal, setShowSnapshotsModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showClearHistoryDialog, setShowClearHistoryDialog] = useState(false);
  const [showMetadataModal, setShowMetadataModal] = useState(false);
  const [showKeyboardShortcuts, setShowKeyboardShortcuts] = useState(false);

  // Save state
  const [isSaving, setIsSaving] = useState(false);
  const [isNew, setIsNew] = useState(true);

  // Load document on mount
  useEffect(() => {
    const loadDocument = async () => {
      setIsInitialLoading(true);

      try {
        // Check if coming from Character Editor
        if (isFromCharacterEditor(searchParams)) {
          const navData = getBinaryEditorNavData();
          if (navData) {
            const bytes = getNavDataBytes(navData);
            if (bytes) {
              const doc = createDocumentFromFile(
                { name: navData.fileName } as File,
                bytes
              );
              setInitialDocument(doc);
              showToast(`Opened from Character Editor`, "success");

              // Apply highlight if provided
              if (navData.highlightStart !== undefined && navData.highlightEnd !== undefined) {
                setHighlightedRegion({
                  start: navData.highlightStart,
                  end: navData.highlightEnd,
                });
              }

              setIsInitialLoading(false);
              return;
            }
          }
        }

        // Check for pending file in sessionStorage (from landing page or library)
        const pendingFileBase64 = sessionStorage.getItem(
          "binary-editor-pending-file"
        );
        const pendingFileName = sessionStorage.getItem(
          "binary-editor-pending-filename"
        );

        if (pendingFileBase64 && pendingFileName) {
          // Clear the pending file data
          sessionStorage.removeItem("binary-editor-pending-file");
          sessionStorage.removeItem("binary-editor-pending-filename");

          // Convert Base64 to bytes
          const bytes = base64ToBytes(pendingFileBase64);
          if (bytes) {
            const doc = createDocumentFromFile(
              { name: pendingFileName } as File,
              bytes
            );
            setInitialDocument(doc);
            showToast(`Opened ${pendingFileName}`, "success");

            // Check for highlight params in URL
            const highlightParams = parseHighlightParams(searchParams);
            if (highlightParams) {
              setHighlightedRegion(highlightParams);
            }
          } else {
            throw new Error("Failed to decode file data");
          }
        } else {
          // Check for document ID in URL params
          const docId = searchParams.get("id");
          if (docId) {
            // TODO: Load from IndexedDB by ID
            showToast("Document loading not yet implemented", "info");
            setInitialDocument(createEmptyDocument());
          } else {
            // Create empty document
            setInitialDocument(createEmptyDocument());
          }
        }
      } catch (error) {
        console.error("Failed to load document:", error);
        showToast("Failed to load document", "error");
        setInitialDocument(createEmptyDocument());
      } finally {
        setIsInitialLoading(false);
      }
    };

    loadDocument();
  }, [searchParams, showToast]);

  // Load document into editor when initialDocument is set
  useEffect(() => {
    if (initialDocument && !isInitialLoading) {
      editor.loadDocument(initialDocument);
    }
  }, [initialDocument, isInitialLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle selecting a region from the Character ROM panel
  const handleSelectRegion = useCallback((start: number, end: number) => {
    setHighlightedRegion({ start, end });
    editor.setCursorOffset(start);
    // Also set selection to match the region
    editor.setSelection({ start, end: end - 1, anchor: start });
  }, [editor]);

  // Handle file open
  const handleOpenFile = useCallback(async () => {
    const input = window.document.createElement("input");
    input.type = "file";
    input.accept = ".bin,.rom,.chr,.fnt,.dat,.hex,.img,.prg";

    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        await editor.loadFile(file);
        setHighlightedRegion(null);
        setIsNew(true);
        showToast(`Opened ${file.name}`, "success");
      } catch (error) {
        console.error("Failed to open file:", error);
        showToast("Failed to open file", "error");
      }
    };

    input.click();
  }, [editor, showToast]);

  // Handle save
  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      await editor.save();
      setIsNew(false);
    } catch (error) {
      console.error("Failed to save:", error);
      showToast("Failed to save document", "error");
    } finally {
      setIsSaving(false);
    }
  }, [editor, showToast]);

  // Handle save as
  const handleSaveAs = useCallback(() => {
    // TODO: Implement save as modal
    showToast("Save As not yet implemented", "info");
  }, [showToast]);

  // Handle export
  const handleExport = useCallback(() => {
    editor.exportFile();
    showToast("File exported", "success");
  }, [editor, showToast]);

  // Handle clear history
  const handleClearHistoryConfirm = useCallback(() => {
    editor.clearHistory();
    setShowClearHistoryDialog(false);
    showToast("History cleared", "success");
  }, [editor, showToast]);

  // Snapshot handlers
  const handleCreateSnapshot = useCallback(async (name: string, description?: string) => {
    if (!editor.data) return;
    await snapshots.createSnapshot(name, editor.data, description);
    showToast(`Snapshot "${name}" created`, "success");
  }, [editor.data, snapshots, showToast]);

  const handleRestoreSnapshot = useCallback(async (snapshotId: string) => {
    const data = await snapshots.restoreSnapshot(snapshotId);
    if (data && editor.document) {
      const restoredDoc: BinaryDocument = {
        ...editor.document,
        data,
        metadata: {
          ...editor.document.metadata,
          fileSize: data.length,
          updatedAt: Date.now(),
        },
      };
      editor.loadDocument(restoredDoc);
      showToast("Snapshot restored", "success");
    }
  }, [snapshots, editor, showToast]);

  // Display mode change handler
  const handleDisplayModeChange = useCallback((mode: "hex" | "decimal" | "binary" | "octal") => {
    editor.setDisplaySettings({ mode });
  }, [editor]);

  // Handle metadata save
  const handleSaveMetadata = useCallback(async (metadata: BinaryDocument["metadata"]) => {
    if (!editor.document) return;
    const updatedDoc: BinaryDocument = {
      ...editor.document,
      name: metadata.name,
      metadata,
    };
    // Update the document in editor state and save
    editor.loadDocument(updatedDoc);
    await editor.save();
    setShowMetadataModal(false);
    showToast("Metadata saved", "success");
  }, [editor, showToast]);

  // Keyboard shortcuts
  const { shortcuts, formatShortcut } = useKeyboardShortcuts({
    enabled: !showMetadataModal && !showSnapshotsModal && !showShareModal && !showKeyboardShortcuts,
    handlers: {
      open: handleOpenFile,
      save: handleSave,
      saveAs: handleSaveAs,
      export: handleExport,
      undo: editor.undo,
      redo: editor.redo,
      cut: editor.cut,
      copy: editor.copy,
      paste: editor.paste,
    },
  });

  if (isInitialLoading || editor.isLoading) {
    return (
      <div className="min-h-screen bg-retro-dark flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <svg
            className="animate-spin h-8 w-8 text-retro-cyan"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <p className="text-gray-400">Loading editor...</p>
        </div>
      </div>
    );
  }

  return (
    <ToolLayout
      title={editor.document?.name || "Binary ROM Editor"}
      showFooter={false}
    >
      <ToolContent
        leftSidebar={
          <FileInfoPanel
            document={editor.document}
            selection={editor.selection}
            displaySettings={editor.displaySettings}
          />
        }
        leftSidebarTitle="File Info"
        leftSidebarCollapsible
        rightSidebar={
          <div className="flex flex-col h-full overflow-y-auto">
            <DataInspectorPanel
              document={editor.document}
              selection={editor.selection}
              displaySettings={editor.displaySettings}
            />
            {editor.document && editor.data.length > 0 && (
              <div className="border-t border-retro-grid/30">
                <CharacterRomPanel
                  data={editor.data}
                  fileName={editor.document.metadata.fileName || editor.document.name}
                  onSelectRegion={handleSelectRegion}
                  highlightedRegion={highlightedRegion}
                />
              </div>
            )}
          </div>
        }
        rightSidebarTitle="Tools"
        rightSidebarWidth="280px"
        rightSidebarCollapsible
      >
        {/* Main editor area */}
        <div className="h-full flex flex-col bg-retro-dark">
          {/* Editor Header */}
          <EditorHeader
            documentName={editor.document?.name || "Untitled"}
            isDirty={editor.isDirty}
            fileSize={editor.data.length}
            displaySettings={editor.displaySettings}
            onDisplayModeChange={handleDisplayModeChange}
            onSave={handleSave}
            onSaveAs={handleSaveAs}
            onShare={() => setShowShareModal(true)}
            onSnapshots={() => setShowSnapshotsModal(true)}
            onMetadata={() => setShowMetadataModal(true)}
            onHelp={() => setShowKeyboardShortcuts(true)}
          />

          {/* Editor Toolbar */}
          <EditorToolbar
            documentName={editor.document?.name}
            isDirty={editor.isDirty}
            isEmpty={editor.data.length === 0}
            displaySettings={editor.displaySettings}
            onSettingsChange={editor.setDisplaySettings}
            canUndo={editor.canUndo}
            canRedo={editor.canRedo}
            undoCount={editor.undoCount}
            redoCount={editor.redoCount}
            isSaving={isSaving}
            isNew={isNew}
            onOpen={handleOpenFile}
            onSave={handleSave}
            onSaveAs={handleSaveAs}
            onExport={handleExport}
            onUndo={editor.undo}
            onRedo={editor.redo}
            onCut={editor.cut}
            onCopy={editor.copy}
            onPaste={editor.paste}
          />

          {/* Main hex view area */}
          {editor.document && editor.data.length > 0 ? (
            <div className="flex-1 overflow-hidden">
              <HexDataGrid
                data={editor.data}
                displaySettings={editor.displaySettings}
                selection={editor.selection}
                cursorOffset={editor.cursorOffset}
                onSelectionChange={editor.setSelection}
                onCursorChange={editor.setCursorOffset}
              />
            </div>
          ) : (
            <EmptyState onOpenFile={handleOpenFile} />
          )}

          {/* History Slider */}
          <BinaryHistorySlider
            history={editor.history}
            currentIndex={editor.historyIndex}
            onJump={editor.jumpToHistory}
            canRedo={editor.canRedo}
            totalEntries={editor.totalHistoryEntries}
            onClear={() => setShowClearHistoryDialog(true)}
          />

          {/* Editor Footer (status bar) */}
          <EditorFooter
            fileSize={editor.data.length}
            cursorOffset={editor.cursorOffset}
            selection={editor.selection}
            displaySettings={editor.displaySettings}
            isDirty={editor.isDirty}
            undoCount={editor.undoCount}
            redoCount={editor.redoCount}
          />
        </div>
      </ToolContent>

      {/* Snapshots Modal */}
      <SnapshotsModal
        isOpen={showSnapshotsModal}
        onClose={() => setShowSnapshotsModal(false)}
        snapshots={snapshots.snapshots}
        loading={snapshots.loading}
        count={snapshots.count}
        maxSnapshots={snapshots.maxSnapshots}
        atCapacity={snapshots.atCapacity}
        onCreateSnapshot={handleCreateSnapshot}
        onRestoreSnapshot={handleRestoreSnapshot}
        onDeleteSnapshot={snapshots.deleteSnapshot}
        onRenameSnapshot={snapshots.renameSnapshot}
      />

      {/* Share Modal */}
      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        name={editor.document?.name || "Untitled"}
        data={editor.data}
        description={editor.document?.metadata.description}
      />

      {/* Clear History Dialog */}
      <ConfirmDialog
        isOpen={showClearHistoryDialog}
        title="Clear History"
        message="Are you sure you want to clear all undo/redo history? This action cannot be undone."
        confirmLabel="Clear History"
        cancelLabel="Cancel"
        onConfirm={handleClearHistoryConfirm}
        onCancel={() => setShowClearHistoryDialog(false)}
        variant="danger"
      />

      {/* Metadata Edit Modal */}
      <MetadataEditModal
        isOpen={showMetadataModal}
        onClose={() => setShowMetadataModal(false)}
        metadata={editor.document?.metadata || null}
        onSave={handleSaveMetadata}
        isSaving={isSaving}
      />

      {/* Keyboard Shortcuts Help */}
      <KeyboardShortcutsHelp
        isOpen={showKeyboardShortcuts}
        onClose={() => setShowKeyboardShortcuts(false)}
        shortcuts={shortcuts}
        formatShortcut={formatShortcut}
      />
    </ToolLayout>
  );
}

// =============================================================================
// Sub-components
// =============================================================================

interface FileInfoPanelProps {
  document: BinaryDocument | null;
  selection: ByteSelection | null;
  displaySettings: DisplaySettings;
}

function FileInfoPanel({ document, selection, displaySettings }: FileInfoPanelProps) {
  if (!document) {
    return (
      <div className="p-4 text-gray-500 text-sm">No document loaded</div>
    );
  }

  return (
    <div className="p-4 space-y-4 text-sm">
      <div>
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">
          File Name
        </div>
        <div className="text-white font-medium truncate">
          {document.metadata.fileName || document.name}
        </div>
      </div>

      <div>
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">
          File Size
        </div>
        <div className="text-white">
          {formatFileSize(document.data.length)}
        </div>
        <div className="text-gray-500 text-xs">
          {document.data.length.toLocaleString()} bytes
        </div>
      </div>

      {selection && (
        <div>
          <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">
            Selection
          </div>
          <div className="text-retro-cyan text-xs font-mono">
            {formatSelectionRange(
              selection.start,
              selection.end,
              displaySettings.offsetBase
            )}
          </div>
        </div>
      )}

      <div className="pt-4 border-t border-retro-grid/30">
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-2">
          Checksums
        </div>
        <div className="text-gray-400 text-xs italic">
          Not calculated yet
        </div>
      </div>
    </div>
  );
}

interface DataInspectorPanelProps {
  document: BinaryDocument | null;
  selection: ByteSelection | null;
  displaySettings: DisplaySettings;
}

function DataInspectorPanel({
  document,
  selection,
  displaySettings,
}: DataInspectorPanelProps) {
  if (!document || !selection) {
    return (
      <div className="p-4 text-gray-500 text-sm">
        Select bytes to inspect their values
      </div>
    );
  }

  // Get the selected bytes (up to 8 for display)
  const startOffset = Math.min(selection.start, selection.end);
  const selectedBytes = document.data.slice(startOffset, startOffset + 8);

  if (selectedBytes.length === 0) {
    return (
      <div className="p-4 text-gray-500 text-sm">No bytes selected</div>
    );
  }

  return (
    <div className="p-4 space-y-3 text-sm font-mono">
      <div className="text-gray-500 text-xs uppercase tracking-wide mb-2">
        At offset {formatOffset(startOffset, displaySettings.offsetBase, document.data.length)}
      </div>

      <InspectorRow label="uint8" value={selectedBytes[0]?.toString() ?? "-"} />
      <InspectorRow
        label="int8"
        value={
          selectedBytes[0] !== undefined
            ? (selectedBytes[0] > 127
                ? selectedBytes[0] - 256
                : selectedBytes[0]
              ).toString()
            : "-"
        }
      />
      <InspectorRow
        label="hex"
        value={selectedBytes[0]?.toString(16).toUpperCase().padStart(2, "0") ?? "-"}
      />
      <InspectorRow
        label="binary"
        value={selectedBytes[0]?.toString(2).padStart(8, "0") ?? "-"}
      />
      <InspectorRow
        label="ASCII"
        value={
          selectedBytes[0] !== undefined && selectedBytes[0] >= 32 && selectedBytes[0] < 127
            ? String.fromCharCode(selectedBytes[0])
            : "."
        }
      />
    </div>
  );
}

function InspectorRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className="text-white">{value}</span>
    </div>
  );
}

interface EmptyStateProps {
  onOpenFile: () => void;
}

function EmptyState({ onOpenFile }: EmptyStateProps) {
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center">
        <svg
          className="w-16 h-16 mx-auto text-gray-600 mb-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4"
          />
        </svg>
        <p className="text-gray-400 mb-4">No file loaded</p>
        <Button variant="pink" onClick={onOpenFile}>
          Open File
        </Button>
      </div>
    </div>
  );
}
