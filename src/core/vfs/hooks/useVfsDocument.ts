/**
 * One open document
 *
 * What every editor in the app repeats: which file is open, whether it has
 * unsaved changes, and what Save and Save As do. Six tools writing that
 * themselves is six chances to get "Save on a file that was renamed in another
 * tab" wrong.
 *
 * Two decisions worth stating:
 *
 * **The open file is tracked by id, not by path.** A path is a derived name and
 * changes when any folder above it is renamed. An id does not, so a document
 * stays open across a rename someone did in the Files browser.
 *
 * **The tool's value is the tool's.** This hook does not hold the document -
 * an editor already has it in its own state or store, and a second copy here
 * would be a second source of truth. It holds the *identity* of what is open
 * and whether it differs from what is stored.
 *
 * @module core/vfs/hooks/useVfsDocument
 */

"use client";

import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useFileSystem } from "@/core/vfs/hooks/useFileSystem";
import { VfsError, describeVfsError, isVfsError, logUnexpectedCause } from "@/core/vfs/lib/errors";
import { createLogger } from "@/core/lib/log";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { parentOf, ROOT_PATH } from "@/core/vfs/lib/path";
import {
  readLastFolder,
  resolveInitialFolder,
  typeFolderFor,
  writeLastFolder,
} from "@/core/vfs/lib/folderMemory";
import type { VfsFacets, VfsFile, VfsNode, VfsPayload } from "@/core/vfs/lib/types";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";

const log = createLogger("vfs");

export interface SaveWhere {
  path: string;
  /** Defaults to the document's type. A Save As dialog may have changed it. */
  typeId?: string;
}

export interface UseVfsDocumentOptions {
  /** Which tool this is, for last-folder memory and attribution. */
  toolId: string;
  /** The type documents are saved as. */
  typeId: string;
  fs?: FileSystem;
  /** Where the folder last saved into is remembered. Defaults to localStorage. */
  storage?: IKeyValueStorage;
}

export interface UseVfsDocumentResult {
  /** The open file, or null for a document that has never been saved. */
  node: VfsNode | null;
  /** Where a Save would write. Null when Save As is required. */
  path: string | null;
  isDirty: boolean;
  /** True while a read or write is in flight. */
  isBusy: boolean;
  error: VfsError | null;
  /** True when there is nowhere to save to yet, or the target refuses writes. */
  needsSaveAs: boolean;
  /**
   * True when the open file has gone since it was opened: deleted here, in
   * Files or in another tab. The document is still open, and Save has nowhere
   * to write. False while nothing is open.
   */
  missing: boolean;
  /** Where a Save As dialog should open. */
  suggestedFolder: string;

  /** Read a file in. The caller loads the payload into its own state. */
  open: (pathOrId: string) => Promise<VfsFile | null>;
  /**
   * Take a file the tool has read itself as the open one, by id, or let go of
   * it with null. For a tool with a store of its own: `open` would read the
   * file a second time to learn what the tool already holds.
   */
  adopt: (id: string | null) => void;
  /** Forget the open file. For New. */
  close: () => void;
  /** Mark the document as differing from what is stored. */
  markDirty: () => void;
  /** Write to the open file. Returns false when Save As is required instead. */
  save: (payload: VfsPayload, extras?: SaveExtras) => Promise<boolean>;
  /** Write somewhere named, and adopt it as the open file. */
  saveAs: (where: SaveWhere, payload: VfsPayload, extras?: SaveExtras) => Promise<VfsNode | null>;
  /**
   * Write without waiting, for `pagehide`.
   *
   * The journal makes this durable: it records the write synchronously and the
   * next `initialize()` replays it, so a tab closed mid-save loses nothing.
   */
  saveNow: (payload: VfsPayload, extras?: SaveExtras) => boolean;
}

export interface SaveExtras {
  /** The scalars this document should be findable by. Recomputed on each save. */
  facets?: VfsFacets;
  /** The bulky half, written alongside. */
  meta?: Record<string, unknown>;
}

