/**
 * The file in Files the GAL Assembler's source belongs to.
 *
 * The page keeps one working copy of the source, stored as it changes. This
 * adds where it came from and goes back to: a GAL source in Files that Open
 * reads and Save writes. The working copy stays what it was, so the file that
 * is open is remembered beside it, and a reload finds both.
 *
 * Reading a file and taking it as the document are two steps, so that an
 * agent's call and the page's own Open do the same thing: read, then take.
 *
 * @module tools/gal/views/useGalFile
 */

"use client";

import { useCallback, useEffect, useRef } from "react";
import { useLatest } from "@/core/hooks/useLatest";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import type { SaveFileTarget } from "@/core/vfs/components/SaveFileDialog";
import { useFileSystem } from "@/core/vfs/hooks/useFileSystem";
import { useVfsDocument, type UseVfsDocumentResult } from "@/core/vfs/hooks/useVfsDocument";
import { VfsError } from "@/core/vfs/lib/errors";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileType } from "@/core/vfs/lib/fileTypes";
import { matchExtension } from "@/core/vfs/lib/path";
import { getFileSystem } from "@/core/vfs/lib/instance";
import type { VfsNode } from "@/core/vfs/lib/types";
import { GAL_SOURCE_TYPE_ID, GAL_STORAGE_KEY_OPEN_FILE, GAL_TOOL_ID } from "@/tools/gal/lib/storage/keys";

/** The longest source the editor is handed, as `gal_set_source` takes it. */
export const MAX_SOURCE_CHARS = 200_000;

/** A file in Files that is not a source the assembler can take, said for whoever asked for it. */
export class NotAGalSource extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotAGalSource";
  }
}

const GAL_SOURCE = getFileType(GAL_SOURCE_TYPE_ID)!;

/**
 * Whether a file in Files is a GAL source: one of the type, or one of no type
 * under a name a GAL source has. Any other file is somebody else's document.
 * Taken as the open file, Save would write a GAL source into it.
 */
export function isGalSource(node: Pick<VfsNode, "kind" | "typeId" | "name">): boolean {
  if (node.kind !== "file") return false;
  if (node.typeId === GAL_SOURCE_TYPE_ID) return true;
  return node.typeId === "" && matchExtension(node.name, GAL_SOURCE.extensions) !== "";
}

/** A file that was read, and not yet taken as the document. */
export interface ReadGalFile {
  node: VfsNode;
  text: string;
}

export interface GalFile {
  document: UseVfsDocumentResult;
  /** True while the source is what the open file holds: nothing of it is only in the editor. */
  savedInFile: boolean;
  /** Read a GAL source from Files, by path or id. Rejects with a VfsError, or NotAGalSource. */
  read(pathOrId: string): Promise<ReadGalFile>;
  /** Make a file that was read the document: its text is the source, and Save writes it back. */
  take(file: ReadGalFile): void;
  /** Write the source to the open file, or to a new place. The file written, or null where it was refused. */
  save(target: SaveFileTarget | null): Promise<VfsNode | null>;
  /** The source was edited: it is no longer what the open file holds. */
  edited(next: string): void;
  /** The source was replaced by something that is no file in Files: no file is open. */
  forget(): void;
  /**
   * What the open file holds, as far as this page knows, and the file's own
   * date when it knew: what was read from it or last written to it. A file
   * with another date has been changed by somebody else since.
   */
  holds(): { text: string | null; updatedAt: number | null };
}

export interface UseGalFileOptions {
  /** The source as the editor holds it. */
  source: string;
  /** Put a text in the editor as it is, without the bookkeeping an edit gets. */
  loadSource(text: string): void;
  fs?: FileSystem;
}

const kv = createLocalStorageWrapper();

/** Kept if it can be. Without it the file is open for this visit, and the working copy is untitled after a reload. */
function remember(id: string | null): void {
  try {
    if (id === null) kv.removeItem(GAL_STORAGE_KEY_OPEN_FILE);
    else kv.setItem(GAL_STORAGE_KEY_OPEN_FILE, id);
  } catch {
    // Nothing to tell: the source itself is saved by the page, which says so when it cannot.
  }
}

