/**
 * A raw binary for ROM Export
 *
 * The wizard lays ROMs out into one image, and a ROM need not be a character
 * generator: a kernal beside a character ROM is one EPROM. A raw binary is
 * any file in Files that holds bytes and is not a character ROM, which is
 * what the Binary ROM Editor's documents are. It is read by its file's id,
 * through the file store: the two tools do not import each other.
 *
 * @module tools/character-editor/lib/export/rawBinary
 */

import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { resolveExtension } from "@/core/vfs/lib/fileTypes";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { stripExtension } from "@/core/vfs/lib/path";
import { CHARACTER_SET_TYPE_ID } from "@/tools/character-editor/lib/storage/vfsMapping";

export interface RawBinary {
  /** The file's name without its extension. */
  name: string;
  bytes: Uint8Array;
}

/**
 * The raw binary a file holds, or null: for an id no file has, a folder, a
 * character ROM (a character set, read by its cell size), and a file that
 * does not hold bytes.
 */
export async function readRawBinary(id: string, openFileSystem: () => Promise<FileSystem> = getFileSystem): Promise<RawBinary | null> {
  const fs = await openFileSystem();
  const node = fs.statById(id);
  if (node?.kind !== "file" || node.typeId === CHARACTER_SET_TYPE_ID) return null;
  const { payload } = await fs.readFileById(id);
  if (payload.encoding !== "bytes") return null;
  return { name: stripExtension(node.name, resolveExtension(node.name)), bytes: payload.data };
}
