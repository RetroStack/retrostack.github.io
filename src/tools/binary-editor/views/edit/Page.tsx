"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ToolLayout, ToolContent } from "@/layout/ToolLayout";
import { Button } from "@/core/components/Button";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { ToolbarItem } from "@/core/components/ResponsiveToolbar";
import { useToast } from "@/core/components/toast/useToast";
import { useModalManager } from "@/core/hooks/useModalManager";
import { useBinaryEditor } from "@/tools/binary-editor/hooks/useBinaryEditor";
import { useBinarySnapshots } from "@/tools/binary-editor/hooks/useBinarySnapshots";
import { useBinaryLibrary } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import {
  type BinaryDocument,
  type ByteSelection,
  type DisplaySettings,
  createEmptyDocument,
  createDocumentFromFile,
} from "@/tools/binary-editor/lib/types";
import { base64ToBytes } from "@/tools/binary-editor/lib/utils/conversion";
import { formatFileSize, formatOffset, formatSelectionRange } from "@/tools/binary-editor/lib/utils/formatting";
import {
  parseHighlightParams,
  getBinaryEditorNavData,
  getNavDataBytes,
  isFromCharacterEditor,
} from "@/tools/binary-editor/lib/utils/crossNavigation";
import { HexDataGrid } from "@/tools/binary-editor/components/core/HexDataGrid";
import { CharacterRomPanel } from "@/tools/binary-editor/components/panels/CharacterRomPanel";
import { EditorHeader } from "@/tools/binary-editor/components/editor/EditorHeader";
import { EditorFooter } from "@/tools/binary-editor/components/editor/EditorFooter";
import { BinaryHistorySlider } from "@/tools/binary-editor/components/toolbar/BinaryHistorySlider";
import { SnapshotsModal } from "@/tools/binary-editor/components/modals/SnapshotsModal";
import { ShareModal } from "@/tools/binary-editor/components/modals/ShareModal";
import { MetadataEditModal } from "@/tools/binary-editor/components/modals/MetadataEditModal";
import { SaveAsModal } from "@/tools/binary-editor/components/modals/SaveAsModal";
import { KeyboardShortcutsHelp } from "@/tools/binary-editor/components/help/KeyboardShortcutsHelp";
import { useKeyboardShortcuts } from "@/tools/binary-editor/hooks/useKeyboardShortcuts";
import {
  NewDocIcon,
  FolderOpenIcon,
  DownloadIcon,
  SaveAsIcon,
  ExportIcon,
  UploadFileIcon,
} from "@/core/components/icons/FileIcons";
import {
  UndoIcon,
  RedoIcon,
  ScissorsIcon,
  ClipboardIcon,
  SearchIcon,
  GoToIcon,
  BookmarkIcon,
  ShieldCheckIcon,
  CompareIcon,
  ClockIcon,
  ShareIcon,
  MetadataIcon,
  HelpIcon,
  ResetIcon,
  SpinnerIcon,
  ChipIcon,
} from "@/core/components/icons/UIIcons";
import { CopyIcon, DeleteIcon, LightbulbIcon } from "@/core/components/icons/ActionIcons";

// Toolbar Icons using centralized icon components
const Icons = {
  newDoc: <NewDocIcon className="w-5 h-5" />,
  open: <FolderOpenIcon className="w-5 h-5" />,
  save: <DownloadIcon className="w-5 h-5" />,
  saveAs: <SaveAsIcon className="w-5 h-5" />,
  export: <ExportIcon className="w-5 h-5" />,
  undo: <UndoIcon className="w-5 h-5" />,
  redo: <RedoIcon className="w-5 h-5" />,
  cut: <ScissorsIcon className="w-5 h-5" />,
  copy: <CopyIcon className="w-5 h-5" />,
  paste: <ClipboardIcon className="w-5 h-5" />,
  search: <SearchIcon className="w-5 h-5" />,
  goTo: <GoToIcon className="w-5 h-5" />,
  bookmark: <BookmarkIcon className="w-5 h-5" />,
  checksum: <ShieldCheckIcon className="w-5 h-5" />,
  compare: <CompareIcon className="w-5 h-5" />,
  snapshots: <ClockIcon className="w-5 h-5" />,
  share: <ShareIcon className="w-5 h-5" />,
  metadata: <MetadataIcon className="w-5 h-5" />,
  help: <HelpIcon className="w-5 h-5" />,
  duplicate: <CopyIcon className="w-5 h-5" />,
  delete: <DeleteIcon className="w-5 h-5" />,
  reset: <ResetIcon className="w-5 h-5" />,
  import: <UploadFileIcon className="w-5 h-5" />,
  tips: <LightbulbIcon className="w-5 h-5" />,
};

