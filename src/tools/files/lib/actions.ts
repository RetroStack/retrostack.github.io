/**
 * What the Files page does to an item, apart from its buttons.
 *
 * Each action takes the item it acts on, says what it did in a toast, and
 * throws the file system's own error when it cannot. The buttons show that
 * error in a toast; the agent tools return it.
 *
 * @module tools/files/lib/actions
 */

import { ITEM_MESSAGES } from "@/core/library/lib/messages";
import { triggerDownload } from "@/core/lib/download";
import { formatCount } from "@/core/lib/utils/formatting";
import { archiveBlob, downloadEverything, EVERYTHING_ARCHIVE_NAME, zipOfFolder } from "@/core/vfs/lib/archive";
import { payloadToBlob } from "@/core/vfs/lib/blob";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { freeFileName, joinPath, parentOf, stripExtension } from "@/core/vfs/lib/path";
import type { VfsEncoding, VfsNode, VfsPayload } from "@/core/vfs/lib/types";
import { isVfsError } from "@/core/vfs/lib/errors";
import { getFileType, resolveExtension, UNKNOWN_TYPE_ID, UNKNOWN_TYPE_LABEL, VFS_FILE_TYPES, type VfsFileType } from "@/core/vfs/lib/fileTypes";

/**
 * Why Files will not do something to an item: the details pane's buttons say
 * it in their titles, the agent tools refuse with it, and the page's toast
 * shows it. They were typed out in each place, and one of the titles stopped
 * short.
 */
export const FILES_REASONS = {
  noOpener: "No tool in the app opens this kind of file.",
  lockFolder: "Only files can be locked.",
  lockBuiltIn: "Built-in files are already protected.",
  renameBuiltIn: "Built-in files cannot be renamed.",
  deleteBuiltIn: "Built-in files cannot be deleted.",
  deleteLocked: "Unlock it first.",
  moveBuiltIn: "Built-in files stay where they are.",
  moveLocked: "Unlock it first.",
  typeFolder: "Only files have a type.",
  typeBuiltIn: "Built-in files keep the type they came with.",
  typeLocked: "Unlock it first.",
} as const;

/** The most a file may measure to be taken in: what an agent's file argument may, and what the editors open. */
export const MAX_UPLOAD_BYTES = 16 * 1024 * 1024;
/** The type whose files are read by a cell size their bytes do not carry. */
export const CHARACTER_ROM_TYPE_ID = "character-rom";

/** A file to take in. */
export interface UploadRequest {
  /** The folder it goes into. */
  folder: string;
  name: string;
  bytes: Uint8Array;
  /** The type it is stored as; `UNKNOWN_TYPE_ID` for none. */
  typeId: string;
  /** A character ROM's cell, which the Character ROM Editor reads the set by. 8 by 8 when left out. */
  characterSize?: { width: number; height: number };
}

/** A refusal the caller caused: the file is not what its type holds, or its name is taken. */
export class UploadRefusal extends Error {
  constructor(
    readonly reason: "not-that-type" | "name-taken",
    message: string,
  ) {
    super(message);
    this.name = "UploadRefusal";
  }
}

/** The file's bytes as its type holds them: a song is JSON in the store, not the text of it. */
function payloadOf({ name, bytes, typeId }: UploadRequest): VfsPayload {
  const type = getFileType(typeId);
  // Copied: what is stored owns its bytes, and these may be a view into something larger.
  if (!type || type.encoding === "bytes") return { encoding: "bytes", data: new Uint8Array(bytes) };
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new UploadRefusal("not-that-type", `${name} is not text, which ${articled(type.label)} has to be.`);
  }
  if (type.encoding === "text") return { encoding: "text", data: text };
  try {
    return { encoding: "json", data: JSON.parse(text) as unknown };
  } catch {
    throw new UploadRefusal("not-that-type", `${name} is not valid JSON, which ${articled(type.label)} has to be.`);
  }
}

const articled = (label: string) => `${/^[aeiou]/i.test(label) ? "an" : "a"} ${label}`;

/**
 * Why `node` cannot be moved into the folder at `folderPath`, or null when it
 * can: said under the Move dialog's tree before the click, where the file
 * system would say it after. The wording is the file system's own.
 */
export function moveProblem(fs: FileSystem, node: VfsNode, folderPath: string): string | null {
  if (folderPath === (parentOf(node.path) ?? "/")) return "It is in this folder already.";
  if (node.kind === "folder" && (folderPath === node.path || folderPath.startsWith(`${node.path}/`))) return "A folder cannot be moved inside itself.";
  if (fs.exists(joinPath(folderPath, node.name))) return `"${node.name}" already exists there.`;
  return null;
}

/** The name a duplicate is given: "<name> (Copy)" before the extension, counted on while that is taken. */
export function copyNameFor(fs: FileSystem, node: VfsNode): string {
  const extension = node.kind === "file" ? resolveExtension(node.name) : "";
  const stem = stripExtension(node.name, extension);
  const folder = parentOf(node.path) ?? "/";
  return freeFileName(`${stem} (Copy)${node.name.slice(stem.length)}`, extension, (candidate) => fs.exists(joinPath(folder, candidate)));
}

const HOLDS: Record<VfsEncoding, string> = { bytes: "bytes", text: "text", json: "JSON" };

/** The types a file holding `encoding` can be given: those that hold the same kind of data. */
export function typeChoicesFor(encoding: VfsEncoding): VfsFileType[] {
  return VFS_FILE_TYPES.filter((type) => type.encoding === encoding);
}

