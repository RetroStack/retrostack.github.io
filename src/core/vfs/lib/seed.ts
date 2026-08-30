/**
 * Seeded folders
 *
 * A brand new filesystem gets one folder per file type, so the Save dialog has
 * somewhere sensible to point and the browser is not an empty box on first
 * visit.
 *
 * Seeding happens **once**, gated on a localStorage flag rather than on whether
 * the folders are present. That difference matters: a user who deletes
 * /Songs because they do not write chiptunes should not find it back on the
 * next reload. Folders are the user's, not ours - which is also why they are
 * created writable and unlocked, and why nothing here marks them read-only.
 *
 * Built-in *content* is a separate matter and is seeded by each tool, because
 * the bytes live in that tool's data and core must not import it.
 *
 * @module core/vfs/lib/seed
 */

import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { SEEDED_FOLDERS } from "@/core/vfs/lib/fileTypes";
import { VFS_STORAGE_KEY_SEEDED } from "@/core/vfs/lib/keys";
import { isVfsError } from "@/core/vfs/lib/errors";

/**
 * Create the type folders, once per browser.
 *
 * Returns the folders it created, which is empty on every run after the first.
 */
export async function seedFolders(
  fs: FileSystem,
  storage: IKeyValueStorage = createLocalStorageWrapper(),
  folders: readonly string[] = SEEDED_FOLDERS,
): Promise<string[]> {
  if (storage.getItem(VFS_STORAGE_KEY_SEEDED) === "true") return [];

  const created: string[] = [];
  for (const folder of folders) {
    try {
      await fs.ensureFolder(folder);
      created.push(folder);
    } catch (error) {
      // A name already taken by a file is the user's arrangement, not a
      // failure worth stopping the app for; the Save dialog falls back to the
      // root. Anything else is worth knowing about but still not fatal - the
      // filesystem works perfectly well with no seeded folders at all.
      if (!isVfsError(error, "NOT_A_FOLDER")) {
        console.warn(`[vfs] could not create the "${folder}" folder`, error);
      }
    }
  }

  try {
    storage.setItem(VFS_STORAGE_KEY_SEEDED, "true");
  } catch {
    // Unable to record that seeding happened. The folders exist; the worst case
    // is that ensureFolder runs again next time and finds them already there.
  }

  return created;
}

/** Forget that seeding happened, so the folders are recreated. For tests. */
export function resetSeed(storage: IKeyValueStorage = createLocalStorageWrapper()): void {
  storage.removeItem(VFS_STORAGE_KEY_SEEDED);
}