/**
 * Main editor view for the Binary ROM Editor
 */
export function Page() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { showToast } = useToast();
  const { getById, loadCharacterRom, save, deleteDocument, nameExists } = useBinaryLibrary();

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

  // Modal management - all modals in one place
  type EditorModal =
    | "snapshots"
    | "share"
    | "clearHistory"
    | "metadata"
    | "keyboardShortcuts"
    | "deleteConfirm"
    | "resetConfirm"
    | "saveAs"
    | "tips";
  const modals = useModalManager<EditorModal>();

  // Save state
  const [isSaving, setIsSaving] = useState(false);

  // Store original document for reset
  const [originalDocument, setOriginalDocument] = useState<BinaryDocument | null>(null);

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
              const doc = createDocumentFromFile({ name: navData.fileName } as File, bytes);
              setInitialDocument(doc);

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
        const pendingFileBase64 = sessionStorage.getItem("binary-editor-pending-file");
        const pendingFileName = sessionStorage.getItem("binary-editor-pending-filename");

        if (pendingFileBase64 && pendingFileName) {
          // Clear the pending file data
          sessionStorage.removeItem("binary-editor-pending-file");
          sessionStorage.removeItem("binary-editor-pending-filename");

          // Convert Base64 to bytes
          const bytes = base64ToBytes(pendingFileBase64);
          if (bytes) {
            const doc = createDocumentFromFile({ name: pendingFileName } as File, bytes);
            setInitialDocument(doc);

            // Check for highlight params in URL
            const highlightParams = parseHighlightParams(searchParams);
            if (highlightParams) {
              setHighlightedRegion(highlightParams);
            }
          } else {
            throw new Error("Failed to decode file data");
          }
        } else {
          // Check for character set ID in URL params (from character editor link)
          const charSetId = searchParams.get("charSetId");
          if (charSetId) {
            const doc = await loadCharacterRom(charSetId);
            if (doc) {
              setInitialDocument(doc);
            } else {
              throw new Error("Character ROM not found");
            }
          } else {
            // Check for document ID in URL params
            const docId = searchParams.get("id");
            if (docId) {
              // Check if this is a character ROM (IDs start with 'char-')
              let doc: BinaryDocument | null = null;
              if (docId.startsWith("char-")) {
                const charId = docId.replace("char-", "");
                doc = await loadCharacterRom(charId);
              } else {
                doc = await getById(docId);
              }

              if (doc) {
                setInitialDocument(doc);
              } else {
                throw new Error("Document not found");
              }
            } else {
              // Create empty document
              setInitialDocument(createEmptyDocument());
            }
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
  }, [searchParams, showToast, getById, loadCharacterRom]);

  // Load document into editor when initialDocument is set
  useEffect(() => {
    if (initialDocument && !isInitialLoading) {
      editor.loadDocument(initialDocument);
      // Store original for reset functionality
      setOriginalDocument(structuredClone(initialDocument));
    }
  }, [initialDocument, isInitialLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle selecting a region from the Character ROM panel
  const handleSelectRegion = useCallback(
    (start: number, end: number) => {
      setHighlightedRegion({ start, end });
      editor.setCursorOffset(start);
      // Also set selection to match the region
      editor.setSelection({ start, end: end - 1, anchor: start });
    },
    [editor],
  );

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
    } catch (error) {
      console.error("Failed to save:", error);
      showToast("Failed to save document", "error");
    } finally {
      setIsSaving(false);
    }
  }, [editor, showToast]);

  // Handle save as - open modal
  const handleSaveAs = useCallback(() => {
    modals.open("saveAs");
  }, []);

  // Handle save as confirm - create new document with given name
  const handleSaveAsConfirm = useCallback(
    async (newName: string, description?: string) => {
      if (!editor.document) return;

      const newDoc: BinaryDocument = {
        ...editor.document,
        id: crypto.randomUUID(),
        name: newName,
        metadata: {
          ...editor.document.metadata,
          id: crypto.randomUUID(),
          name: newName,
          description: description || editor.document.metadata.description,
          origin: "created",
          linkedCharacterSetId: undefined,
          characterEditorId: undefined,
          isBuiltIn: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      };

      const newId = await save(newDoc);
      showToast(`Saved as "${newName}"`, "success");
      router.push(`/tools/binary-rom-editor/edit?id=${newId}`);
    },
    [editor.document, save, router, showToast],
  );

  // Handle new document
  const handleNewDocument = useCallback(() => {
    router.push("/tools/binary-rom-editor");
  }, [router]);

  // Handle duplicate
  const handleDuplicate = useCallback(async () => {
    if (!editor.document) return;
    try {
      const duplicatedDoc: BinaryDocument = {
        ...editor.document,
        id: crypto.randomUUID(),
        name: `${editor.document.name} (Copy)`,
        metadata: {
          ...editor.document.metadata,
          id: crypto.randomUUID(),
          name: `${editor.document.metadata.name} (Copy)`,
          origin: "created",
          linkedCharacterSetId: undefined,
          characterEditorId: undefined,
          isBuiltIn: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      };
      const newId = await save(duplicatedDoc);
      showToast("Document duplicated", "success");
      router.push(`/tools/binary-rom-editor/edit?id=${newId}`);
    } catch (error) {
      console.error("Failed to duplicate:", error);
      showToast("Failed to duplicate document", "error");
    }
  }, [editor.document, save, router, showToast]);

  // Handle delete
  const handleDelete = useCallback(async () => {
    if (!editor.document) return;
    // Don't allow deleting built-in documents
    if (editor.document.metadata.isBuiltIn) {
      showToast("Cannot delete built-in documents", "error");
      return;
    }
    try {
      await deleteDocument(editor.document.id);
      showToast("Document deleted", "success");
      router.push("/tools/binary-rom-editor");
    } catch (error) {
      console.error("Failed to delete:", error);
      showToast("Failed to delete document", "error");
    } finally {
      modals.close("deleteConfirm");
    }
  }, [editor.document, deleteDocument, router, showToast]);

  // Handle reset (discard unsaved changes)
  const handleReset = useCallback(() => {
    if (!originalDocument) return;
    editor.loadDocument(originalDocument);
    modals.close("resetConfirm");
    showToast("Changes discarded", "success");
  }, [editor, originalDocument, showToast]);

  // Handle import binary
  const handleImport = useCallback(() => {
    router.push("/tools/binary-rom-editor/import");
  }, [router]);

  // Handle export
  const handleExport = useCallback(() => {
    editor.exportFile();
    showToast("File exported", "success");
  }, [editor, showToast]);

  // Handle clear history
  const handleClearHistoryConfirm = useCallback(() => {
    editor.clearHistory();
    modals.close("clearHistory");
    showToast("History cleared", "success");
  }, [editor, showToast]);

  // Snapshot handlers
  const handleCreateSnapshot = useCallback(
    async (name: string, description?: string) => {
      if (!editor.data) return false;
      const created = await snapshots.createSnapshot(name, editor.data, description);
      if (created) {
        showToast(`Snapshot "${name}" created`, "success");
      } else {
        showToast("Could not create the snapshot", "error");
      }
      return created;
    },
    [editor.data, snapshots, showToast],
  );

  const handleRestoreSnapshot = useCallback(
    async (snapshotId: string) => {
      const data = await snapshots.restoreSnapshot(snapshotId);
      if (!data || !editor.document) {
        showToast("Could not restore the snapshot", "error");
        return false;
      }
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
      return true;
    },
    [snapshots, editor, showToast],
  );

  const handleDeleteSnapshot = useCallback(
    async (snapshotId: string) => {
      const deleted = await snapshots.deleteSnapshot(snapshotId);
      showToast(deleted ? "Snapshot deleted" : "Could not delete the snapshot", deleted ? "success" : "error");
      return deleted;
    },
    [snapshots, showToast],
  );

  const handleRenameSnapshot = useCallback(
    async (snapshotId: string, newName: string) => {
      const renamed = await snapshots.renameSnapshot(snapshotId, newName);
      if (!renamed) {
        showToast("Could not rename the snapshot", "error");
      }
      return renamed;
    },
    [snapshots, showToast],
  );

  // Display mode change handler
  const handleDisplayModeChange = useCallback(
    (mode: "hex" | "decimal" | "binary" | "octal") => {
      editor.setDisplaySettings({ mode });
    },
    [editor],
  );

  // Handle metadata save
  const handleSaveMetadata = useCallback(
    async (metadata: BinaryDocument["metadata"]) => {
      if (!editor.document) return;
      const updatedDoc: BinaryDocument = {
        ...editor.document,
        name: metadata.name,
        metadata,
      };
      // Update the document in editor state and save
      editor.loadDocument(updatedDoc);
      await editor.save();
      modals.close("metadata");
      showToast("Metadata saved", "success");
    },
    [editor, showToast],
  );

  // Keyboard shortcuts
  const { shortcuts, formatShortcut } = useKeyboardShortcuts({
    enabled:
      !modals.isOpen("metadata") &&
      !modals.isOpen("snapshots") &&
      !modals.isOpen("share") &&
      !modals.isOpen("keyboardShortcuts") &&
      !modals.isOpen("saveAs"),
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

  // Toolbar actions for ResponsiveToolbar (aligned with Character Editor pattern)
  const toolbarActions: ToolbarItem[] = useMemo(() => {
    const isEmpty = editor.data.length === 0;
    const isBuiltIn = editor.document?.metadata.isBuiltIn || false;

    return [
      // Group 0: Document operations
      {
        id: "new",
        label: "New",
        icon: Icons.newDoc,
        onClick: handleNewDocument,
        tooltip: "Create new document",
        priority: 3,
      },
      {
        id: "save",
        label: "Save",
        icon: Icons.save,
        onClick: handleSave,
        disabled: !editor.isDirty || isBuiltIn,
        active: editor.isDirty && !isBuiltIn,
        tooltip: isBuiltIn ? "Built-in documents are read-only" : "Save document",
        shortcut: "Ctrl+S",
        priority: 3,
      },
      {
        id: "save-as",
        label: "Save As",
        icon: Icons.saveAs,
        onClick: handleSaveAs,
        tooltip: "Save as new document",
        shortcut: "Ctrl+Alt+S",
        priority: 1,
      },
      {
        id: "duplicate",
        label: "Duplicate",
        icon: Icons.duplicate,
        onClick: handleDuplicate,
        disabled: isEmpty,
        tooltip: "Create a copy of this document",
        priority: 1,
      },
      {
        id: "delete",
        label: "Delete",
        icon: Icons.delete,
        onClick: () => modals.open("deleteConfirm"),
        disabled: isBuiltIn,
        tooltip: isBuiltIn ? "Cannot delete built-in documents" : "Delete this document",
        priority: 1,
      },
      { type: "separator" as const, id: "sep-1" },

      // Group 1: Editing
      {
        id: "reset",
        label: "Reset",
        icon: Icons.reset,
        onClick: () => modals.open("resetConfirm"),
        disabled: !editor.isDirty,
        tooltip: "Discard all unsaved changes",
        shortcut: "Ctrl+Alt+R",
        priority: 3,
      },
      { type: "separator" as const, id: "sep-2" },

      // Group 2: Undo/Redo
      {
        id: "undo",
        label: `Undo${editor.undoCount > 0 ? ` (${editor.undoCount})` : ""}`,
        icon: Icons.undo,
        onClick: editor.undo,
        disabled: !editor.canUndo,
        tooltip: "Undo",
        shortcut: "Ctrl+Z",
        priority: 3,
      },
      {
        id: "redo",
        label: `Redo${editor.redoCount > 0 ? ` (${editor.redoCount})` : ""}`,
        icon: Icons.redo,
        onClick: editor.redo,
        disabled: !editor.canRedo,
        tooltip: "Redo",
        shortcut: "Ctrl+Y",
        priority: 3,
      },
      { type: "separator" as const, id: "sep-3" },

      // Group 3: Import/Export
      {
        id: "import",
        label: "Import",
        icon: Icons.import,
        onClick: handleImport,
        tooltip: "Import binary file",
        priority: 1,
      },
      {
        id: "export",
        label: "Export",
        icon: Icons.export,
        onClick: handleExport,
        disabled: isEmpty,
        tooltip: "Export binary file",
        shortcut: "Ctrl+E",
        priority: 1,
      },
      { type: "separator" as const, id: "sep-4" },

      // Group 4: Help
      {
        id: "tips",
        label: "Tips",
        icon: Icons.tips,
        onClick: () => modals.open("tips"),
        tooltip: "Tips & tricks",
        priority: 0,
      },
      {
        id: "help",
        label: "Help",
        icon: Icons.help,
        onClick: () => modals.open("keyboardShortcuts"),
        tooltip: "Keyboard shortcuts",
        shortcut: "?",
        priority: 0,
      },
    ];
  }, [
    editor.data.length,
    editor.isDirty,
    editor.undoCount,
    editor.redoCount,
    editor.canUndo,
    editor.canRedo,
    editor.undo,
    editor.redo,
    editor.document?.metadata.isBuiltIn,
    handleNewDocument,
    handleSave,
    handleSaveAs,
    handleDuplicate,
    handleImport,
    handleExport,
  ]);

  if (isInitialLoading || editor.isLoading) {
    return (
      <div className="min-h-screen bg-retro-dark flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <SpinnerIcon className="animate-spin h-8 w-8 text-retro-cyan" />
          <p className="text-gray-400">Loading editor...</p>
        </div>
      </div>
    );
  }

  return (
    <ToolLayout
      title={editor.document?.name || "Binary ROM Editor"}
      showFooter={false}
      toolbar={toolbarActions}
      toolName="Binary ROM Editor"
    >
      {/* Full-height wrapper for header, content, and footer */}
      <div className="h-full flex flex-col overflow-hidden">
        {/* Editor Header - document info and display mode */}
        <EditorHeader
          documentName={editor.document?.name || "Untitled"}
          isDirty={editor.isDirty}
          fileSize={editor.data.length}
          isReadOnly={editor.document?.metadata.isBuiltIn}
          displaySettings={editor.displaySettings}
          onDisplayModeChange={handleDisplayModeChange}
          className="flex-shrink-0"
        />

        {/* Main content area with sidebars */}
        <div className="flex-1 min-h-0 overflow-hidden">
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
            {/* Main hex view area */}
            {editor.document && editor.data.length > 0 ? (
              <div className="h-full w-full overflow-hidden bg-retro-dark">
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
          </ToolContent>
        </div>

        {/* History Slider - full width */}
        <BinaryHistorySlider
          history={editor.history}
          currentIndex={editor.historyIndex}
          onJump={editor.jumpToHistory}
          canRedo={editor.canRedo}
          totalEntries={editor.totalHistoryEntries}
          onClear={() => modals.open("clearHistory")}
        />

        {/* Editor Footer (status bar) - full width */}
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

      {/* Snapshots Modal */}
      <SnapshotsModal
        isOpen={modals.isOpen("snapshots")}
        onClose={() => modals.close("snapshots")}
        snapshots={snapshots.snapshots}
        loading={snapshots.loading}
        count={snapshots.count}
        maxSnapshots={snapshots.maxSnapshots}
        isAtCapacity={snapshots.isAtCapacity}
        onCreateSnapshot={handleCreateSnapshot}
        onRestoreSnapshot={handleRestoreSnapshot}
        onDeleteSnapshot={handleDeleteSnapshot}
        onRenameSnapshot={handleRenameSnapshot}
      />

      {/* Share Modal */}
      <ShareModal
        isOpen={modals.isOpen("share")}
        onClose={() => modals.close("share")}
        name={editor.document?.name || "Untitled"}
        data={editor.data}
        description={editor.document?.metadata.description}
      />

      {/* Clear History Dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("clearHistory")}
        title="Clear History"
        message="Are you sure you want to clear all undo/redo history? This action cannot be undone."
        confirmLabel="Clear History"
        cancelLabel="Cancel"
        onConfirm={handleClearHistoryConfirm}
        onCancel={() => modals.close("clearHistory")}
        variant="danger"
      />

      {/* Delete Document Dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("deleteConfirm")}
        title="Delete Document"
        message="Are you sure you want to delete this document? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => modals.close("deleteConfirm")}
        variant="danger"
      />

      {/* Reset Dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("resetConfirm")}
        title="Reset Changes"
        message="Are you sure you want to discard all unsaved changes? This will revert to the last saved version."
        confirmLabel="Reset"
        cancelLabel="Cancel"
        onConfirm={handleReset}
        onCancel={() => modals.close("resetConfirm")}
        variant="danger"
      />

      {/* Metadata Edit Modal */}
      <MetadataEditModal
        isOpen={modals.isOpen("metadata")}
        onClose={() => modals.close("metadata")}
        metadata={editor.document?.metadata || null}
        onSave={handleSaveMetadata}
        isSaving={isSaving}
      />

      {/* Keyboard Shortcuts Help */}
      <KeyboardShortcutsHelp
        isOpen={modals.isOpen("keyboardShortcuts")}
        onClose={() => modals.close("keyboardShortcuts")}
        shortcuts={shortcuts}
        formatShortcut={formatShortcut}
      />

      {/* Save As Modal */}
      <SaveAsModal
        isOpen={modals.isOpen("saveAs")}
        onClose={() => modals.close("saveAs")}
        currentName={editor.document?.name}
        onCheckNameExists={nameExists}
        onSave={handleSaveAsConfirm}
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
    return <div className="p-4 text-gray-500 text-sm">No document loaded</div>;
  }

  return (
    <div className="p-4 space-y-4 text-sm">
      <div>
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">File Name</div>
        <div className="text-white font-medium truncate">{document.metadata.fileName || document.name}</div>
      </div>

      <div>
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">File Size</div>
        <div className="text-white">{formatFileSize(document.data.length)}</div>
        <div className="text-gray-500 text-xs">{document.data.length.toLocaleString()} bytes</div>
      </div>

      {selection && (
        <div>
          <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">Selection</div>
          <div className="text-retro-cyan text-xs font-mono">
            {formatSelectionRange(selection.start, selection.end, displaySettings.offsetBase)}
          </div>
        </div>
      )}

      <div className="pt-4 border-t border-retro-grid/30">
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-2">Checksums</div>
        <div className="text-gray-400 text-xs italic">Not calculated yet</div>
      </div>
    </div>
  );
}

interface DataInspectorPanelProps {
  document: BinaryDocument | null;
  selection: ByteSelection | null;
  displaySettings: DisplaySettings;
}

function DataInspectorPanel({ document, selection, displaySettings }: DataInspectorPanelProps) {
  if (!document || !selection) {
    return <div className="p-4 text-gray-500 text-sm">Select bytes to inspect their values</div>;
  }

  // Get the selected bytes (up to 8 for display)
  const startOffset = Math.min(selection.start, selection.end);
  const selectedBytes = document.data.slice(startOffset, startOffset + 8);

  if (selectedBytes.length === 0) {
    return <div className="p-4 text-gray-500 text-sm">No bytes selected</div>;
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
            ? (selectedBytes[0] > 127 ? selectedBytes[0] - 256 : selectedBytes[0]).toString()
            : "-"
        }
      />
      <InspectorRow label="hex" value={selectedBytes[0]?.toString(16).toUpperCase().padStart(2, "0") ?? "-"} />
      <InspectorRow label="binary" value={selectedBytes[0]?.toString(2).padStart(8, "0") ?? "-"} />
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
        <ChipIcon className="w-16 h-16 mx-auto text-gray-600 mb-4" />
        <p className="text-gray-400 mb-4">No file loaded</p>
        <Button variant="pink" onClick={onOpenFile}>
          Open File
        </Button>
      </div>
    </div>
  );
}