export function useVfsDocument({
  toolId,
  typeId,
  fs: provided,
  storage,
}: UseVfsDocumentOptions): UseVfsDocumentResult {
  const { fs } = useFileSystem(provided);

  const [nodeId, setNodeId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<VfsError | null>(null);
  const [version, setVersion] = useState(0);

  // The node is re-read on every change event rather than held, so a rename or
  // a lock applied elsewhere shows up here without the tool doing anything.
  useEffect(() => {
    if (!fs) return;
    return fs.subscribe(() => setVersion((current) => current + 1));
  }, [fs]);

  const node = useMemo(() => {
    if (!fs || !nodeId) return null;
    return fs.statById(nodeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fs, nodeId, version]);

  // A file deleted elsewhere leaves the document open but unsaved, which is
  // better than silently discarding the user's work.
  const writable = node !== null && !node.readOnly && !node.locked;
  const needsSaveAs = !writable;
  const missing = fs !== null && nodeId !== null && node === null;

  const suggestedFolder = useMemo(() => {
    const typeFolder = typeFolderFor(typeId);
    return resolveInitialFolder({
      currentFolder: node ? parentOf(node.path) : null,
      remembered: readLastFolder(toolId, storage),
      rememberedExists: fs ? isFolder(fs, readLastFolder(toolId, storage)) : false,
      typeFolder,
      typeFolderExists: fs ? isFolder(fs, typeFolder) : false,
    });
  }, [fs, node, toolId, typeId, storage]);

  const open = useCallback(
    async (pathOrId: string): Promise<VfsFile | null> => {
      if (!fs) return null;
      setIsBusy(true);
      setError(null);
      try {
        const file = pathOrId.startsWith("/")
          ? await fs.readFile(pathOrId)
          : await fs.readFileById(pathOrId);
        setNodeId(file.node.id);
        setIsDirty(false);
        return file;
      } catch (cause) {
        logUnexpectedCause(log, `could not open "${pathOrId}"`, cause);
        setError(toVfsError(cause, "That file could not be opened."));
        return null;
      } finally {
        setIsBusy(false);
      }
    },
    [fs],
  );

  const close = useCallback(() => {
    setNodeId(null);
    setIsDirty(false);
    setError(null);
  }, []);

  const adopt = useCallback(
    (id: string | null) => {
      // An id the file store does not know is no file of its: nothing is
      // adopted, so nothing is later reported missing that was never there.
      if (id !== null && !fs?.statById(id)) return;
      setNodeId(id);
      setError(null);
    },
    [fs],
  );

  // Counts the edits. A save clears the dirty flag only if none arrived while
  // it was writing: one that did is not in what was written, and clearing the
  // flag over it called the document saved and silenced the leave guards.
  const edits = useRef(0);
  const markDirty = useCallback(() => {
    edits.current += 1;
    setIsDirty(true);
  }, []);

  const write = useCallback(
    async (path: string, payload: VfsPayload, targetType: string, extras?: SaveExtras) => {
      if (!fs) return null;
      setIsBusy(true);
      setError(null);
      const editsWritten = edits.current;
      try {
        const written = await fs.writeFile(path, payload, {
          typeId: targetType,
          toolId,
          facets: extras?.facets,
          meta: extras?.meta,
        });
        setNodeId(written.id);
        if (edits.current === editsWritten) setIsDirty(false);
        // A file always has a parent; the null case is the root itself.
        writeLastFolder(toolId, parentOf(written.path) ?? ROOT_PATH, storage);
        return written;
      } catch (cause) {
        logUnexpectedCause(log, `could not save "${path}"`, cause);
        setError(toVfsError(cause, "That file could not be saved."));
        return null;
      } finally {
        setIsBusy(false);
      }
    },
    [fs, toolId, storage],
  );

  const save = useCallback(
    async (payload: VfsPayload, extras?: SaveExtras): Promise<boolean> => {
      if (!node || !writable) return false;
      return (await write(node.path, payload, node.typeId || typeId, extras)) !== null;
    },
    [node, writable, write, typeId],
  );

  const saveAs = useCallback(
    (where: SaveWhere, payload: VfsPayload, extras?: SaveExtras) =>
      write(where.path, payload, where.typeId ?? typeId, extras),
    [write, typeId],
  );

  const saveNow = useCallback(
    (payload: VfsPayload, extras?: SaveExtras): boolean => {
      if (!fs || !node || !writable) return false;
      try {
        fs.writeFileSync(node.path, payload, {
          typeId: node.typeId || typeId,
          toolId,
          facets: extras?.facets,
          meta: extras?.meta,
        });
        setIsDirty(false);
        return true;
      } catch (cause) {
        // The write was refused before it was staged - a locked file, a name
        // taken by a folder - so nothing was journaled and nothing was saved.
        // `pagehide` has no way to report that and no time to retry. Anything
        // other than such a refusal is a fault, and is at least logged.
        logUnexpectedCause(log, `could not save "${node.path}" on leaving`, cause);
        return false;
      }
    },
    [fs, node, writable, typeId, toolId],
  );

  return {
    node,
    path: node?.path ?? null,
    isDirty,
    isBusy,
    error,
    needsSaveAs,
    missing,
    suggestedFolder,
    open,
    adopt,
    close,
    markDirty,
    save,
    saveAs,
    saveNow,
  };
}

function isFolder(fs: FileSystem, path: string | null): boolean {
  if (!path) return false;
  return fs.stat(path)?.kind === "folder";
}

/** The refusal with the sentence a person is shown as its message, since the message is what the tools show. */
function toVfsError(cause: unknown, fallback: string): VfsError {
  if (!isVfsError(cause)) return new VfsError("IO", fallback, undefined, cause);
  const said = describeVfsError(cause, fallback);
  return said === cause.message ? cause : new VfsError(cause.code, said, cause.target, cause);
}
