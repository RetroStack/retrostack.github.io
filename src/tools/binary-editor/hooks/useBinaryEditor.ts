/**
 * Binary Editor Orchestrator Hook
 *
 * Main hook that combines all binary editor functionality:
 * - Data management with undo/redo and timeline slider support
 * - Selection handling
 * - Clipboard operations
 * - Save/export
 *
 * @module hooks/binary-editor/useBinaryEditor
 */
"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { modifiedSince, type ModifiedOffsets } from "@/tools/binary-editor/lib/analysis/modified";
import { useBinaryHistory } from "./useBinaryHistory";
import type { HistoryEntry } from "./useBinaryHistory";
import { useBinarySelection } from "./useBinarySelection";
import type { BinaryDocument, ByteSelection, DisplaySettings, Region } from "@/tools/binary-editor/lib/types";
import { DEFAULT_DISPLAY_SETTINGS, Bookmark } from "@/tools/binary-editor/lib/types";
import { documentFromOpenedFile } from "@/tools/binary-editor/lib/analysis/templates";
import { bytesForEditor } from "@/tools/binary-editor/lib/import/openFile";
import { copyAsHex, copyAsAscii, pasteBytes } from "@/tools/binary-editor/lib/utils/clipboard";
import { AUTO_SAVE_INTERVAL } from "@/tools/binary-editor/lib/storage/keys";
import { indexedDBDocumentStorage } from "@/tools/binary-editor/lib/storage/documents";
import { settingsStorage as defaultSettingsStorage } from "@/tools/binary-editor/lib/storage/settings";
import { downloadDocument, downloadSelection } from "@/tools/binary-editor/lib/export/download";
import { newId } from "@/core/lib/id";
import { errorMessage } from "@/core/lib/errors";
import { createLogger } from "@/core/lib/log";

const log = createLogger("binary-editor");

/** The slice of document storage the editor writes through. */
export type EditorDocumentStorage = Pick<typeof indexedDBDocumentStorage, "saveDocument">;

/** The slice of settings storage the editor reads and writes. */
export type EditorSettingsStorage = Pick<
  typeof defaultSettingsStorage,
  "getDisplaySettings" | "setDisplaySettings" | "addRecentFile"
>;

export interface UseBinaryEditorOptions {
  /** Initial document to edit */
  initialDocument?: BinaryDocument | null;
  /** Auto-save interval in milliseconds (0 to disable) */
  autoSaveInterval?: number;
  /** Callback when document changes */
  onChange?: (doc: BinaryDocument) => void;
  /** Callback when save completes */
  onSave?: (doc: BinaryDocument) => void;
  /** Called whenever the open document has been written to the store, by a save or an auto-save */
  onPersist?: (doc: BinaryDocument) => void;
  /** Called with the reason when Copy, Cut or Paste could not use the clipboard */
  onClipboardError?: (message: string) => void;
  /**
   * Called when the save made on leaving the editor failed, with the document
   * and the reason. The editor is gone by then: whoever shows this has to
   * outlive the page.
   */
  onExitSaveError?: (doc: BinaryDocument, reason: string) => void;
  /** Where documents are saved (defaults to the shared IndexedDB); inject a stub in tests */
  documentStorage?: EditorDocumentStorage;
  /** Where display settings and recent files live (defaults to localStorage) */
  settingsStorage?: EditorSettingsStorage;
}

/** What a paste did: the bytes it wrote, and those that did not fit before the end of the document. */
export interface PasteOutcome {
  written: number;
  dropped: number;
}

export interface UseBinaryEditorResult {
  // Document state
  /** Current document being edited */
  document: BinaryDocument | null;
  /** Load a document */
  loadDocument: (doc: BinaryDocument) => void;
  /** Replace the document's bookmarks (marks the editor dirty on change) */
  updateBookmarks: (bookmarks: Bookmark[]) => void;
  /** Replace the document's regions (marks the editor dirty on change) */
  updateRegions: (regions: Region[]) => void;
  /** Load document from file */
  loadFile: (file: File) => Promise<void>;
  /** Create new empty document */
  newDocument: () => void;
  /** Close current document */
  closeDocument: () => void;
  /** Whether document has unsaved changes */
  isDirty: boolean;
  /** The offsets whose byte is not the stored copy's; none once a save has landed */
  modifiedOffsets: ModifiedOffsets;
  /** Whether document is loading */
  isLoading: boolean;

