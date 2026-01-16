"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ToolLayout,
  ToolContent,
} from "@/components/layout/ToolLayout";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ToolbarItem } from "@/components/ui/ResponsiveToolbar";
import { useToast } from "@/hooks/useToast";
import { useBinaryEditor } from "@/hooks/binary-editor/useBinaryEditor";
import { useBinarySnapshots } from "@/hooks/binary-editor/useBinarySnapshots";
import { useBinaryLibrary } from "@/hooks/binary-editor/useBinaryLibrary";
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
import { BinaryHistorySlider } from "@/components/binary-editor/toolbar/BinaryHistorySlider";
import { SnapshotsModal } from "@/components/binary-editor/modals/SnapshotsModal";
import { ShareModal } from "@/components/binary-editor/modals/ShareModal";
import { MetadataEditModal } from "@/components/binary-editor/modals/MetadataEditModal";
import { KeyboardShortcutsHelp } from "@/components/binary-editor/help/KeyboardShortcutsHelp";
import { useKeyboardShortcuts } from "@/hooks/binary-editor/useKeyboardShortcuts";

// Toolbar Icons
const Icons = {
  newDoc: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
    </svg>
  ),
  open: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
    </svg>
  ),
  save: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
    </svg>
  ),
  saveAs: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16v2a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2m3-2h6l5 5v11M14 3v5h5" />
    </svg>
  ),
  export: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  ),
  undo: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
    </svg>
  ),
  redo: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" />
    </svg>
  ),
  cut: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243 4.243 3 3 0 004.243-4.243zm0-5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z" />
    </svg>
  ),
  copy: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
  ),
  paste: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
  ),
  search: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  ),
  goTo: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 9l3 3m0 0l-3 3m3-3H8m13 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  bookmark: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
    </svg>
  ),
  checksum: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
  compare: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
    </svg>
  ),
  snapshots: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  share: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
    </svg>
  ),
  metadata: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
    </svg>
  ),
  help: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  duplicate: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
  ),
  delete: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  ),
  reset: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  ),
  import: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
    </svg>
  ),
  tips: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
    </svg>
  ),
};

/**
 * Main editor view for the Binary ROM Editor
 */
export function EditView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { showToast } = useToast();
  const { getById, loadCharacterRom, save, deleteDocument } = useBinaryLibrary();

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
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [_showTipsOverlay, setShowTipsOverlay] = useState(false);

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
          // Check for character set ID in URL params (from character editor link)
          const charSetId = searchParams.get("charSetId");
          if (charSetId) {
            const doc = await loadCharacterRom(charSetId);
            if (doc) {
              setInitialDocument(doc);
              showToast(`Opened character ROM`, "success");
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
                showToast(`Opened ${doc.name}`, "success");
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
      setShowDeleteConfirm(false);
    }
  }, [editor.document, deleteDocument, router, showToast]);

  // Handle reset (discard unsaved changes)
  const handleReset = useCallback(() => {
    if (!originalDocument) return;
    editor.loadDocument(originalDocument);
    setShowResetConfirm(false);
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
        onClick: () => setShowDeleteConfirm(true),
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
        onClick: () => setShowResetConfirm(true),
        disabled: !editor.isDirty,
        tooltip: "Discard all unsaved changes",
        shortcut: "Ctrl+Alt+R",
        priority: 2,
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
        onClick: () => setShowTipsOverlay(true),
        tooltip: "Tips & tricks",
        priority: 0,
      },
      {
        id: "help",
        label: "Help",
        icon: Icons.help,
        onClick: () => setShowKeyboardShortcuts(true),
        tooltip: "Keyboard shortcuts",
        shortcut: "?",
        priority: 3,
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
      toolbar={toolbarActions}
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
              <div className="h-full overflow-hidden bg-retro-dark">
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
          onClear={() => setShowClearHistoryDialog(true)}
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

      {/* Delete Document Dialog */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Document"
        message="Are you sure you want to delete this document? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
        variant="danger"
      />

      {/* Reset Dialog */}
      <ConfirmDialog
        isOpen={showResetConfirm}
        title="Reset Changes"
        message="Are you sure you want to discard all unsaved changes? This will revert to the last saved version."
        confirmLabel="Reset"
        cancelLabel="Cancel"
        onConfirm={handleReset}
        onCancel={() => setShowResetConfirm(false)}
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