export function useGalFile({ source, loadSource, fs: provided }: UseGalFileOptions): GalFile {
  const { fs } = useFileSystem(provided);
  const document = useVfsDocument({ toolId: GAL_TOOL_ID, typeId: GAL_SOURCE_TYPE_ID, fs: provided });
  const latest = useLatest({ source, document, loadSource });

  /** What the open file holds, as far as this page knows: what was read from it or last written to it. */
  const stored = useRef<string | null>(null);
  /** The file's own date when that was read or written. */
  const storedAt = useRef<number | null>(null);
  /** Counts what the user chose, so a read that ends late does not put an older choice over a newer one. */
  const choice = useRef(0);

  const read = useCallback(
    async (pathOrId: string): Promise<ReadGalFile> => {
      // Waited for, not looked at: a link from Files asks for its file before the store has opened.
      const fs = provided ?? (await getFileSystem());
      const node = pathOrId.startsWith("/") ? fs.stat(pathOrId) : fs.statById(pathOrId);
      if (!node) throw new VfsError("NOT_FOUND", "That file is no longer in Files.", pathOrId);
      if (node.kind !== "file") throw new VfsError("NOT_A_FILE", `"${node.name}" is a folder.`, node.path);
      if (!isGalSource(node)) throw new NotAGalSource(`"${node.name}" is not a GAL source.`);
      // By its recorded size, before any of it is read.
      if (node.size > MAX_SOURCE_CHARS * 4) throw new NotAGalSource(`"${node.name}" is too large to be a GAL source.`);
      const { node: read, payload } = await fs.readFileById(node.id);
      if (payload.encoding !== "text") throw new NotAGalSource(`"${node.name}" is not a text file, so it is no GAL source.`);
      if (payload.data.length > MAX_SOURCE_CHARS) throw new NotAGalSource(`"${node.name}" is too large to be a GAL source.`);
      // The node as it was read with the text, so the two are of one moment.
      return { node: read, text: payload.data };
    },
    [provided],
  );

  const take = useCallback(
    ({ node, text }: ReadGalFile) => {
      choice.current += 1;
      stored.current = text;
      storedAt.current = node.updatedAt;
      latest.current.loadSource(text);
      // Closed first: taking a file is a clean start, whatever was unsaved before.
      latest.current.document.close();
      latest.current.document.adopt(node.id);
      remember(node.id);
    },
    [latest],
  );

  const save = useCallback(
    async (target: SaveFileTarget | null): Promise<VfsNode | null> => {
      const { source: text, document: open } = latest.current;
      const payload = { encoding: "text", data: text } as const;
      const path = target ? target.path : open.path;
      if (path === null) return null;
      const written = target ? await open.saveAs({ path: target.path, typeId: target.typeId }, payload) : (await open.save(payload)) ? (fs?.stat(path) ?? null) : null;
      if (!written) return null;
      stored.current = text;
      storedAt.current = written.updatedAt;
      remember(written.id);
      return written;
    },
    [latest, fs],
  );

  const edited = useCallback(
    (next: string) => {
      if (latest.current.document.node && next !== stored.current) latest.current.document.markDirty();
    },
    [latest],
  );

  const forget = useCallback(() => {
    choice.current += 1;
    stored.current = null;
    storedAt.current = null;
    latest.current.document.close();
    remember(null);
  }, [latest]);

  // After a reload the working copy is back, and so is the file it belongs to: found again by the
  // id that was kept beside it. The working copy wins; where it differs from the file, it is unsaved.
  const restored = useRef(false);
  useEffect(() => {
    if (!fs || restored.current) return;
    restored.current = true;
    const id = kv.getItem(GAL_STORAGE_KEY_OPEN_FILE);
    if (!id) return;
    if (fs.statById(id)?.kind !== "file") {
      remember(null);
      return;
    }
    const chosen = choice.current;
    void fs.readFileById(id).then(
      ({ node, payload }) => {
        // Something was opened or closed meanwhile: that is the newer word.
        if (chosen !== choice.current) return;
        stored.current = payload.encoding === "text" ? payload.data : null;
        storedAt.current = node.updatedAt;
        latest.current.document.adopt(id);
        if (stored.current !== latest.current.source) latest.current.document.markDirty();
      },
      () => undefined,
    );
  }, [fs, latest]);

  const holds = useCallback(() => ({ text: stored.current, updatedAt: storedAt.current }), []);

  return { document, savedInFile: document.node !== null && !document.isDirty, read, take, save, edited, forget, holds };
}
