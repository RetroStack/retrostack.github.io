/**
 * The shared filesystem instance
 *
 * One instance per tab, on IndexedDB, or on memory for the visit in a browser
 * that has none. The index it holds is the read path for every list,
 * search and dialog, so a second instance would mean two views of the same
 * database drifting apart - and a change made in one would not reach the other
 * through `subscribe`. Other tabs are kept in step over a BroadcastChannel; see
 * `channel.ts`.
 *
 * Everything that consumes the filesystem takes it as a parameter, so tests
 * inject a `MemoryBackend`-backed instance instead of reaching for this.
 *
 * @module core/vfs/lib/instance
 */

import { isIndexedDBAvailable, resetToolStores } from "@/core/lib/storage/database";
import { VFS_STORES } from "@/core/lib/storage/keyGenerator";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import type { VfsBackend } from "@/core/vfs/lib/backend";
import { createBroadcastVfsChannel } from "@/core/vfs/lib/channel";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { IndexedDbBackend } from "@/core/vfs/lib/IndexedDbBackend";
import { journalKeys, VfsJournal } from "@/core/vfs/lib/journal";
import { VFS_STORAGE_KEY_SEEDED } from "@/core/vfs/lib/keys";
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
    const lasting = isIndexedDBAvailable();
    const fs = lasting ? new FileSystem(new IndexedDbBackend(), { channel: createBroadcastVfsChannel() }) : sessionFileSystem();
    await fs.initialize();
    // The marker that folders were seeded is the lasting store's. A store for
    // the visit starts empty every time, so it is seeded every time, and it
    // leaves no marker: one left here would keep the folders out of the
    // database on the day this browser offers it.
    await (lasting ? seedFolders(fs) : seedFolders(fs, createMemoryStorage()));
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

/**
 * The store for a browser that offers no IndexedDB: held in memory, for this
 * tab, until it closes or reloads.
 *
 * Only for a browser without the database. One that has it and cannot open it
 * - another tab holds an upgrade, the disk is full - still fails, because the
 * user's files are in there and an empty library in their place would hide
 * that.
 *
 * Its write journal is in memory too. The journal is what brings an
 * unfinished write back on the next visit; in localStorage it would replay
 * one into a later visit's empty store. And it has no line to other tabs:
 * each has a store of its own.
 */
function sessionFileSystem(): FileSystem {
  return new FileSystem(new MemoryBackend(), { journal: new VfsJournal(createMemoryStorage()), persistent: false });
}

/** The instance if it is already open, without opening one. */
export function getOpenFileSystem(): FileSystem | null {
  return instance;
}

/**
 * Replace the shared instance, for tests and for `resetFileSystem`.
 *
 * Passing nothing forgets the current one so the next call opens afresh.
 */
export function setFileSystem(next: FileSystem | null): void {
  instance = next;
  opening = null;
}

/** What `resetFileSystem` does, in the words the recovery dialog shows. */
export const FILE_SYSTEM_RESET_EFFECTS: readonly string[] = [
  "Delete every file and folder in Files, whichever tool it belongs to",
  "Bring the built-in files back the next time each tool opens",
];

/**
 * The reset for a fault the file store reported.
 *
 * Empties the file store's three stores and every tab's write journal, forgets
 * the open instance and reloads. The journals go because a write that never
 * landed would be replayed into the emptied store, under a folder that is no
 * longer there. The seeding marker goes so the folders every tool saves into
 * are created again; built-in files need no marker, they are reconciled
 * against what is stored.
 *
 * This deletes every tool's files, so it runs only for a fault the file store
 * itself raised, and the dialog lists `FILE_SYSTEM_RESET_EFFECTS` rather than
 * the open tool's own. Rejects without reloading when nothing was reset; see
 * `resetToolStores`.
 *
 * @param reload Injected so tests can observe it; production reloads the page.
 */
export async function resetFileSystem(reload: () => void = () => window.location.reload()): Promise<void> {
  await resetToolStores({
    stores: Object.values(VFS_STORES),
    localKeys: [...journalKeys(), VFS_STORAGE_KEY_SEEDED],
    reload: () => {
      setFileSystem(null);
      reload();
    },
  });
}

/**
 * A filesystem backed by memory, opened. For tests.
 *
 * Its write journal is in memory as well, unless a test hands one in: a
 * `FileSystem`'s own default is the browser's localStorage, where a test would
 * leave its writes for the next one to find.
 *
 * It says it lasts, as the store it stands in for does. `persistent: false`
 * makes it the store a browser with no IndexedDB is given.
 */
export async function createMemoryFileSystem(
  options: { backend?: VfsBackend; journal?: VfsJournal; now?: () => number; persistent?: boolean } = {},
): Promise<FileSystem> {
  const fs = new FileSystem(options.backend ?? new MemoryBackend(), {
    journal: options.journal ?? new VfsJournal(createMemoryStorage()),
    ...(options.now && { now: options.now }),
    ...(options.persistent !== undefined && { persistent: options.persistent }),
  });
  await fs.initialize();
  return fs;
}
