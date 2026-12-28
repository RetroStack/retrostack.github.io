/**
 * Filesystem storage keys
 *
 * The IndexedDB store names live with the rest of the schema in
 * `core/lib/storage/keyGenerator`; what belongs here are the localStorage keys
 * the filesystem owns - the write journal, and the per-tool memory of which
 * folder was last saved into.
 *
 * `vfsLastFolderKey` takes the tool id as a parameter rather than enumerating
 * tools, so core still names no tool.
 *
 * @module core/vfs/lib/keys
 */

import { createStorageKey } from "@/core/lib/storage/keyGenerator";

/**
 * The synchronous write journal.
 *
 * Every write that fits (see `VFS_JOURNAL_MAX_ENTRY_BYTES`) is recorded here
 * before it reaches IndexedDB, so a tab killed inside the commit window still
 * has the data on next start, and so does a write whose commit failed.
 * `initialize()` replays and clears it. It is a net and not a promise: the
 * oldest entries are dropped to keep it in its budget
 * (`VFS_JOURNAL_MAX_TOTAL_BYTES`), and a full localStorage can refuse an
 * entry, in which case the commit goes on without one.
 */
export const VFS_STORAGE_KEY_JOURNAL = createStorageKey("vfs", "journal");

/** Monotonic counter that orders journal entries written by this tab. */
export const VFS_STORAGE_KEY_JOURNAL_SEQ = createStorageKey("vfs", "journal-seq");

/** Set once the seeded folders have been created, so seeding is done once. */
export const VFS_STORAGE_KEY_SEEDED = createStorageKey("vfs", "seeded");

/** The BroadcastChannel on which a tab tells the others what it committed. */
export const VFS_CHANNEL_NAME = createStorageKey("vfs", "changes");

/** Where `toolId` last saved a file. Falls back to the type's default folder. */
export function vfsLastFolderKey(toolId: string): string {
  return createStorageKey("vfs", `last-folder-${toolId}`);
}

/**
 * Journal limits.
 *
 * localStorage is roughly 5 MB of strings and binary payloads need base64
 * (+33%), so the journal cannot promise crash-safety for a 16 MB ROM. It takes
 * what fits and says so: entries above the per-entry ceiling are applied and
 * committed asynchronously without a journal record. Every payload that
 * motivated the journal - assembly source, GAL source, schematics, songs,
 * character ROMs - is kilobytes.
 */
export const VFS_JOURNAL_MAX_ENTRY_BYTES = 1024 * 1024;

/** Total journal budget across all pending entries, oldest evicted first. */
export const VFS_JOURNAL_MAX_TOTAL_BYTES = 4 * 1024 * 1024;