/**
 * Why a file holding `encoding` cannot be called `typeId`, or null when it
 * can. The bytes do not change with what they are called: a ROM typed as a
 * song would be handed to a tool that reads JSON.
 */
export function typeMismatch(name: string, encoding: VfsEncoding, typeId: string): string | null {
  // No type at all is a state any file may be in: no tool claims it.
  if (typeId === UNKNOWN_TYPE_ID) return null;
  const type = getFileType(typeId);
  if (!type) return `There is no file type "${typeId}".`;
  if (type.encoding === encoding) return null;
  const fits = typeChoicesFor(encoding).map((choice) => choice.label);
  return `${name} holds ${HOLDS[encoding]}, and the ${type.label} type holds ${HOLDS[type.encoding]}. The types that fit: ${fits.join(", ")}.`;
}

export type FilesActions = ReturnType<typeof createFilesActions>;

export function createFilesActions(fs: FileSystem, notify: (message: string) => void) {
  return {
    /** A file as it is; a folder as an archive of everything in it, named for the folder. */
    async download(node: VfsNode): Promise<void> {
      if (node.kind === "folder") {
        const name = `${node.name}.zip`;
        triggerDownload(archiveBlob((await zipOfFolder(fs, node.path)).bytes), name);
        notify(ITEM_MESSAGES.downloaded(name));
        return;
      }
      const file = await fs.readFile(node.path);
      triggerDownload(payloadToBlob(file.payload), node.name);
      notify(ITEM_MESSAGES.downloaded(node.name));
    },
    /** Everything in Files as one archive: what there is to take away before a reset. Resolves with how many files it held. */
    async downloadAll(): Promise<number> {
      const files = await downloadEverything(async () => fs);
      notify(`Downloaded ${formatCount(files, "file")} as "${EVERYTHING_ARCHIVE_NAME}"`);
      return files;
    },
    async createFolder(parentPath: string, name: string): Promise<VfsNode> {
      const folder = await fs.createFolder(joinPath(parentPath, name));
      notify(ITEM_MESSAGES.created(name));
      return folder;
    },
    async rename(node: VfsNode, name: string): Promise<VfsNode> {
      const renamed = await fs.rename(node.path, name);
      notify(ITEM_MESSAGES.renamedTo(name));
      return renamed;
    },
    async remove(node: VfsNode): Promise<void> {
      await fs.remove(node.path, { recursive: node.kind === "folder" });
      notify(ITEM_MESSAGES.deleted(node.name));
    },
    async setLocked(node: VfsNode, locked: boolean): Promise<VfsNode> {
      const changed = await fs.setLocked(node.path, locked);
      notify(locked ? "Locked" : "Unlocked");
      return changed;
    },
    async setPinned(node: VfsNode, pinned: boolean): Promise<VfsNode> {
      const changed = await fs.setUserMeta(node.path, { isPinned: pinned });
      notify(pinned ? "Pinned" : "Unpinned");
      return changed;
    },
    /** Into another folder, under its own name. Nothing there is replaced. */
    async move(node: VfsNode, folderPath: string): Promise<VfsNode> {
      const moved = await fs.move(node.path, folderPath);
      notify(`Moved "${node.name}" to ${parentOf(moved.path) ?? "/"}`);
      return moved;
    },
    /**
     * A copy beside the original, a folder with everything in it. Named
     * "<name> (Copy)" unless a name is given, and a name given that is taken
     * is refused. The copy is the user's own, whatever the original was.
     */
    async duplicate(node: VfsNode, name?: string): Promise<VfsNode> {
      const copy = await fs.copy(node.path, joinPath(parentOf(node.path) ?? "/", name ?? copyNameFor(fs, node)));
      notify(ITEM_MESSAGES.duplicated(node.name));
      return copy;
    },
    /**
     * Take a file in. It is new or it is refused: a name already in the
     * folder is never replaced.
     */
    async upload(request: UploadRequest): Promise<VfsNode> {
      const payload = payloadOf(request);
      const { width, height } = request.characterSize ?? { width: 8, height: 8 };
      // What the character editor reads a set by, and lists it with. The bytes of a ROM say neither.
      const facets = request.typeId === CHARACTER_ROM_TYPE_ID ? { width, height, characterCount: Math.floor(request.bytes.length / (Math.ceil(width / 8) * height)) } : undefined;
      try {
        const written = await fs.writeFile(joinPath(request.folder, request.name), payload, { createOnly: true, typeId: request.typeId, facets });
        notify(`Uploaded "${written.name}"`);
        return written;
      } catch (cause) {
        if (!isVfsError(cause, "EXISTS")) throw cause;
        throw new UploadRefusal("name-taken", `A file named "${request.name}" is already in ${request.folder}. Give this one another name.`);
      }
    },
    /** Give a file another type. The caller has checked that it fits (`typeMismatch`); it is refused here all the same. */
    async changeType(node: VfsNode, typeId: string): Promise<VfsNode> {
      const { payload } = await fs.readFile(node.path);
      const mismatch = typeMismatch(node.name, payload.encoding, typeId);
      if (mismatch) throw new Error(mismatch);
      const changed = await fs.setTypeId(node.path, typeId);
      notify(`Type changed to ${getFileType(typeId)?.label ?? UNKNOWN_TYPE_LABEL}`);
      return changed;
    },
  };
}
