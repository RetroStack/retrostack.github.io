"use client";

import { plainQuote } from "@/core/agent/lib/confirmText";
import { ITEM_MESSAGES, deleteItemsQuestion } from "@/core/library/lib/messages";
import { couldNot } from "@/core/lib/storage/storageErrors";
import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { EditorPageLayout } from "@/core/editor/layout/EditorPageLayout";
import { AutoSaveFailedBadge } from "@/core/editor/components/AutoSaveFailedBadge";
import { useAutoSaveFailureNotice } from "@/core/editor/hooks/useAutoSaveFailureNotice";
import type { EditorResponsiveConfig } from "@/core/editor/lib/types";
import {
  HeaderFileSize,
  HeaderDisplayModeSelector,
  HeaderRangeSelectToggle,
  HeaderViewSettings,
  StatusLeft,
  StatusRight,
} from "@/tools/binary-editor/views/edit/components/EditorSlots";
import { EmptyState } from "@/tools/binary-editor/views/edit/components/EmptyState";
import { FileInfoPanel } from "@/tools/binary-editor/views/edit/components/FileInfoPanel";
import { DataInspectorPanel } from "@/tools/binary-editor/views/edit/components/DataInspectorPanel";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { OPEN_FILE_OVER_CHANGES, RESET_TO_LAST_SAVED } from "@/tools/binary-editor/lib/confirmQuestions";
import { useEditorDocumentActions } from "@/core/editor/hooks/useEditorDocumentActions";
import { useToast } from "@/core/components/toast/useToast";
import { useModalManager } from "@/core/hooks/useModalManager";
import { useBinaryEditor } from "@/tools/binary-editor/hooks/useBinaryEditor";
import { useBinarySnapshots } from "@/tools/binary-editor/hooks/useBinarySnapshots";
import { useBinaryLibrary } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { CharacterRomSyncError, isCharacterRomDocument } from "@/tools/binary-editor/lib/integration/characterRomAdapter";
import {
  type BinaryDocument,
  createEmptyDocument,
} from "@/tools/binary-editor/lib/types";
import { undecodedFileMessage } from "@/tools/binary-editor/lib/import/openFile";
import { base64ToBytes } from "@/tools/binary-editor/lib/utils/conversion";
import {
} from "@/tools/binary-editor/lib/utils/crossNavigation";
import { parseHighlightParams, takePendingFile, takeReturnFile, type RomLoadAddresses } from "@/core/lib/rom/handoff";
import { HexDataGrid } from "@/tools/binary-editor/views/edit/components/HexDataGrid";
import { CharacterRomPanel } from "@/tools/binary-editor/views/edit/components/CharacterRomPanel";
import { SearchResultsPanel } from "@/tools/binary-editor/views/edit/components/SearchResultsPanel";
import { BookmarksPanel } from "@/tools/binary-editor/views/edit/components/BookmarksPanel";
import { useBookmarks } from "@/tools/binary-editor/hooks/useBookmarks";
import { useBinarySearch } from "@/tools/binary-editor/hooks/useBinarySearch";
import { SearchModal } from "@/tools/binary-editor/views/edit/modals/SearchModal";
import { SnapshotsModal } from "@/tools/binary-editor/views/edit/modals/SnapshotsModal";
import { ShareModal } from "@/tools/binary-editor/views/edit/modals/ShareModal";
import { MetadataEditModal } from "@/tools/binary-editor/components/modals/MetadataEditModal";
import { SaveAsModal } from "@/tools/binary-editor/views/edit/modals/SaveAsModal";
import { KeyboardShortcutsHelp } from "@/tools/binary-editor/components/help/KeyboardShortcutsHelp";
import { TipsOverlay } from "@/tools/binary-editor/components/help/TipsOverlay";
import { GoToOffsetModal } from "@/tools/binary-editor/views/edit/modals/GoToOffsetModal";
import { useToolTipsOverlay } from "@/core/hooks/useToolContext";
import { useKeyboardShortcuts } from "@/tools/binary-editor/hooks/useKeyboardShortcuts";
import type { BinaryEditorModal } from "@/tools/binary-editor/lib/modals";
import { AUTO_SAVE_INTERVAL, MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";
import { useEditAgentTools } from "@/tools/binary-editor/views/edit/useEditAgentTools";
import { BookmarkIcon, ShieldCheckIcon, SpinnerIcon } from "@/core/components/icons/StatusIcons";
import { ClipboardIcon, CopyIcon } from "@/core/components/icons/ActionIcons";
import { ExportSetIcon, FileWithLinesIcon, PasteHexIcon, TrayDownloadIcon } from "@/core/components/icons/FileIcons";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { GoToIcon } from "@/core/components/icons/NavigationIcons";
import { CompareIcon, SearchIcon } from "@/core/components/icons/ViewIcons";
import { ChecksumModal } from "@/tools/binary-editor/components/modals/ChecksumModal";
import { fileTooLargeMessage, formatCount } from "@/core/lib/utils/formatting";
import { BINARY_EDITOR_PATH, COMPARE_PATH, editHref, exportHref, ROM_EXPORT_NEEDS_FILE, romExportHref, romExportId } from "@/tools/binary-editor/lib/library/documentActions";
import { ExportDocIcon } from "@/core/components/icons/OnboardingIcons";
import { BUILT_IN_NOT_DELETED, DETAILS_SAVED } from "@/tools/binary-editor/lib/messages";
import { createLogger } from "@/core/lib/log";
import { documentFromOpenedFile, fittingTemplates, templateRegions } from "@/tools/binary-editor/lib/analysis/templates";
import { selectionFileName } from "@/tools/binary-editor/lib/export/download";
import { settingsStorage } from "@/tools/binary-editor/lib/storage/settings";
import { ROM_FILE_ACCEPT } from "@/tools/binary-editor/lib/romFiles";

const log = createLogger("binary-editor");

/**
 * The stored document a link names: `id` as the library and the editor write
 * it, or `file` as Files does. They are one id: a document is its file.
 */
const documentIdIn = (params: { get(name: string): string | null }): string | null => params.get("id") ?? params.get("file");

/**
 * Small-screen behaviour.
 *
 * The history slider and status bar stay on: both carry information a narrow
 * screen still needs - where the cursor is, and whether the document is
 * modified. No panels of its own here: the two sidebars are the sheets. The
 * layout opens each from the bar at the bottom, File Info with the bookmarks
 * and Tools with the search results, the inspector and the character ROM.
 */
const RESPONSIVE_CONFIG: EditorResponsiveConfig = {
  showHistorySlider: true,
  showStatusBar: true,
};

/*
 * The shared default reads "Your changes will be lost." That is not what
 * happens here: `useBinaryEditor` flushes any pending auto-save when the
 * editor unmounts or the page unloads, so leaving *keeps* the edits. The
 * warning was telling the user the opposite of the truth, and a user who
 * left expecting to discard their work found it waiting for them.
 *
 * If either half changes, change both: the flush is deliberate (see the
 * comment above the beforeunload handler in useBinaryEditor.ts) because
 * the interval timer alone dropped whatever it had not yet written.
 */
const LEAVE_WARNING = {
  title: "Leave the editor?",
  message:
    "Your changes have not been saved to a version yet, but they are kept in the document — you will find them here when you come back. To throw them away instead, use Reset before leaving.",
  confirmLabel: "Leave",
};

/**
 * For a character ROM the save on leaving cannot write: a built-in set, or a
 * ROM whose size was changed. The usual warning would promise to keep the
 * changes, and they would be gone.
 */
const LEAVE_WARNING_UNSAVABLE = {
  title: "Leave the editor?",
  message:
    "These changes cannot be saved into the character set this ROM belongs to, so leaving loses them. To keep them, stay and use Save As.",
  confirmLabel: "Leave",
};

/**
 * Main editor view for the Binary ROM Editor
 */
export function Page() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { showToast } = useToast();
  const { getById, loadCharacterRom, saveAs, deleteDocument, nameExists, documentStorage } = useBinaryLibrary();

  // Initial document loading state
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [initialDocument, setInitialDocument] = useState<BinaryDocument | null>(null);
  /*
   * The id of the document the library holds: the one it opened, or the one a
   * write put there. A file opened from disk has another id until it is saved,
   * and came in unchanged, so nothing said it needed saving and Save was off.
   */
  const [storedId, setStoredId] = useState<string | null>(null);
  /** The library holds this document: note that, and write it down for the library's Recently opened. */
  const inLibraryNow = useCallback((doc: { id: string; name: string }) => {
    setStoredId(doc.id);
    // A convenience: a list that cannot be written must not get in the way of the document.
    void settingsStorage.addRecentFile(doc.id, doc.name).catch((error: unknown) => log.warn("the recent document could not be recorded:", error));
  }, []);

  // Use the main binary editor hook
  const editor = useBinaryEditor({
    initialDocument: initialDocument,
    autoSaveInterval: AUTO_SAVE_INTERVAL,
    // A character ROM is written into its character set, anything else into the binary store.
    documentStorage,
    onSave: (doc) => {
      showToast(`Saved ${doc.name}`, "success");
    },
    onClipboardError: (message) => showToast(message, "error"),
    // Shown on whichever page comes next: the toasts outlive this one.
    onExitSaveError: (doc, reason) => showToast(`Your last changes to "${doc.name}" were not saved: ${reason}`, "error"),
    // The URL names the stored document the editor holds. A handed-over file, a new
    // document or a file opened here has no URL of its own until it is stored; without
    // one, a reload after saving found an empty editor, or the document opened before.
    onPersist: (doc) => {
      inLibraryNow(doc);
      const named = searchParams.get("charSetId") ? `char-${searchParams.get("charSetId")}` : documentIdIn(searchParams);
      if (named === doc.id) return;
      const params = new URLSearchParams(searchParams);
      params.delete("charSetId");
      params.delete("file");
      params.set("id", doc.id);
      router.replace(`${BINARY_EDITOR_PATH}/edit?${params}`);
    },
  });

  /*
   * The document is read through a ref, not from the render scope.
   *
   * `SaveAsModal` captures `onSave` when its own `handleSave` is memoised, and
   * that snapshot can be older than the page's current render - confirming the
   * dialog was reaching a closure built before the document finished loading,
   * where `editor.document` is still null. The early return then resolved
   * without writing, and `handleSave` closes the dialog unconditionally
   * afterwards, so a lost save was indistinguishable from a successful one.
   *
   * A ref cannot go stale, so the handler always sees the document the page is
   * actually showing. The null branch is now defensive rather than reachable -
   * every load path ends at `createEmptyDocument()` - but it reports instead of
   * returning silently, because a silent return there is what hid this for as
   * long as it did.
   *
   * The load effect reads it too, to tell whether the URL names the document
   * the editor already holds.
   */
  const documentRef = useRef(editor.document);
  documentRef.current = editor.document;

  // A character ROM is saved into its set, which takes the bytes only at the
  // size it was opened with, and not at all when the set is built in.
  const [openedSize, setOpenedSize] = useState<number | null>(null);
  const openDocument = editor.document;
  const cannotKeepChanges =
    openDocument !== null &&
    isCharacterRomDocument(openDocument) &&
    (openDocument.metadata.isBuiltIn === true || (openedSize !== null && editor.data.length !== openedSize));
  const leaveWarning = cannotKeepChanges ? LEAVE_WARNING_UNSAVABLE : LEAVE_WARNING;

  // Auto-save runs unattended every 30 seconds. When it cannot write - a full
  // store, or a character set that will not take these bytes - say so once,
  // and keep saying so in the status bar.
  const autoSaveFailure = editor.autoSaveError ? `Auto-save failed: ${editor.autoSaveError}` : null;
  useAutoSaveFailureNotice(autoSaveFailure !== null, autoSaveFailure ?? "");

  // Snapshots management
  const snapshots = useBinarySnapshots(editor.document?.id || null);

  // Bookmarks live on the document and persist with it: every change is
  // pushed into the editor's document state (marking it dirty), and loading a
  // document re-seeds the hook. The editor swallows the seeding echo.
  const bookmarks = useBookmarks({ onChange: editor.updateBookmarks });
  const bookmarksSeededForRef = useRef<string | null>(null);
  useEffect(() => {
    const id = editor.document?.id ?? null;
    if (id === bookmarksSeededForRef.current) return;
    bookmarksSeededForRef.current = id;
    bookmarks.importBookmarks(editor.document?.bookmarks ?? [], true);
  }, [editor.document, bookmarks]);

  // Tips overlay - shared auto-show/seen persistence via the tool context.
  const tipsOverlay = useToolTipsOverlay({
    enabled: !!editor.document,
  });

  // Search across the loaded bytes; navigating a match moves the cursor and
  // selects the matched range, which also scrolls the hex grid to it.
  const search = useBinarySearch({
    data: editor.data,
    onNavigateToMatch: (match) => {
      editor.setCursorOffset(match.offset);
      editor.setSelection({
        start: match.offset,
        end: match.offset + match.length - 1,
        anchor: match.offset,
      });
    },
  });

  // UI state
  const [highlightedRegion, setHighlightedRegion] = useState<{
    start: number;
    end: number;
  } | null>(null);
  // A tap extends the selection while this is on: what Shift does for a mouse, for a finger.
  const [rangeSelect, setRangeSelect] = useState(false);

  // Modal management - all modals in one place
  const modals = useModalManager<BinaryEditorModal>();

  // Save state
  const [isSaving, setIsSaving] = useState(false);

  /**
   * The document handed over through sessionStorage, decoded once.
   *
   * The handoff is one-shot: the effect below reads the two sessionStorage
   * keys and removes them so a refresh does not re-import the same file. Two
   * things make the effect run more than once for the same handoff, and both
   * have to see the same document:
   *
   * - React's development StrictMode invokes effects twice. Before the payload
   *   was cached, the second pass found the keys already gone and fell through
   *   to `createEmptyDocument()`, which is why the binary editor could not
   *   open a file under `next dev` while the production build was fine.
   * - The effect depends on `useBinaryLibrary`'s callbacks, and a re-run that
   *   decoded the payload again minted a new document - new id, new
   *   timestamps - which the effect after it handed to `editor.loadDocument`,
   *   resetting history, the dirty flag and the selection under the user.
   *
   * Caching the decoded document rather than the payload makes every run hand
   * the editor the same object, and `setInitialDocument` with the same object
   * is a no-op.
   */
  const pendingDocumentRef = useRef<BinaryDocument | null>(null);

  // Load document on mount
  useEffect(() => {
    const loadDocument = async () => {
      setIsInitialLoading(true);
      // Which stored document is being opened, for the log.
      let opening: string | null = null;

      try {
        const charSetId = searchParams.get("charSetId");
        const docId = documentIdIn(searchParams);

        // A document the URL names is the one to show, whatever was handed over
        // before it. The handed-over file used to win every later run of this
        // load: after Save As the URL named the copy while the editor, and its
        // auto-save with it, stayed with the file.
        if (charSetId || docId) pendingDocumentRef.current = null;

        // The editor already holds it: the URL takes a document's id once it is
        // stored (see `onPersist`). Loading it again would throw away the undo
        // history and the selection.
        if (docId && documentRef.current?.id === docId) return;

        // A file staged by the landing page or library; consumed on read so a
        // refresh does not re-import it. Not when the URL names a document.
        if (!pendingDocumentRef.current && !charSetId && !docId) {
          // The way back from a region's import says so: the file was kept for it, and for no other visit.
          const pending = (searchParams.get("return") ? takeReturnFile() : null) ?? takePendingFile();
          if (pending) {
            const bytes = base64ToBytes(pending.data);
            if (!bytes) {
              throw new Error("Failed to decode file data");
            }
            pendingDocumentRef.current = documentFromOpenedFile({ name: pending.fileName } as File, bytes, pending.addresses);
          }
        }

        if (pendingDocumentRef.current) {
          setInitialDocument(pendingDocumentRef.current);
        } else {
          // Check for character set ID in URL params (from character editor link)
          if (charSetId) {
            opening = `char-${charSetId}`;
            const doc = await loadCharacterRom(charSetId, { rethrow: true });
            if (doc) {
              inLibraryNow(doc);
              setInitialDocument(doc);
            } else {
              throw new Error("Character ROM not found");
            }
          } else {
            // Check for document ID in URL params
            if (docId) {
              opening = docId;
              // Check if this is a character ROM (IDs start with 'char-')
              // Asked for with `rethrow`, so a store that could not be read
              // is told apart from a document that is not there.
              const doc = docId.startsWith("char-")
                ? await loadCharacterRom(docId.replace("char-", ""), { rethrow: true })
                : await getById(docId, { rethrow: true });

              if (doc) {
                inLibraryNow(doc);
                setInitialDocument(doc);
              } else {
                showToast("Could not open this document: it no longer exists.", "error");
                setInitialDocument(createEmptyDocument());
              }
            } else {
              // Create empty document
              setInitialDocument(createEmptyDocument());
            }
          }
        }
      } catch (error) {
        log.error(`document "${opening ?? "(handed over)"}" could not be opened:`, error);
        showToast(
          `Could not open this document: ${error instanceof Error && error.message ? error.message : "it could not be read."}`,
          "error",
        );
        setInitialDocument(createEmptyDocument());
      } finally {
        setIsInitialLoading(false);
      }
    };

    loadDocument();
  }, [searchParams, showToast, getById, loadCharacterRom, inLibraryNow]);

  // Load document into editor when initialDocument is set
  useEffect(() => {
    if (initialDocument && !isInitialLoading) {
      editor.loadDocument(initialDocument);
      setOpenedSize(initialDocument.data.length);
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

  /*
   * A link may name bytes to show: `highlight=<first>-<last>`, which the way
   * back from a region's import carries. They are selected once the document
   * is open, whichever way it was opened, and once: what the user selects
   * afterwards is theirs. It was read only for a file handed over, where
   * nothing wrote it, and after `loadDocument` had been asked to select
   * against the length of the document before.
   */
  const highlightShown = useRef<string | null>(null);
  const documentId = editor.document?.id;
  const dataLength = editor.data.length;
  useEffect(() => {
    const asked = searchParams.get("highlight");
    if (!asked || !documentId || dataLength === 0 || isInitialLoading) return;
    const shown = `${documentId}|${asked}`;
    if (highlightShown.current === shown) return;
    highlightShown.current = shown;
    const range = parseHighlightParams(searchParams);
    if (range && range.start < dataLength) handleSelectRegion(range.start, Math.min(range.end, dataLength - 1) + 1);
  }, [searchParams, documentId, dataLength, isInitialLoading, handleSelectRegion]);

  /**
   * Commit one byte typed into the hex grid.
   *
   * The grid reports a single value; `overwrite` takes a byte range, so this is
   * the adapter between them. It is not a straight prop pass - wiring
   * `editor.overwrite` directly does not typecheck, which is part of why this
   * was never connected: `overwrite` had no caller anywhere outside its own hook.
   */
  const handleByteEdit = useCallback(
    (offset: number, value: number) => {
      editor.overwrite(offset, new Uint8Array([value]), `Edit byte at 0x${offset.toString(16).toUpperCase()}`);
    },
    [editor],
  );

  // Open a file in place of the document, as the file picker and its agent tool do.
  const openFile = useCallback(
    async (file: File) => {
      await editor.loadFile(file);
      setHighlightedRegion(null);
    },
    [editor],
  );

  /**
   * A file chosen in the picker while the document holds unsaved changes.
   * Opening clears the unsaved flag and the auto-save with it, so nothing
   * replaces the document until the question is answered - the question an
   * agent's call is asked.
   */
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const isDirty = editor.isDirty;

  const openOrReport = useCallback(
    async (file: File) => {
      try {
        await openFile(file);
        return true;
      } catch (error) {
        log.error(`file "${file.name}" could not be opened:`, error);
        showToast(undecodedFileMessage(error) ?? couldNot("open the file", error), "error");
        return false;
      }
    },
    [openFile, showToast],
  );

  /** A file the user gave, from the picker or dropped on the empty editor. */
  const takeFile = useCallback(
    async (file: File) => {
      // Refused here, before the question about unsaved changes: a file that
      // will not be opened puts nothing at risk.
      if (file.size > MAX_FILE_SIZE) {
        showToast(fileTooLargeMessage(MAX_FILE_SIZE), "error");
        return;
      }

      if (isDirty) setPendingFile(file);
      else await openOrReport(file);
    },
    [isDirty, openOrReport, showToast],
  );

  // Handle file open
  const handleOpenFile = useCallback(async () => {
    const input = window.document.createElement("input");
    input.type = "file";
    input.accept = ROM_FILE_ACCEPT;

    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) void takeFile(file);
    };

    input.click();
  }, [takeFile]);

  // Handle save; whether it saved
  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      await editor.save();
      return true;
    } catch (error) {
      log.error("the document could not be saved:", error);
      // A character ROM that cannot go into its set says why, and what to do instead.
      showToast(error instanceof CharacterRomSyncError ? error.message : couldNot("save the document", error), "error");
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [editor, showToast]);

  // Handle save as - open modal
  const handleSaveAs = useCallback(() => {
    modals.open("saveAs");
  }, []);

  /** Save As without leaving: the new document's id, or null when there is no document. */
  const saveDocumentAs = useCallback(
    async (newName: string, description?: string) => {
      const document = documentRef.current;
      if (!document) {
        showToast("No document to save", "error");
        return null;
      }

      const newId = await saveAs(document, newName, { description });
      showToast(`Saved as "${newName}"`, "success");
      return newId;
    },
    [saveAs, showToast],
  );

  const handleSaveAsConfirm = useCallback(
    async (newName: string, description?: string) => {
      const newId = await saveDocumentAs(newName, description);
      if (newId) router.push(editHref(newId));
    },
    [saveDocumentAs, router],
  );

  // Handle new document
  // To the New page: the library, where this led, is where Back leads.
  const handleNewDocument = useCallback(() => {
    router.push(`${BINARY_EDITOR_PATH}/add`);
  }, [router]);

  /** Duplicate without leaving: the copy's id, or null when there is nothing to copy. Throws when the save fails. */
  const duplicateOpenDocument = useCallback(
    async (name?: string) => {
      if (!editor.document) return null;
      const newId = await saveAs(editor.document, name ?? `${editor.document.name} (Copy)`);
      showToast(ITEM_MESSAGES.duplicated(editor.document.name), "success");
      return newId;
    },
    [editor.document, saveAs, showToast],
  );

  // Handle duplicate
  const handleDuplicate = useCallback(async () => {
    try {
      const newId = await duplicateOpenDocument();
      if (newId) router.push(editHref(newId));
    } catch (error) {
      log.error("the document could not be duplicated:", error);
      showToast(couldNot("duplicate the document", error), "error");
    }
  }, [duplicateOpenDocument, router, showToast]);

  /** Delete without leaving: whether the document was deleted. Throws when the delete fails. */
  const deleteOpenDocument = useCallback(async () => {
    if (!editor.document) return false;
    // Don't allow deleting built-in documents
    if (editor.document.metadata.isBuiltIn) {
      showToast(BUILT_IN_NOT_DELETED, "error");
      return false;
    }
    // A character set seen as a ROM has no record of its own here. Deleting
    // it said "Document deleted" and removed nothing.
    if (isCharacterRomDocument(editor.document)) {
      showToast("This ROM is a character set. Delete it in the Character ROM Editor.", "error");
      return false;
    }
    await deleteDocument(editor.document.id);
    showToast(ITEM_MESSAGES.deleted(editor.document.name), "success");
    return true;
  }, [editor.document, deleteDocument, showToast]);

  // Handle delete
  const handleDelete = useCallback(async () => {
    try {
      if (await deleteOpenDocument()) router.push(BINARY_EDITOR_PATH);
    } catch (error) {
      log.error("the document could not be deleted:", error);
      showToast(couldNot("delete the document", error), "error");
    } finally {
      modals.close("deleteConfirm");
    }
  }, [deleteOpenDocument, router, showToast]);

  // Handle reset: back to the document as it was last saved
  const handleReset = useCallback(() => {
    const saved = editor.revertToSaved();
    if (!saved) return;
    // The bookmark list is seeded when a document with another id arrives.
    // This is the same document, so its saved bookmarks are put back by hand.
    bookmarks.importBookmarks(saved.bookmarks ?? [], true);
    modals.close("resetConfirm");
    showToast("Changes discarded", "success");
  }, [editor, bookmarks, showToast]);

  // Handle import binary
  const handleImport = useCallback(() => {
    router.push(`${BINARY_EDITOR_PATH}/import`);
  }, [router]);

  // The built-in ROM templates that fit the open file: known by its header, or guessed from its size and name.
  const fileName = editor.document ? editor.document.metadata.fileName || editor.document.name : "";
  const templateFits = useMemo(() => (fileName ? fittingTemplates(editor.data, fileName) : []), [editor.data, fileName]);

  /** Lay a fitting template out as the document's regions; null when it is not one that fits. */
  const applyTemplate = useCallback(
    (templateId: string) => {
      const fit = templateFits.find((entry) => entry.template.id === templateId);
      if (!fit) return null;
      const regions = templateRegions(fit.template, editor.data.length);
      editor.updateRegions(regions);
      return regions;
    },
    [templateFits, editor],
  );
  const removeRegions = useCallback(() => editor.updateRegions([]), [editor]);

  const inLibrary = editor.document !== null && editor.document.id === storedId;
  // A file with bytes that the library does not hold: Save takes it there, changed or not.
  const notInLibrary = editor.document !== null && editor.data.length > 0 && !inLibrary;

  /*
   * What "Back to Binary Editor" leads to from the import of one of this
   * document's regions: the document, where the library holds it. A file it
   * does not hold is kept whole for the way back, with where its bytes go.
   */
  const openMetadata = editor.document?.metadata;
  const regionReturnsTo = useMemo<{ documentId?: string; addresses?: RomLoadAddresses }>(() => {
    if (!openMetadata) return {};
    if (inLibrary) return { documentId: openMetadata.id };
    const { baseAddress, entryPoint, header } = openMetadata;
    const addresses = { ...(baseAddress !== undefined && { baseAddress }), ...(entryPoint !== undefined && { entryPoint }), ...(header !== undefined && { header }) };
    return Object.keys(addresses).length > 0 ? { addresses } : {};
  }, [openMetadata, inLibrary]);

  /**
   * Where the open document's exporter is, or null when there is none to go
   * to. The exporter reads the library's copy, so unsaved changes are saved
   * first, and a failed save stays here with Save's own report.
   */
  const exporterHref = useCallback(async () => {
    const doc = editor.document;
    if (!doc || !inLibrary) return null;
    if (editor.isDirty && !doc.metadata.isBuiltIn && !(await handleSave())) return null;
    return exportHref(doc.id);
  }, [editor.document, editor.isDirty, inLibrary, handleSave]);

  /**
   * Export: to the page of formats, as the library's Export goes. It used to
   * download the bytes at once here, with the formats under Export As, so one
   * word meant two things on two pages.
   */
  const handleExport = useCallback(async () => {
    const href = await exporterHref();
    if (href) router.push(href);
  }, [exporterHref, router]);

  /**
   * Where ROM Export is with the open document as its ROM: saved first, as
   * for the exporter, since the wizard reads the stored document. Null when
   * the save failed; a refusal when the document is not a file in Files,
   * which is where the wizard reads it.
   */
  const romExportTarget = useCallback(async (): Promise<{ href: string } | { refusal: string } | null> => {
    const doc = editor.document;
    if (!doc || !inLibrary) return null;
    if (editor.isDirty && !doc.metadata.isBuiltIn && !(await handleSave())) return null;
    const id = romExportId(doc);
    const isFile = (await getFileSystem().catch(() => null))?.statById(id)?.kind === "file";
    return isFile ? { href: romExportHref(id) } : { refusal: ROM_EXPORT_NEEDS_FILE };
  }, [editor.document, editor.isDirty, inLibrary, handleSave]);

  const handleRomExport = useCallback(async () => {
    const target = await romExportTarget();
    if (!target) return;
    if ("refusal" in target) showToast(target.refusal, "info");
    else router.push(target.href);
  }, [romExportTarget, router, showToast]);

  /**
   * Where the compare view is, with the open document as its original when
   * the library holds it: that view reads the library's copy too, so it is
   * saved first. Null when it could not be. A file the library does not
   * hold, or no bytes at all, goes to the view as it was: two files to give.
   */
  const compareHref = useCallback(async () => {
    const doc = editor.document;
    if (!doc || !inLibrary || editor.data.length === 0) return COMPARE_PATH;
    if (editor.isDirty && !doc.metadata.isBuiltIn && !(await handleSave())) return null;
    return `${COMPARE_PATH}?id=${encodeURIComponent(doc.id)}`;
  }, [editor.document, editor.data.length, editor.isDirty, inLibrary, handleSave]);

  const handleCompare = useCallback(async () => {
    const href = await compareHref();
    if (href) router.push(href);
  }, [compareHref, router]);

  /** Save the selected bytes as a file named for where they are from. */
  const handleExportSelection = useCallback(() => {
    const { document: doc, selection } = editor;
    if (!doc || !selection) return;
    editor.exportSelection(selectionFileName(doc, Math.min(selection.start, selection.end), Math.max(selection.start, selection.end)));
  }, [editor]);

  /** Download: the bytes as they are, as a file. What Export used to do. */
  const handleDownload = useCallback(() => {
    editor.exportFile();
    showToast("File downloaded", "success");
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
        showToast(snapshots.lastActionError() ?? couldNot("create the snapshot"), "error");
      }
      return created;
    },
    [editor.data, snapshots, showToast],
  );

  const handleRestoreSnapshot = useCallback(
    async (snapshotId: string) => {
      const name = snapshots.snapshots.find((snapshot) => snapshot.id === snapshotId)?.name;
      const data = await snapshots.restoreSnapshot(snapshotId);
      if (!data || !editor.document) {
        showToast(snapshots.lastActionError() ?? couldNot("restore the snapshot"), "error");
        return false;
      }
      // One edit, not a document opened afresh: undo takes it back, and the
      // bytes count as unsaved, which they are until something stores them.
      editor.replaceData(data, name ? `Restore snapshot "${name}"` : "Restore snapshot");
      showToast(name ? `Restored: ${name}. Not saved yet.` : "Snapshot restored. Not saved yet.", "success");
      return true;
    },
    [snapshots, editor, showToast],
  );

  const handleDeleteSnapshot = useCallback(
    async (snapshotId: string) => {
      const deleted = await snapshots.deleteSnapshot(snapshotId);
      showToast(deleted ? "Snapshot deleted" : (snapshots.lastActionError() ?? couldNot("delete the snapshot")), deleted ? "success" : "error");
      return deleted;
    },
    [snapshots, showToast],
  );

  const handleDeleteAllSnapshots = useCallback(async () => {
    const deleted = await snapshots.deleteAllSnapshots();
    showToast(deleted ? "All snapshots deleted" : (snapshots.lastActionError() ?? couldNot("delete the snapshots")), deleted ? "success" : "error");
    return deleted;
  }, [snapshots, showToast]);

  const handleRenameSnapshot = useCallback(
    async (snapshotId: string, newName: string) => {
      const renamed = await snapshots.renameSnapshot(snapshotId, newName);
      if (!renamed) {
        showToast(snapshots.lastActionError() ?? couldNot("rename the snapshot"), "error");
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
      // Written first, with the bytes as they are, and only then taken into
      // the editor. This went through loadDocument and save(): the save wrote
      // the document from before the edit, so the new details were gone after
      // a reload, and loading started the undo history again. A write that
      // fails rejects here, and the dialog that called shows why.
      await editor.save({ name: metadata.name, metadata }, { quiet: true });
      editor.updateMetadata(metadata);
      modals.close("metadata");
      showToast(DETAILS_SAVED, "success");
    },
    [editor, showToast],
  );

  useEditAgentTools({
    editor,
    search,
    bookmarks,
    snapshots,
    editByte: handleByteEdit,
    selectRegion: handleSelectRegion,
    actions: {
      save: handleSave,
      saveAs: saveDocumentAs,
      saveMetadata: handleSaveMetadata,
      duplicate: duplicateOpenDocument,
      remove: deleteOpenDocument,
      reset: handleReset,
      clearHistory: handleClearHistoryConfirm,
      exportFile: handleDownload,
      exporterHref,
      romExportTarget,
      compareHref,
      exportSelection: handleExportSelection,
      applyTemplate,
      removeRegions,
      openFile,
      createSnapshot: handleCreateSnapshot,
      restoreSnapshot: handleRestoreSnapshot,
      renameSnapshot: handleRenameSnapshot,
      deleteSnapshot: handleDeleteSnapshot,
      deleteAllSnapshots: handleDeleteAllSnapshots,
    },
    leaveWarning,
    inLibrary,
    regionReturnsTo,
    templateFits,
    push: router.push,
  });

  // Keyboard shortcuts
  // Paste at the cursor overwrites and stops at the end of the document. What did
  // not fit used to be dropped without a word.
  const handlePaste = useCallback(async () => {
    const pasted = await editor.paste();
    if (!pasted || pasted.dropped === 0) return;
    const total = pasted.written + pasted.dropped;
    showToast(
      `Pasted ${pasted.written} of ${total} byte${total === 1 ? "" : "s"}. Paste overwrites, and stops at the end of the document.`,
      "warning",
    );
  }, [editor, showToast]);

  const { shortcuts, formatShortcut } = useKeyboardShortcuts({
    // Off while anything is open over the editor. The list this replaces
    // left out the three confirmations, so Ctrl+Z behind "Reset?" undid bytes.
    enabled: modals.activeModal === null && !tipsOverlay.isOpen,
    handlers: {
      open: handleOpenFile,
      save: handleSave,
      saveAs: handleSaveAs,
      export: () => void handleExport(),
      undo: editor.undo,
      redo: editor.redo,
      cut: editor.cut,
      copy: editor.copy,
      paste: handlePaste,
      pasteInsert: editor.pasteInsert,
      // The selection, removed without the clipboard: what Cut does after it has copied.
      delete: () => {
        editor.cutSelection("Delete");
      },
      toggleHex: () => handleDisplayModeChange("hex"),
      toggleAscii: () => editor.setDisplaySettings({ showAscii: !editor.displaySettings.showAscii }),
      checksums: () => modals.open("checksum"),
      compare: () => void handleCompare(),
      search: () => modals.open("search"),
      findNext: search.nextMatch,
      findPrev: search.previousMatch,
      redoAlt: editor.redo,
      selectAll: editor.selectAll,
      goToStart: () => editor.setCursorOffset(0),
      goToEnd: () => editor.setCursorOffset(Math.max(0, editor.data.length - 1)),
      goToOffset: () => modals.open("goToOffset"),
      help: () => modals.open("keyboardShortcuts"),
      toggleBookmark: () => bookmarks.toggleBookmark(editor.cursorOffset),
      nextBookmark: () => {
        const next = bookmarks.getNextBookmark(editor.cursorOffset);
        if (next) editor.setCursorOffset(next.offset);
      },
      prevBookmark: () => {
        const prev = bookmarks.getPrevBookmark(editor.cursorOffset);
        if (prev) editor.setCursorOffset(prev.offset);
      },
    },
  });

  // A toolbar hint is whatever key the tool really binds - or nothing.
  const shortcutHint = useCallback(
    (id: string) => {
      const shortcut = shortcuts.find((entry) => entry.id === id);
      return shortcut ? formatShortcut(shortcut) : "";
    },
    [shortcuts, formatShortcut],
  );

  // Toolbar actions for ResponsiveToolbar (aligned with Character Editor pattern)
  // Toolbar generated from the shared document-action catalogue rather than
  // hand-rolled. Beyond removing ~145 lines of duplication, this reconnects
  // three actions whose modals are already rendered here but which nothing
  // opened: snapshots, share and edit-metadata.
  const { toolbarItems: toolbarActions } = useEditorDocumentActions({
    documentName: editor.document?.name ?? "",
    isDirty: editor.isDirty,
    isReadOnly: editor.document?.metadata.isBuiltIn ?? false,
    canUndo: editor.canUndo,
    canRedo: editor.canRedo,
    handlers: {
      new: handleNewDocument,
      save: handleSave,
      saveAs: handleSaveAs,
      duplicate: handleDuplicate,
      delete: () => modals.open("deleteConfirm"),
      editMetadata: () => modals.open("metadata"),
      undo: editor.undo,
      redo: editor.redo,
      reset: () => modals.open("resetConfirm"),
      snapshots: () => modals.open("snapshots"),
      import: handleImport,
      export: () => void handleExport(),
      share: () => modals.open("share"),
      tips: tipsOverlay.open,
      keyboardShortcuts: () => modals.open("keyboardShortcuts"),
    },
    // The binary editor has no per-document notes.
    hidden: ["notes"],
    // Export goes to the page of formats, which reads the library's copy.
    tooltipOverrides: {
      export: inLibrary
        ? "Export as Intel HEX, S-record, a C array or assembly"
        : "Save the document to the library first: the other formats are exported from there",
    },
    // Hints derived from the tool's own bound shortcuts, so the tooltips can
    // never drift from the keys again; actions without a binding suppress the
    // catalogue default (this editor has no key for Snapshots or Share).
    shortcutOverrides: {
      save: shortcutHint("save"),
      saveAs: shortcutHint("saveAs"),
      export: shortcutHint("export"),
      undo: shortcutHint("undo"),
      redo: shortcutHint("redo"),
      keyboardShortcuts: shortcutHint("help"),
      new: "",
      duplicate: "",
      delete: "",
      editMetadata: "",
      reset: "",
      snapshots: "",
      import: "",
      share: "",
      tips: "",
    },
    // What had a key and no button, so no way to it by touch: each entry runs what its key runs.
    additionalActions: {
      edit: [
        {
          id: "copy",
          label: "Copy",
          tooltip: "Copy the selected bytes as hex",
          shortcut: shortcutHint("copy"),
          icon: <CopyIcon className="w-4 h-4" />,
          onClick: () => void editor.copy(),
          disabled: !editor.selection,
        },
        {
          id: "copyAsAscii",
          label: "Copy as ASCII",
          tooltip: "Copy the selected bytes as the text they spell",
          icon: <FileWithLinesIcon className="w-4 h-4" />,
          onClick: () => void editor.copyAsAscii(),
          disabled: !editor.selection,
        },
        {
          id: "paste",
          label: "Paste",
          tooltip: "Paste over the selection, or from the cursor on",
          shortcut: shortcutHint("paste"),
          icon: <ClipboardIcon className="w-4 h-4" />,
          onClick: () => void handlePaste(),
          disabled: editor.data.length === 0,
        },
        {
          id: "pasteInsert",
          label: "Paste & Insert",
          tooltip: "Paste without overwriting: the document grows",
          shortcut: shortcutHint("pasteInsert"),
          icon: <PasteHexIcon className="w-4 h-4" />,
          onClick: () => void editor.pasteInsert(),
        },
      ],
      tools: [
        {
          id: "find",
          label: "Find",
          tooltip: "Find bytes or text",
          shortcut: shortcutHint("search"),
          icon: <SearchIcon className="w-4 h-4" />,
          onClick: () => modals.open("search"),
          disabled: editor.data.length === 0,
        },
        {
          id: "goToOffset",
          label: "Go to Offset",
          tooltip: "Jump to an offset",
          shortcut: shortcutHint("goToOffset"),
          icon: <GoToIcon className="w-4 h-4" />,
          onClick: () => modals.open("goToOffset"),
          disabled: editor.data.length === 0,
        },
        {
          id: "toggleBookmark",
          label: "Toggle Bookmark",
          tooltip: "Bookmark the byte under the cursor, or remove its bookmark",
          shortcut: shortcutHint("toggleBookmark"),
          icon: <BookmarkIcon className="w-4 h-4" />,
          onClick: () => bookmarks.toggleBookmark(editor.cursorOffset),
          disabled: editor.data.length === 0,
        },
        {
          id: "checksums",
          label: "Checksums",
          tooltip: "CRC32, MD5, SHA-1 and SHA-256 of the file or of the selected bytes",
          shortcut: shortcutHint("checksums"),
          icon: <ShieldCheckIcon className="w-4 h-4" />,
          onClick: () => modals.open("checksum"),
          disabled: editor.data.length === 0,
        },
        {
          id: "compare",
          label: "Compare",
          tooltip: "Compare two ROM files, byte by byte",
          shortcut: shortcutHint("compare"),
          icon: <CompareIcon className="w-4 h-4" />,
          onClick: () => void handleCompare(),
        },
      ],
      "import-export": [
        {
          id: "exportSelection",
          label: "Export Selection",
          tooltip: "Save the selected bytes as a file",
          icon: <TrayDownloadIcon className="w-4 h-4" />,
          onClick: handleExportSelection,
          disabled: !editor.selection,
        },
        {
          id: "download",
          label: "Download",
          tooltip: "Download the bytes as they are, under the file's own name",
          icon: <ExportDocIcon className="w-4 h-4" />,
          onClick: handleDownload,
          disabled: editor.data.length === 0,
        },
        {
          id: "romExport",
          label: "ROM Export",
          tooltip: inLibrary
            ? "Lay this ROM out with others into one image, in ROM Export"
            : "Save the document to the library first: ROM Export reads it from there",
          icon: <ExportSetIcon className="w-4 h-4" />,
          onClick: () => void handleRomExport(),
          disabled: !inLibrary,
        },
      ],
    },
    // An empty document has nothing to duplicate or export, and the exporter reads the library's copy. One the library does not hold can be saved as it is.
    disabledOverrides: {
      duplicate: editor.data.length === 0,
      export: editor.data.length === 0 || !inLibrary,
      ...(notInLibrary && { save: false }),
    },
  });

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
    <>
      <EditorPageLayout
        toolName="Binary ROM Editor"
        pageTitle={editor.document?.name || "Binary ROM Editor"}
        documentName={editor.document?.name || "Untitled"}
        isDirty={editor.isDirty}
        isReadOnly={editor.document?.metadata.isBuiltIn}
        backPath={BINARY_EDITOR_PATH}
        showUnsavedWarning
        unsavedWarningTitle={leaveWarning.title}
        unsavedWarningMessage={leaveWarning.message}
        // The header has always revealed at 640px in this tool. The shared
        // default is `lg`, which would hide the filename on every phone and
        // tablet profile rather than just narrowing it.
        headerRevealBreakpoint="sm"
        headerInfoSlot={<HeaderFileSize fileSize={editor.data.length} />}
        headerControlsSlot={
          <div className="flex items-center gap-2">
            <HeaderDisplayModeSelector displaySettings={editor.displaySettings} onDisplayModeChange={handleDisplayModeChange} />
            <HeaderViewSettings displaySettings={editor.displaySettings} onChange={editor.setDisplaySettings} />
            <HeaderRangeSelectToggle active={rangeSelect} onToggle={() => setRangeSelect((on) => !on)} />
          </div>
        }
        toolbarItems={toolbarActions}
        // The hex grid is virtual-scrolled; without a clipping context on both
        // wrappers it scrolls the page instead of itself.
        contentWrapperClassName="overflow-hidden"
        mainAreaClassName="overflow-hidden"
        leftSidebar={
          <div className="flex flex-col h-full overflow-y-auto">
            <FileInfoPanel
              document={editor.document}
              variant="sidebar"
              showChecksums
              onOpenChecksums={() => modals.open("checksum")}
              templates={templateFits}
              onApplyTemplate={applyTemplate}
              onRemoveRegions={removeRegions}
              // A region ends on its last byte; the panel's selection takes the offset after it.
              onSelectRegion={(region) => handleSelectRegion(region.start, region.end + 1)}
            />
            {editor.document && editor.data.length > 0 && (
              <div className="border-t border-retro-grid/30">
                <BookmarksPanel
                  bookmarks={bookmarks.sortedBookmarks}
                  cursorOffset={editor.cursorOffset}
                  dataLength={editor.data.length}
                  displaySettings={editor.displaySettings}
                  sortBy={bookmarks.sortBy}
                  onSortChange={bookmarks.setSortBy}
                  onAddBookmark={bookmarks.addBookmark}
                  onUpdateBookmark={bookmarks.updateBookmark}
                  onRemoveBookmark={bookmarks.removeBookmark}
                  shortcutHint={shortcutHint}
                  // The panel has asked; a question that is confirmed says what was done.
                  onClearBookmarks={() => {
                    const cleared = bookmarks.sortedBookmarks.length;
                    bookmarks.clearBookmarks();
                    showToast(`Cleared ${formatCount(cleared, "bookmark")}`, "success");
                  }}
                  onNavigate={editor.setCursorOffset}
                  isMaxReached={bookmarks.isMaxReached}
                />
              </div>
            )}
          </div>
        }
        leftSidebarTitle="File Info & Bookmarks"
        leftSidebarCollapsible
        rightSidebar={
          <div className="flex flex-col h-full overflow-y-auto">
            {search.results && (
              <div className="border-b border-retro-grid/30">
                <SearchResultsPanel
                  results={search.results}
                  currentIndex={search.currentIndex}
                  onNext={search.nextMatch}
                  onPrevious={search.previousMatch}
                  onGoToMatch={search.goToMatch}
                  onClose={search.clear}
                  offsetBase={editor.displaySettings.offsetBase}
                  variant="sidebar"
                />
              </div>
            )}
            <DataInspectorPanel
              data={editor.data}
              selection={editor.selection}
              cursorOffset={editor.cursorOffset}
              displaySettings={editor.displaySettings}
              onEndianChange={(endianMode) => editor.setDisplaySettings({ endianMode })}
            />
            {editor.document && editor.data.length > 0 && (
              <div className="border-t border-retro-grid/30">
                <CharacterRomPanel
                  data={editor.data}
                  fileName={editor.document.metadata.fileName || editor.document.name}
                  onSelectRegion={handleSelectRegion}
                  highlightedRegion={highlightedRegion}
                  returnsTo={regionReturnsTo}
                />
              </div>
            )}
          </div>
        }
        rightSidebarTitle="Tools"
        rightSidebarWidth="280px"
        rightSidebarCollapsible
        historySliderProps={{
          history: editor.history,
          currentIndex: editor.historyIndex,
          onJump: editor.jumpToHistory,
          canRedo: editor.canRedo,
          totalEntries: editor.totalHistoryEntries,
          onClear: () => modals.open("clearHistory"),
        }}
        statusBarProps={{
          // Seven items across two clusters do not fit the balanced layout's
          // fixed 6rem outer slots.
          layout: "spread",
          leftSlot: (
            <StatusLeft
              cursorOffset={editor.cursorOffset}
              selection={editor.selection}
              displaySettings={editor.displaySettings}
              fileSize={editor.data.length}
              undoCount={editor.undoCount}
              redoCount={editor.redoCount}
              shortcutHint={shortcutHint}
            />
          ),
          rightSlot: (
            <span className="flex items-center gap-3">
              {autoSaveFailure && <AutoSaveFailedBadge label="Auto-save failed" detail={autoSaveFailure} />}
              <StatusRight
                fileSize={editor.data.length}
                isDirty={editor.isDirty}
                notInLibrary={notInLibrary}
                onShowShortcuts={() => modals.open("keyboardShortcuts")}
                shortcutHint={shortcutHint}
              />
            </span>
          ),
        }}
        responsiveConfig={RESPONSIVE_CONFIG}
      >
        {editor.document && editor.data.length > 0 ? (
          <div className="h-full w-full overflow-hidden bg-retro-dark">
            <HexDataGrid
              data={editor.data}
              displaySettings={editor.displaySettings}
              selection={editor.selection}
              cursorOffset={editor.cursorOffset}
              onSelectionChange={editor.setSelection}
              onCursorChange={editor.setCursorOffset}
              onByteEdit={handleByteEdit}
              rangeSelect={rangeSelect}
              // The grid has always drawn a modified byte in amber, and was never told which they are.
              modifiedOffsets={editor.modifiedOffsets}
              // The grid has always built a highlight map from these and the page
              // has never passed them, so a search reported its matches in the
              // sidebar while the grid showed none of them.
              searchMatches={search.results?.matches}
              currentMatchIndex={search.currentIndex}
              regions={editor.document.regions}
            />
          </div>
        ) : (
          <EmptyState onOpenFile={handleOpenFile} onFile={(file) => void takeFile(file)} />
        )}
      </EditorPageLayout>


      {/* Search Modal */}
      {modals.isOpen("search") && (
        <SearchModal
          isOpen
          onClose={() => modals.close("search")}
          query={search.query}
          onQueryChange={search.setQuery}
          onSearch={search.search}
          results={search.results}
          isSearching={search.isSearching}
          isValidPattern={search.isValidPattern}
          patternProblem={search.patternProblem}
          history={search.history}
          onClearHistory={() => void search.clearHistory()}
        />
      )}

      {/* Snapshots Modal */}
      {modals.isOpen("snapshots") && (
        <SnapshotsModal
          isOpen
          onClose={() => modals.close("snapshots")}
          snapshots={snapshots.snapshots}
          loading={snapshots.loading}
          loadError={snapshots.loadError}
          onRetry={snapshots.refresh}
          count={snapshots.count}
          maxSnapshots={snapshots.maxSnapshots}
          isAtCapacity={snapshots.isAtCapacity}
          onCreateSnapshot={handleCreateSnapshot}
          onRestoreSnapshot={handleRestoreSnapshot}
          onDeleteSnapshot={handleDeleteSnapshot}
          onDeleteAllSnapshots={handleDeleteAllSnapshots}
          onRenameSnapshot={handleRenameSnapshot}
        />
      )}

      {/* Share Modal */}
      {modals.isOpen("share") && (
        <ShareModal
          isOpen
          onClose={() => modals.close("share")}
          name={editor.document?.name || "Untitled"}
          data={editor.data}
          description={editor.document?.metadata.description}
        />
      )}

      {/* Clear History Dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("clearHistory")}
        title="Clear History"
        message="Are you sure you want to clear all undo/redo history? This action cannot be undone."
        confirmLabel="Clear History"
        cancelLabel="Cancel"
        onConfirm={handleClearHistoryConfirm}
        onCancel={() => modals.close("clearHistory")}
        variant="warning"
      />

      {/* Delete Document Dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("deleteConfirm")}
        {...deleteItemsQuestion([editor.document?.name ?? "this document"], "documents", plainQuote)}
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => modals.close("deleteConfirm")}
        variant="danger"
      />

      {/* Reset Dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("resetConfirm")}
        {...RESET_TO_LAST_SAVED}
        cancelLabel="Cancel"
        onConfirm={handleReset}
        onCancel={() => modals.close("resetConfirm")}
        variant="danger"
      />

      {/* Open File over unsaved changes */}
      <ConfirmDialog
        isOpen={pendingFile !== null}
        {...OPEN_FILE_OVER_CHANGES}
        cancelLabel="Cancel"
        onConfirm={async () => {
          const file = pendingFile;
          setPendingFile(null);
          if (file && (await openOrReport(file))) showToast(`Opened "${file.name}"`, "success");
        }}
        onCancel={() => setPendingFile(null)}
        variant="danger"
      />

      {/* Metadata Edit Modal */}
      {modals.isOpen("metadata") && (
        <MetadataEditModal
          isOpen
          onClose={() => modals.close("metadata")}
          metadata={editor.document?.metadata || null}
          onSave={handleSaveMetadata}
          isSaving={isSaving}
        />
      )}

      {/* Go To Offset */}
      {modals.isOpen("goToOffset") && (
        <GoToOffsetModal
          isOpen
          onClose={() => modals.close("goToOffset")}
          onGoTo={(offset) => {
            editor.setCursorOffset(offset);
            modals.close("goToOffset");
          }}
          currentOffset={editor.cursorOffset}
          dataLength={editor.data.length}
          defaultBase={editor.displaySettings.offsetBase}
        />
      )}

      {/* Checksums of the file, and of the selection where there is one: dragged either way, it is the same bytes. */}
      {modals.isOpen("checksum") && (
        <ChecksumModal
          isOpen
          onClose={() => modals.close("checksum")}
          data={editor.data}
          selection={
            editor.selection && {
              ...editor.selection,
              start: Math.min(editor.selection.start, editor.selection.end),
              end: Math.max(editor.selection.start, editor.selection.end),
            }
          }
          fileName={editor.document?.name}
        />
      )}

      {/* Tips overlay */}
      <TipsOverlay
        isOpen={tipsOverlay.isOpen}
        onClose={tipsOverlay.close}
        autoShowEnabled={tipsOverlay.autoShowEnabled}
        onAutoShowChange={tipsOverlay.setAutoShowEnabled}
        expandedCategories={tipsOverlay.expandedCategories}
        onToggleCategory={tipsOverlay.toggleCategory}
        onFirstClose={tipsOverlay.markAsSeen}
      />

      {/* Keyboard Shortcuts Help */}
      <KeyboardShortcutsHelp
        isOpen={modals.isOpen("keyboardShortcuts")}
        onClose={() => modals.close("keyboardShortcuts")}
        shortcuts={shortcuts}
        formatShortcut={formatShortcut}
      />

      {/* Save As Modal */}
      {modals.isOpen("saveAs") && (
        <SaveAsModal
          isOpen
          onClose={() => modals.close("saveAs")}
          currentName={editor.document?.name}
          onCheckNameExists={nameExists}
          onSave={handleSaveAsConfirm}
        />
      )}
    </>
  );
}