  // Data operations
  /** Current binary data */
  data: Uint8Array;
  /** Overwrite bytes at offset */
  overwrite: (offset: number, bytes: Uint8Array, label?: string) => void;
  /** Insert bytes at offset */
  insert: (offset: number, bytes: Uint8Array, label?: string) => void;
  /** Delete bytes at offset */
  deleteBytes: (offset: number, length: number, label?: string) => void;

  // Selection
  /** Current selection */
  selection: ByteSelection | null;
  /** Set selection */
  setSelection: (selection: ByteSelection | null) => void;
  /** Current cursor offset */
  cursorOffset: number;
  /** Set cursor offset */
  setCursorOffset: (offset: number) => void;
  /** Select byte at offset */
  selectByte: (offset: number) => void;
  /** Select range of bytes */
  selectRange: (start: number, end: number) => void;
  /** Select all bytes */
  selectAll: () => void;
  /** Clear selection */
  clearSelection: () => void;
  /** Extend selection to offset */
  extendSelection: (offset: number) => void;
  /** Get selected bytes */
  getSelectedBytes: () => Uint8Array;

  // Undo/Redo
  /** Undo last operation */
  undo: () => void;
  /** Redo last undone operation */
  redo: () => void;
  /** Whether undo is available */
  canUndo: boolean;
  /** Whether redo is available */
  canRedo: boolean;
  /** Number of undo operations available */
  undoCount: number;
  /** Number of redo operations available */
  redoCount: number;

  // History (for timeline slider)
  /** Full history timeline for slider */
  history: HistoryEntry[];
  /** Current position in history (0-based) */
  historyIndex: number;
  /** Jump to a specific point in history */
  jumpToHistory: (index: number) => void;
  /** Total number of entries in history */
  totalHistoryEntries: number;
  /** Clear all history */
  clearHistory: () => void;

  // Clipboard
  /** Copy selection as hex */
  copy: () => Promise<void>;
  /** Copy selection as ASCII */
  copyAsAscii: () => Promise<void>;
  /** Cut selection (copy + delete) */
  cut: () => Promise<void>;
  /** Remove the selected bytes, as Cut does after copying them; returns what was removed. */
  cutSelection: (label?: string) => Uint8Array;
  /** Paste from clipboard (overwrite at cursor) */
  /** Paste the clipboard's bytes: what `pasteData` answers, or null when the clipboard holds none. */
  paste: () => Promise<PasteOutcome | null>;
  /** Paste these bytes, as Paste does with the clipboard's: over the selection, or at the cursor. */
  pasteData: (bytes: Uint8Array) => PasteOutcome;
  /** Paste from clipboard (insert at cursor) */
  pasteInsert: () => Promise<void>;
  /** Insert these bytes, as Paste Insert does with the clipboard's: before the selection, or at the cursor. Nothing is overwritten. */
  pasteInsertData: (bytes: Uint8Array) => { inserted: number; offset: number };

  // Save/Export
  /**
   * Save document to IndexedDB, with `changes` (a new name and details)
   * written alongside. `quiet` skips the onSave callback.
   */
  save: (changes?: Pick<BinaryDocument, "name" | "metadata">, options?: { quiet?: boolean }) => Promise<void>;
  /** Give the document a new name and details, keeping the bytes and their history */
  updateMetadata: (metadata: BinaryDocument["metadata"]) => void;
  /** Replace the bytes as one undoable edit, which leaves the document unsaved */
  replaceData: (bytes: Uint8Array, label: string) => void;
  /**
   * Discard everything since the document was last saved - or opened, if it
   * has not been saved since - and answer with the document gone back to.
   * Null with no document open. Not an edit: the history starts again.
   */
  revertToSaved: () => BinaryDocument | null;
  /**
   * Why the last auto-save did not land, or null when it did (or none has
   * run). Auto-save is unattended, so this is the only place it can say so.
   */
  autoSaveError: string | null;
  /** Export document as file download */
  exportFile: () => void;
  /** Export selection as file download */
  exportSelection: (filename?: string) => void;

  // Display settings
  /** Current display settings */
  displaySettings: DisplaySettings;
  /** Update display settings */
  setDisplaySettings: (settings: Partial<DisplaySettings>) => void;

  // Batching
  /** Start batching edits */
  startBatch: () => void;
  /** End batch and commit */
  endBatch: (label?: string) => void;
}

