/**
 * The shared filesystem instance
 *
 * One instance per tab. The index it holds is the read path for every list,
 * search and dialog, so a second instance would mean two views of the same
 * database drifting apart - and a change made in one would not reach the other
 * through `subscribe`.
 *
 * Everything that consumes the filesystem takes it as a parameter, so tests
 * inject a `MemoryBackend`-backed instance instead of reaching for this.
 *
 * @module core/vfs/lib/instance
 */

import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { IndexedDbBackend } from "@/core/vfs/lib/IndexedDbBackend";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { seedFolders } from "@/core/vfs/lib/seed";

let instance: FileSystem | null = null;
let opening: Promise<FileSystem> | null = null;

/**
 * The filesystem, opened, reconciled and seeded.
 *
 * Concurrent callers share one open: two tools mounting at once must not each
 * build an index and each seed the folders.
 */
export function getFileSystem(): Promise<FileSystem> {
  if (instance) return Promise.resolve(instance);
  if (opening) return opening;

  opening = (async () => {
    const fs = new FileSystem(new IndexedDbBackend());
    await fs.initialize();
    await seedFolders(fs);
    instance = fs;
    opening = null;
    return fs;
  })().catch((error) => {
    // Leave nothing cached: a failed open is usually a closed private-mode
    // window or another tab holding an upgrade, and the next attempt may well
    // succeed. Caching the rejection would make the failure permanent.
    opening = null;
    throw error;
  });

  return opening;
}

/** The instance if it is already open, without opening one. */
export function getOpenFileSystem(): FileSystem | null {
  return instance;
}

/**
 * Replace the shared instance, for tests and for the corruption reset path.
 *
 * Passing nothing forgets the current one so the next call opens afresh.
 */
export function setFileSystem(next: FileSystem | null): void {
  instance = next;
  opening = null;
}

/** A filesystem backed by memory, opened and seeded. For tests. */
export async function createMemoryFileSystem(): Promise<FileSystem> {
  const fs = new FileSystem(new MemoryBackend());
  await fs.initialize();
  return fs;
}
