"use client";

/**
 * The file in Files the assembly program belongs to.
 *
 * The editor keeps its own working copy of each machine's assembly program in
 * the browser, as it always did. This is the file in Files that program was
 * opened from or saved to: Open puts a file's text in the assembly buffer, as
 * Open File does for a file from this device, and Save writes the buffer back.
 *
 * The file is the program's only until another program is put in the buffer,
 * which the editor store counts. So a machine switch, an example, a saved
 * program, a share link, a project's file and a file from this device all
 * leave the buffer with no file, without being told about Files.
 *
 * @module tools/ide/lib/use-source-file
 */

import { useCallback, useState } from "react";
import { useLatest } from "@/core/hooks/useLatest";
import type { SaveFileTarget } from "@/core/vfs/components/SaveFileDialog";
import { useVfsDocument, type UseVfsDocumentResult } from "@/core/vfs/hooks/useVfsDocument";
import { VfsError } from "@/core/vfs/lib/errors";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileType } from "@/core/vfs/lib/fileTypes";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { matchExtension } from "@/core/vfs/lib/path";
import type { VfsNode } from "@/core/vfs/lib/types";
import { switchEditorMode } from "@/tools/ide/lib/editor-mode";
import { MAX_SOURCE_FILE_BYTES, sourceFileText } from "@/tools/ide/lib/source-file";
import { IDE_ASSEMBLY_TYPE_ID, IDE_TOOL_ID } from "@/tools/ide/lib/storage/keys";
import { useEditorStore } from "@/tools/ide/store/editor-store";

const ASSEMBLY = getFileType(IDE_ASSEMBLY_TYPE_ID)!;

/** A file in Files that is no assembly source, said for whoever asked for it. */
export class NotAnAssemblySource extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotAnAssemblySource";
  }
}

/**
 * Whether a file in Files is an assembly source: one of the type, or one of no
 * type under a name an assembly source has. Any other file is somebody else's
 * document. Taken as the program's file, Save would write a program into it.
 */
export function isAssemblySource(node: Pick<VfsNode, "kind" | "typeId" | "name">): boolean {
  if (node.kind !== "file") return false;
  if (node.typeId === IDE_ASSEMBLY_TYPE_ID) return true;
  return node.typeId === "" && matchExtension(node.name, ASSEMBLY.extensions) !== "";
}

/** An assembly source read from Files: the file, and its text as the editor shows one. */
export interface ReadSourceFile {
  node: VfsNode;
  text: string;
}

export interface IdeSourceFile {
  /** The file as the strip shows it: there only while it is this program's, and marked while the program differs from it. */
  document: UseVfsDocumentResult;
  /** The file the assembly program belongs to, or null. */
  node: VfsNode | null;
  /** Whether the program differs from what that file held when it was read or written here. */
  unsaved: boolean;
  /** Read an assembly source in Files, by path or id. Rejects for a file that is none, or that cannot be read. */
  read(pathOrId: string): Promise<ReadSourceFile>;
  /** Put a file that was read in the assembly buffer, shown, as the program's file. */
  take(file: ReadSourceFile): void;
  /** Write the assembly program to its file, or to a new place. The file written, or null where it was refused. */
  save(target: SaveFileTarget | null): Promise<VfsNode | null>;
}

export function useIdeSourceFile(provided?: FileSystem): IdeSourceFile {
  const source = useEditorStore((s) => s.source);
  const replaced = useEditorStore((s) => s.sourcesReplaced);
  const document = useVfsDocument({ toolId: IDE_TOOL_ID, typeId: IDE_ASSEMBLY_TYPE_ID, fs: provided });
  /** When the file became the program's: the store's count of programs then, and the text the file held. */
  const [taken, setTaken] = useState<{ at: number; text: string } | null>(null);

  // Another program in the buffer since: the file is not this program's.
  const current = taken !== null && taken.at === replaced && document.node !== null;
  const node = current ? document.node : null;
  const unsaved = current && source !== taken.text;
  const latest = useLatest({ document, node });

  const read = useCallback(
    async (pathOrId: string): Promise<ReadSourceFile> => {
      // Waited for, not looked at: a link from Files asks for its file before the store has opened.
      const fs = provided ?? (await getFileSystem());
      const found = pathOrId.startsWith("/") ? fs.stat(pathOrId) : fs.statById(pathOrId);
      if (!found) throw new VfsError("NOT_FOUND", "That file is no longer in Files.", pathOrId);
      if (found.kind !== "file") throw new VfsError("NOT_A_FILE", `"${found.name}" is a folder.`, found.path);
      if (!isAssemblySource(found)) throw new NotAnAssemblySource(`"${found.name}" is not an assembly source.`);
      // By its recorded size, before any of it is read.
      if (found.size > MAX_SOURCE_FILE_BYTES) throw new NotAnAssemblySource(`"${found.name}" is too large to open as a program: 1 MB is the most.`);
      const { node: file, payload } = await fs.readFile(found.path);
      if (payload.encoding === "json") throw new NotAnAssemblySource(`"${found.name}" is not an assembly source.`);
      // Read as a file from this device is: no binary, and lines that end as the editor's do.
      const text = sourceFileText(file.name, payload.encoding === "text" ? new TextEncoder().encode(payload.data) : payload.data);
      if (!text.ok) throw new NotAnAssemblySource(text.reason);
      return { node: file, text: text.text };
    },
    [provided],
  );

  const take = useCallback(
    (file: ReadSourceFile) => {
      // The assembly buffer whatever the file is called: its type says what it is.
      useEditorStore.getState().replaceSource(file.text, { fileName: file.node.name });
      switchEditorMode("assembly");
      // Closed first: taking a file is a clean start.
      latest.current.document.close();
      latest.current.document.adopt(file.node.id);
      setTaken({ at: useEditorStore.getState().sourcesReplaced, text: file.text });
    },
    [latest],
  );

  const save = useCallback(
    async (target: SaveFileTarget | null): Promise<VfsNode | null> => {
      const editor = useEditorStore.getState();
      // A project's file is saved in its project.
      if (editor.projectFile) return null;
      // What is written and what it is the file of, read together: the program may be another by the time the write lands.
      const { source: text, sourcesReplaced: at } = editor;
      const open = latest.current.document;
      // Save writes the file that is this program's, never one a program before it had.
      const path = target ? target.path : (latest.current.node?.path ?? null);
      if (path === null) return null;
      const payload = { encoding: "text", data: text } as const;
      const written = target
        ? await open.saveAs({ path: target.path, typeId: target.typeId }, payload)
        : (await open.save(payload))
          ? ((provided ?? (await getFileSystem())).stat(path) ?? null)
          : null;
      if (!written) return null;
      setTaken({ at, text });
      // The tab carries the file's name, as it does for a program saved under a name.
      const now = useEditorStore.getState();
      if (now.sourcesReplaced === at) now.setFileName(written.name);
      return written;
    },
    [provided, latest],
  );

  return {
    document: current
      ? { ...document, isDirty: unsaved }
      : { ...document, node: null, path: null, needsSaveAs: true, missing: false, isDirty: false },
    node,
    unsaved,
    read,
    take,
    save,
  };
}
