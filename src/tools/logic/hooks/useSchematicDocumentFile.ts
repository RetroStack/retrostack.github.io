"use client";

/**
 * useSchematicDocumentFile
 *
 * The file in Files the sheet belongs to. Open reads a schematic there
 * through the same reader a file from this computer goes through, and Save
 * writes the sheet as Save does for a download: a circuit, without runtime
 * state. So a snapshot is opened but never taken as the sheet's file: Save
 * would write a circuit over the state it holds. The sheet's own count of
 * unsaved work is the one that is shown, so the strip and the leave guard
 * cannot disagree.
 *
 * New, and Open of a file from this computer, put a sheet there that is no
 * file's. They are not told about Files: the file is the sheet's only for as
 * long as no other document has been put on the sheet since it was opened or
 * saved, which the sheet counts.
 *
 * @module tools/logic/hooks/useSchematicDocumentFile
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
import { useSchematicFile } from "@/tools/logic/lib/SchematicContext";
import { LOGIC_SCHEMATIC_TYPE_ID, LOGIC_TOOL_ID } from "@/tools/logic/lib/storage/keys";
import type { LoadResult } from "@/tools/logic/lib/types";

/** The largest file read as a schematic: what an agent's file argument may be. */
const MAX_SCHEMATIC_BYTES = 16 * 1024 * 1024;

const SCHEMATIC = getFileType(LOGIC_SCHEMATIC_TYPE_ID)!;

/** A file in Files that is no schematic, said for whoever asked for it. */
export class NotASchematicFile extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotASchematicFile";
  }
}

/**
 * Whether a file in Files is a schematic: one of the type, or one of no type
 * under a name a schematic has. Any other file is somebody else's document.
 * Taken as the sheet's file, Save would write a schematic into it.
 */
export function isSchematicFile(node: Pick<VfsNode, "kind" | "typeId" | "name">): boolean {
  if (node.kind !== "file") return false;
  if (node.typeId === LOGIC_SCHEMATIC_TYPE_ID) return true;
  return node.typeId === "" && matchExtension(node.name, SCHEMATIC.extensions) !== "";
}

export interface SchematicDocumentFile {
  /** The open file as the strip shows it, with the sheet's own count of unsaved work. */
  document: UseVfsDocumentResult;
  /** The file the sheet belongs to, or null. */
  node: VfsNode | null;
  /**
   * Open a schematic from Files in place of the sheet, by path or id. The
   * reader's outcome comes back as it does for a file from this computer, with
   * whether the file was taken as the sheet's: a circuit is, a snapshot is
   * not. A file that is no schematic, or cannot be read, rejects.
   */
  open(pathOrId: string): Promise<{ node: VfsNode; result: LoadResult; taken: boolean }>;
  /** Write the sheet to the open file, or to a new place. The file written, or null where it was refused. */
  save(target: SaveFileTarget | null): Promise<VfsNode | null>;
  /** The sheet is no file's any more: a recovered copy was put on it. */
  forget(): void;
}

export function useSchematicDocumentFile(provided?: FileSystem): SchematicDocumentFile {
  const sheet = useSchematicFile();
  const document = useVfsDocument({ toolId: LOGIC_TOOL_ID, typeId: LOGIC_SCHEMATIC_TYPE_ID, fs: provided });
  /** When the file became the sheet's: the sheet's count of the documents put on it, then. */
  const [takenAt, setTakenAt] = useState<number | null>(null);

  // Another document on the sheet since: the file is not this sheet's.
  const current = takenAt === sheet.documentsReplaced && document.node !== null;
  const node = current ? document.node : null;
  const latest = useLatest({ sheet, document, node });

  const open = useCallback(
    async (pathOrId: string) => {
      // Waited for, not looked at: a link from Files asks for its file before the store has opened.
      const fs = provided ?? (await getFileSystem());
      const found = pathOrId.startsWith("/") ? fs.stat(pathOrId) : fs.statById(pathOrId);
      if (!found) throw new VfsError("NOT_FOUND", "That file is no longer in Files.", pathOrId);
      if (found.kind !== "file") throw new VfsError("NOT_A_FILE", `"${found.name}" is a folder.`, found.path);
      if (!isSchematicFile(found)) throw new NotASchematicFile(`"${found.name}" is not a schematic.`);
      // By its recorded size, before any of it is read.
      if (found.size > MAX_SCHEMATIC_BYTES) throw new NotASchematicFile(`"${found.name}" is too large to be a schematic.`);
      const { node: read, payload } = await fs.readFileById(found.id);
      if (payload.encoding === "bytes") throw new NotASchematicFile(`"${found.name}" is not a schematic.`);
      const text = payload.encoding === "json" ? JSON.stringify(payload.data) : payload.data;

      // The sheet counts the documents put on it. This one is the next.
      const before = latest.current.sheet.documentsReplaced;
      const result = await latest.current.sheet.loadSchematic(new File([text], read.name, { type: "application/json" }));
      // A snapshot stays its own file: Save writes a circuit, which would drop the state it holds.
      const taken = result.ok && result.kind === "circuit";
      if (taken) {
        // Closed first: taking a file is a clean start.
        latest.current.document.close();
        latest.current.document.adopt(read.id);
        setTakenAt(before + 1);
      }
      return { node: read, result, taken };
    },
    [provided, latest],
  );

  const save = useCallback(
    async (target: SaveFileTarget | null): Promise<VfsNode | null> => {
      // Captured and marked from one render: what is marked saved is what was written, whatever is drawn meanwhile.
      const { captureDocument, markSaved, documentsReplaced } = latest.current.sheet;
      const open = latest.current.document;
      // Save writes the file that is this sheet's, never one a sheet before it had.
      const path = target ? target.path : (latest.current.node?.path ?? null);
      if (path === null) return null;
      // Through JSON, as it is stored: a copy the sheet's later changes do not reach.
      const payload = { encoding: "json", data: JSON.parse(JSON.stringify(captureDocument())) as unknown } as const;
      const written = target
        ? await open.saveAs({ path: target.path, typeId: target.typeId }, payload)
        : (await open.save(payload))
          ? ((provided ?? (await getFileSystem())).stat(path) ?? null)
          : null;
      if (!written) return null;
      markSaved();
      setTakenAt(documentsReplaced);
      return written;
    },
    [provided, latest],
  );

  const forget = useCallback(() => {
    setTakenAt(null);
    latest.current.document.close();
  }, [latest]);

  return {
    // What the strip shows: the file only while it is this sheet's, and the sheet's own unsaved work.
    document: current
      ? { ...document, isDirty: sheet.isDirty }
      : { ...document, node: null, path: null, needsSaveAs: true, missing: false, isDirty: sheet.isDirty },
    node,
    open,
    save,
    forget,
  };
}
