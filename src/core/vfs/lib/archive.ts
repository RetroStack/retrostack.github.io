/**
 * Everything in a folder of Files, as one archive
 *
 * Files gives out one file at a time. This is every file under a folder, or
 * under the root, in one `.zip` that keeps the folders: what there is to take
 * away before a reset, and a folder's download. Each file is written as its
 * own download would write it, so a file reads the same either way.
 *
 * Read in one pass and zipped in memory: the whole of it is held at once, as
 * the browser has to hold it to hand it over.
 *
 * @module core/vfs/lib/archive
 */

import { zipSync, type Zippable } from "fflate";
import { triggerDownload } from "@/core/lib/download";
import { payloadToBytes } from "@/core/vfs/lib/blob";
import { VfsError } from "@/core/vfs/lib/errors";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { ROOT_PATH, basenameOf, normalizePath } from "@/core/vfs/lib/path";

/** The name everything in Files is downloaded under. */
export const EVERYTHING_ARCHIVE_NAME = "retrostack-files.zip";

/**
 * The files under `folderPath`, zipped with their folders. A folder other
 * than the root is the archive's top folder, as it is when a folder is
 * zipped anywhere else. Folders with nothing in them are kept.
 */
export async function zipOfFolder(fs: FileSystem, folderPath: string = ROOT_PATH): Promise<{ bytes: Uint8Array; files: number }> {
  const top = normalizePath(folderPath);
  const folder = fs.stat(top);
  if (!folder) throw new VfsError("NOT_FOUND", `"${top}" does not exist.`, top);
  if (folder.kind !== "folder") throw new VfsError("NOT_A_FOLDER", `"${top}" is a file, not a folder.`, top);

  // What a path is called in the archive: from the root, or from the folder that was asked for.
  const cut = top === ROOT_PATH ? 1 : top.length - basenameOf(top).length;
  const nameOf = (path: string) => path.slice(cut);

  const entries: Zippable = {};
  const walk = (path: string): void => {
    for (const child of fs.list(path, { kinds: ["folder"] }).nodes) {
      entries[`${nameOf(child.path)}/`] = new Uint8Array(0);
      walk(child.path);
    }
  };
  if (top !== ROOT_PATH) entries[`${nameOf(top)}/`] = new Uint8Array(0);
  walk(top);

  const nodes = fs.search(top === ROOT_PATH ? {} : { under: top }).nodes;
  const read = await fs.readFilesMany(nodes.map((node) => node.id));
  for (const file of read.values()) entries[nameOf(file.node.path)] = payloadToBytes(file.payload);

  return { bytes: zipSync(entries), files: read.size };
}

/**
 * Hand everything in Files to the browser as one download. Resolves with how
 * many files it held, and rejects when the file store cannot be read: that
 * is when there is nothing this can save.
 */
export async function downloadEverything(openFileSystem: () => Promise<FileSystem> = getFileSystem): Promise<number> {
  const { bytes, files } = await zipOfFolder(await openFileSystem());
  triggerDownload(archiveBlob(bytes), EVERYTHING_ARCHIVE_NAME);
  return files;
}

/** An archive's bytes as the Blob a download is handed. */
export const archiveBlob = (bytes: Uint8Array): Blob => new Blob([new Uint8Array(bytes)], { type: "application/zip" });