/** Whether two region lists are the same regions, the same array or not. */
const sameRegions = (a: Region[], b: Region[]) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Field-wise bookmark-list equality - swallows the seeding echo on load. */
function sameBookmarks(a: Bookmark[], b: Bookmark[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((bookmark, i) => {
    const other = b[i];
    return (
      bookmark.id === other.id &&
      bookmark.offset === other.offset &&
      bookmark.name === other.name &&
      bookmark.color === other.color &&
      bookmark.note === other.note
    );
  });
}

/**
 * Main binary editor hook
 */
export function useBinaryEditor({
  initialDocument = null,
  autoSaveInterval = AUTO_SAVE_INTERVAL,
  onChange,
  onSave,
  onPersist,
  onClipboardError,
  onExitSaveError,
  documentStorage = indexedDBDocumentStorage,
  settingsStorage = defaultSettingsStorage,
}: UseBinaryEditorOptions = {}): UseBinaryEditorResult {
  // Document state
  const [document, setDocument] = useState<BinaryDocument | null>(initialDocument);
  const [isLoading, setIsLoading] = useState(false);

  // Display settings - start with defaults, load from storage async
  const [displaySettings, setDisplaySettingsState] = useState<DisplaySettings>(DEFAULT_DISPLAY_SETTINGS);
  // What the next change is applied to; kept in step with the state below.
  const displaySettingsRef = useRef(displaySettings);
  useEffect(() => {
    displaySettingsRef.current = displaySettings;
  }, [displaySettings]);

  // Load display settings from async storage on mount
  useEffect(() => {
    settingsStorage
      .getDisplaySettings()
      .then((stored) => {
        if (stored) {
          setDisplaySettingsState(stored);
        }
      })
      .catch((error: unknown) => {
        log.warn("display settings could not be read; using the defaults", error);
      });
  }, [settingsStorage]);

  // Edit operations with undo/redo and history slider support
  const {
    data,
    setData,
    overwrite,
    insert,
    deleteByte,
    replaceAll,
    undo,
    redo,
    canUndo,
    canRedo,
    undoCount,
    redoCount,
    isDirty: isDataDirty,
    markClean,
    cleanData,
    startBatch,
    endBatch,
    // History slider support
    history,
    historyIndex,
    jumpToHistory,
    totalHistoryEntries,
    clearHistory,
  } = useBinaryHistory({
    initialData: initialDocument?.data || new Uint8Array(0),
    maxHistory: 100,
    snapshotInterval: 10, // Store full snapshot every 10 operations for slider efficiency
    onChange: useCallback(
      (newData: Uint8Array) => {
        if (document) {
          const updatedDoc: BinaryDocument = {
            ...document,
            data: newData,
            metadata: {
              ...document.metadata,
              fileSize: newData.length,
              updatedAt: Date.now(),
            },
          };
          setDocument(updatedDoc);
          onChange?.(updatedDoc);
        }
      },
      [document, onChange],
    ),
  });

  /**
   * Bookmark edits do not go through the byte-edit history, so they carry
   * their own dirty flag; the editor is dirty when either the data or the
   * bookmarks have unsaved changes, and every save path clears both.
   */
  const [bookmarksDirty, setBookmarksDirty] = useState(false);
  // Regions are the document's too, and no byte edit either.
  const [regionsDirty, setRegionsDirty] = useState(false);
  const isDirty = isDataDirty || bookmarksDirty || regionsDirty;
  // What the grid draws in amber: the bytes a save would write over the stored ones.
  const modifiedOffsets = useMemo(() => modifiedSince(cleanData, data), [cleanData, data]);

  /** Replace the document's bookmarks (no-op when nothing changed). */
  const updateBookmarks = useCallback(
    (bookmarks: Bookmark[]) => {
      if (!document || sameBookmarks(document.bookmarks, bookmarks)) return;
      setDocument({ ...document, bookmarks });
      setBookmarksDirty(true);
    },
    [document],
  );

  /** Replace the document's regions (no-op when they are the regions it has). */
  const updateRegions = useCallback(
    (regions: Region[]) => {
      if (!document || sameRegions(document.regions, regions)) return;
      setDocument({ ...document, regions });
      setRegionsDirty(true);
    },
    [document],
  );

  // Selection management
  const {
    selection,
    cursorOffset,
    setSelection,
    setCursorOffset,
    selectByte,
    selectRange,
    selectAll,
    clearSelection,
    extendSelection,
    getSelectedBytes: getSelectedBytesFromHook,
  } = useBinarySelection({
    dataLength: data.length,
  });

  const [autoSaveError, setAutoSaveError] = useState<string | null>(null);

  // The document as the store holds it: as it was opened, and after that as
  // each save and auto-save wrote it. This is what Reset goes back to. It used
  // to be a copy the page kept from when it loaded, which a save made stale -
  // Reset then put back bytes older than the stored ones - and which Open File
  // never replaced, so Reset brought the previous document back.
  const savedRef = useRef<BinaryDocument | null>(null);

  // What the editor holds now, for code that finishes later than it started.
  const latestRef = useRef({ document, data, isDirty, documentStorage, onExitSaveError });
  // Read when a write lands, so `persisted` keeps one identity whatever the caller passes.
  const onPersistRef = useRef(onPersist);
  useEffect(() => {
    onPersistRef.current = onPersist;
  });
  useEffect(() => {
    latestRef.current = { document, data, isDirty, documentStorage, onExitSaveError };
  });

  /**
   * A write has landed: record what the store now holds.
   *
   * What was written, not what the editor holds by now - a save takes time,
   * and a byte or a bookmark changed while it ran is not in it. Marking those
   * clean is how they were lost: nothing was left to say they needed saving.
   */
  const persisted = useCallback(
    (written: BinaryDocument) => {
      const now = latestRef.current.document;
      // Another document was opened while this one was being written.
      if (!now || now.id !== written.id) return;
      savedRef.current = written;
      setAutoSaveError(null);
      markClean(written.data);
      setBookmarksDirty(!sameBookmarks(now.bookmarks, written.bookmarks));
      setRegionsDirty(!sameRegions(now.regions, written.regions));
      onPersistRef.current?.(written);
    },
    [markClean],
  );

  // Auto-save timer
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-save effect
  useEffect(() => {
    if (autoSaveInterval <= 0 || !document || !isDirty) return;

    // Clear existing timer
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    // Set new timer
    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        if (document && isDirty) {
          const written = { ...document, data };
          await documentStorage.saveDocument(written);
          persisted(written);
        }
      } catch (error) {
        log.error("auto-save failed:", error);
        setAutoSaveError(error instanceof Error && error.message ? error.message : "The document could not be written.");
      }
    }, autoSaveInterval);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [autoSaveInterval, document, isDirty, data, persisted, documentStorage]);

  // Flush a pending auto-save when the editor unmounts (a client-side route
  // change) or the page unloads. The interval timer alone dropped whatever it
  // had not yet written: the cleanup above only clears it.
  //
  // This means leaving the editor KEEPS the user's edits, which is the opposite
  // of what an "unsaved changes" warning usually implies. The leave dialog in
  // views/edit/Page.tsx is worded to match; if this flush is ever removed, that
  // wording has to go back to the shared default or it will lie in the other
  // direction.
  useEffect(() => {
    if (autoSaveInterval <= 0) return;

    const flush = () => {
      const latest = latestRef.current;
      if (latest.document && latest.isDirty) {
        const leaving = latest.document;
        latest.documentStorage.saveDocument({ ...leaving, data: latest.data }).catch((error) => {
          log.error("the save on leaving the editor failed:", error);
          // The leave dialog said these changes are kept. They were not.
          latest.onExitSaveError?.(leaving, errorMessage(error, "The document could not be written."));
        });
      }
    };

    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      flush();
    };
  }, [autoSaveInterval]);

  // Load document
  const loadDocument = useCallback(
    (doc: BinaryDocument) => {
      savedRef.current = doc;
      setAutoSaveError(null);
      setDocument(doc);
      setBookmarksDirty(false);
      setRegionsDirty(false);
      setData(doc.data);
      clearSelection();
    },
    [setData, clearSelection],
  );

  const revertToSaved = useCallback(() => {
    const saved = savedRef.current;
    if (saved) loadDocument(saved);
    return saved;
  }, [loadDocument]);

  // Load file
  const loadFile = useCallback(
    async (file: File) => {
      setIsLoading(true);
      try {
        const buffer = await file.arrayBuffer();
        // An Intel HEX or S-record file is opened as the bytes it describes.
        const { bytes, addresses } = bytesForEditor(new Uint8Array(buffer), file.name);
        const doc = documentFromOpenedFile(file, bytes, addresses);

        loadDocument(doc);

        // Add to recent files. Not awaited - the list is a convenience - but
        // a failed write (quota, blocked storage) must not become an unhandled
        // rejection either.
        void settingsStorage.addRecentFile(doc.id, doc.name).catch((error) => {
          log.warn("the recent file could not be recorded:", error);
        });
      } finally {
        setIsLoading(false);
      }
    },
    [loadDocument, settingsStorage],
  );

  // New document
  const newDocument = useCallback(() => {
    const now = Date.now();
    const id = newId();
    const doc: BinaryDocument = {
      id,
      name: "Untitled",
      data: new Uint8Array(0),
      metadata: {
        id,
        name: "Untitled",
        fileName: "untitled.bin",
        fileSize: 0,
        createdAt: now,
        updatedAt: now,
        origin: "created",
      },
      regions: [],
      bookmarks: [],
    };
    loadDocument(doc);
  }, [loadDocument]);

  // Close document
  const closeDocument = useCallback(() => {
    setDocument(null);
    setBookmarksDirty(false);
    setRegionsDirty(false);
    setData(new Uint8Array(0));
    clearSelection();
  }, [setData, clearSelection]);

  // Get selected bytes
  const getSelectedBytes = useCallback(() => {
    return getSelectedBytesFromHook(data);
  }, [getSelectedBytesFromHook, data]);

  // Clipboard operations
  // A refusal is reported, not thrown: these run from a key press, where
  // nothing is listening for a rejected promise.
  const clipboardErrorRef = useRef(onClipboardError);
  useEffect(() => {
    clipboardErrorRef.current = onClipboardError;
  }, [onClipboardError]);

  const copy = useCallback(async () => {
    const bytes = getSelectedBytes();
    if (bytes.length > 0) {
      const result = await copyAsHex(bytes);
      if (!result.ok) clipboardErrorRef.current?.(result.message);
    }
  }, [getSelectedBytes]);

  const copyAscii = useCallback(async () => {
    const bytes = getSelectedBytes();
    if (bytes.length > 0) {
      const result = await copyAsAscii(bytes);
      if (!result.ok) clipboardErrorRef.current?.(result.message);
    }
  }, [getSelectedBytes]);

  const cutSelection = useCallback(
    (label = "Cut") => {
      const bytes = getSelectedBytes();
      if (!selection || bytes.length === 0) return new Uint8Array(0);
      const start = Math.min(selection.start, selection.end);
      const length = Math.abs(selection.end - selection.start) + 1;
      deleteByte(start, length, label);
      clearSelection();
      return bytes;
    },
    [selection, getSelectedBytes, deleteByte, clearSelection],
  );

  const cut = useCallback(async () => {
    if (!selection) return;

    const bytes = getSelectedBytes();
    if (bytes.length > 0) {
      // Cut removes only what it has copied.
      const result = await copyAsHex(bytes);
      if (result.ok) cutSelection();
      else clipboardErrorRef.current?.(result.message);
    }
  }, [selection, getSelectedBytes, cutSelection]);

  const pasteData = useCallback(
    (bytes: Uint8Array): PasteOutcome => {
      if (bytes.length === 0) return { written: 0, dropped: 0 };

      if (selection) {
        // Replace selection
        const start = Math.min(selection.start, selection.end);
        const length = Math.abs(selection.end - selection.start) + 1;

        startBatch();
        deleteByte(start, length);
        insert(start, bytes);
        endBatch("Paste (replace)");

        selectRange(start, start + bytes.length - 1);
        return { written: bytes.length, dropped: 0 };
      }

      // Overwrite at cursor: the document keeps its size, so what runs past its end is dropped.
      const written = Math.max(0, Math.min(bytes.length, data.length - cursorOffset));
      overwrite(cursorOffset, bytes, "Paste");
      if (written > 0) selectRange(cursorOffset, cursorOffset + written - 1);
      return { written, dropped: bytes.length - written };
    },
    [selection, cursorOffset, data.length, startBatch, deleteByte, insert, endBatch, overwrite, selectRange],
  );

  /** The clipboard's bytes, or null when it is empty or the browser refuses it, which is reported. */
  const readClipboard = useCallback(async () => {
    const read = await pasteBytes();
    if (read.ok) return read.bytes;
    clipboardErrorRef.current?.(read.message);
    return null;
  }, []);

  const paste = useCallback(async () => {
    const bytes = await readClipboard();
    return bytes ? pasteData(bytes) : null;
  }, [pasteData, readClipboard]);

  const pasteInsertData = useCallback(
    (bytes: Uint8Array) => {
      const offset = selection ? Math.min(selection.start, selection.end) : cursorOffset;
      if (bytes.length === 0) return { inserted: 0, offset };

      insert(offset, bytes, "Paste (insert)");
      selectRange(offset, offset + bytes.length - 1);
      return { inserted: bytes.length, offset };
    },
    [selection, cursorOffset, insert, selectRange],
  );

  const pasteInsert = useCallback(async () => {
    const bytes = await readClipboard();
    if (bytes) pasteInsertData(bytes);
  }, [pasteInsertData, readClipboard]);

  /**
   * Save to IndexedDB. `changes` are written with the document - a new name
   * and details, say - without first becoming the editor's state, so a write
   * that fails leaves the editor as it was. `quiet` skips `onSave`, for a
   * caller that reports the save in its own words.
   */
  const save = useCallback(
    async (changes?: Pick<BinaryDocument, "name" | "metadata">, options?: { quiet?: boolean }) => {
      if (!document) return;

      const docToSave: BinaryDocument = {
        ...document,
        ...changes,
        data,
        metadata: {
          ...(changes?.metadata ?? document.metadata),
          updatedAt: Date.now(),
        },
      };

      await documentStorage.saveDocument(docToSave);
      persisted(docToSave);
      if (!options?.quiet) onSave?.(docToSave);
    },
    [document, data, persisted, onSave, documentStorage],
  );

  /**
   * Give the document a new name and details. The bytes and their history are
   * untouched: this used to go through loadDocument, which starts the history
   * again.
   */
  const updateMetadata = useCallback((metadata: BinaryDocument["metadata"]) => {
    setDocument((current) => (current ? { ...current, name: metadata.name, metadata } : current));
  }, []);

  /**
   * Replace the bytes as one edit: undoable, and unsaved until it is saved.
   * Restoring a snapshot is this, not opening a document.
   */
  const replaceData = useCallback(
    (bytes: Uint8Array, label: string) => {
      replaceAll(bytes, label);
      clearSelection();
    },
    [replaceAll, clearSelection],
  );

  // Export document
  const exportFile = useCallback(() => {
    if (!document) return;
    downloadDocument({ ...document, data });
  }, [document, data]);

  // Export selection
  const exportSelection = useCallback(
    (filename: string = "selection.bin") => {
      const bytes = getSelectedBytes();
      if (bytes.length > 0) {
        downloadSelection(bytes, filename);
      }
    },
    [getSelectedBytes],
  );

  // Update display settings
  // The write is made here and not inside the state updater: React may run an
  // updater twice, and a write there went out twice with it. A setting that
  // cannot be kept still applies for the session.
  const setDisplaySettings = useCallback(
    (updates: Partial<DisplaySettings>) => {
      const next = { ...displaySettingsRef.current, ...updates };
      displaySettingsRef.current = next;
      setDisplaySettingsState(next);
      settingsStorage.setDisplaySettings(next).catch((error: unknown) => {
        log.warn("display settings could not be saved", error);
      });
    },
    [settingsStorage],
  );

  return {
    // Document state
    document,
    loadDocument,
    updateBookmarks,
    updateRegions,
    loadFile,
    newDocument,
    closeDocument,
    isDirty,
    modifiedOffsets,
    isLoading,

    // Data operations
    data,
    overwrite,
    insert,
    deleteBytes: deleteByte,

    // Selection
    selection,
    setSelection,
    cursorOffset,
    setCursorOffset,
    selectByte,
    selectRange,
    selectAll,
    clearSelection,
    extendSelection,
    getSelectedBytes,

    // Undo/Redo
    undo,
    redo,
    canUndo,
    canRedo,
    undoCount,
    redoCount,

    // History (for timeline slider)
    history,
    historyIndex,
    jumpToHistory,
    totalHistoryEntries,
    clearHistory,

    // Clipboard
    copy,
    copyAsAscii: copyAscii,
    cut,
    cutSelection,
    paste,
    pasteData,
    pasteInsert,
    pasteInsertData,

    // Save/Export
    save,
    updateMetadata,
    replaceData,
    revertToSaved,
    autoSaveError,
    exportFile,
    exportSelection,

    // Display settings
    displaySettings,
    setDisplaySettings,

    // Batching
    startBatch,
    endBatch,
  };
}
