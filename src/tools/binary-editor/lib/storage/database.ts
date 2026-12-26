/**
 * Binary Editor - its part of the shared database
 *
 * Opening the shared database for the binary editor, falling back to
 * localStorage where there is no IndexedDB at all, the corruption state the
 * tool's dialog reads, and the one-time move of documents out of the
 * database the editor had to itself before it shared one.
 *
 * @module tools/binary-editor/lib/storage/database
 */

import { promisifyRequest, promisifyTransaction } from "@/core/lib/storage/idb";
import {
  BINARY_EDITOR_STORE_NAME,
  BINARY_EDITOR_SNAPSHOTS_STORE,
  BINARY_EDITOR_AUTOSAVE_STORE,
} from "./keys";
import { LocalStorageBinaryDocumentStorage } from "./localStorageBinaryDocumentStorage";
import { localSnapshotKeys } from "./snapshots";
import {
  openSharedDatabase,
  StorageInitError,
  closeSharedDatabase,
  resetToolStores,
} from "@/core/lib/storage/database";
import { sharedDatabaseCorruption } from "@/core/lib/storage/corruption";
import type { CorruptionCallback, CorruptionState } from "@/core/lib/storage/corruption";
import { LEGACY_DB_NAME } from "@/tools/binary-editor/lib/storage/keys";
import { createLogger } from "@/core/lib/log";

const log = createLogger("binary-editor");

// =============================================================================
// Database Corruption State (uses shared manager)
// =============================================================================

/**
 * Get current database corruption state
 */
export function getDatabaseCorruptionState(): CorruptionState {
  return sharedDatabaseCorruption.getState();
}

/**
 * Subscribe to database corruption events
 * @param listener - Callback when corruption is detected
 * @returns Unsubscribe function
 */
export function onDatabaseCorruption(listener: CorruptionCallback): () => void {
  return sharedDatabaseCorruption.subscribe(listener);
}

/**
 * Recover from a corrupted database and reload the page.
 *
 * Empties the binary editor's own stores: snapshots, and the copies of
 * unsaved changes kept for recovery. The documents are files now, in stores
 * that are every tool's, and are not touched: a document that has to go is
 * deleted in the library or in Files. Nor are the store and the localStorage
 * copies an earlier release kept its documents in. They are the only copy of
 * a returning user's documents until `legacyAdoption.ts` has brought them
 * across, and they stay afterwards; the record of what was adopted stays too.
 *
 * Deleting the whole database is the last resort for a database too damaged
 * to run a transaction on. A blocked deletion rejects, so the recovery dialog
 * can ask the user to close other tabs and try again rather than reloading
 * into the same state.
 *
 * @param reload Injected so tests can observe it; production reloads the page.
 */
export async function resetDatabase(reload?: () => void): Promise<void> {
  if (typeof window === "undefined") return;

  await resetToolStores({
    stores: [BINARY_EDITOR_SNAPSHOTS_STORE, BINARY_EDITOR_AUTOSAVE_STORE],
    // Snapshots are kept in localStorage in a browser without IndexedDB, and go as the others do.
    localKeys: localSnapshotKeys(),
    reload,
  });
}

// =============================================================================
// Legacy Database Migration
// =============================================================================

/**
 * Whether the legacy database exists, without creating it.
 *
 * indexedDB.open() with no version creates the database when it is absent,
 * which is what this probe used to do: every page load in a browser that never
 * had the legacy database created an empty one and left it behind. Browsers
 * without indexedDB.databases() (Firefox) skip the migration rather than risk
 * that; no deployed build ever wrote the legacy database, so nothing is lost.
 */
async function legacyDatabaseExists(): Promise<boolean> {
  if (typeof indexedDB === "undefined" || typeof indexedDB.databases !== "function") return false;

  try {
    const databases = await indexedDB.databases();
    return databases.some((entry) => entry.name === LEGACY_DB_NAME);
  } catch {
    return false;
  }
}

/**
 * Migrate data from legacy database to shared database
 */
async function migrateLegacyData(): Promise<void> {
  if (typeof indexedDB === "undefined") return;

  if (!(await legacyDatabaseExists())) return;

  try {
    // Open legacy database
    const legacyDb = await promisifyRequest(indexedDB.open(LEGACY_DB_NAME));

    // Get all documents from legacy database
    const legacyDocs: unknown[] = legacyDb.objectStoreNames.contains("binary-editor-documents")
      ? await promisifyRequest(
          legacyDb.transaction(["binary-editor-documents"], "readonly").objectStore("binary-editor-documents").getAll(),
        )
      : [];

    legacyDb.close();

    if (legacyDocs.length === 0) {
      // Delete empty legacy database
      await deleteLegacyDatabase();
      return;
    }

    // Open shared database and copy documents
    const { db: sharedDb, reason, error } = await openSharedDatabase();
    if (!sharedDb) {
      // The legacy database is left as it is, for the next visit to move.
      log.warn(`the shared database did not open (${reason ?? "failed"}), so the legacy documents were not moved this time:`, error);
      return;
    }

    // Check if the store exists in the shared database
    if (!sharedDb.objectStoreNames.contains(BINARY_EDITOR_STORE_NAME)) {
      log.warn("the shared database has no store for binary documents, so the legacy documents were not moved this time");
      // Don't delete legacy database - keep it for future migration attempts
      return;
    }

    // Copy documents to shared database
    const transaction = sharedDb.transaction([BINARY_EDITOR_STORE_NAME], "readwrite");
    const store = transaction.objectStore(BINARY_EDITOR_STORE_NAME);
    for (const doc of legacyDocs) {
      store.put(doc);
    }
    await promisifyTransaction(transaction, "Legacy migration");

    // Delete legacy database after successful migration
    await deleteLegacyDatabase();
  } catch (error) {
    log.error("the legacy documents could not be moved into the shared database:", error);
  }
}

/**
 * Delete the legacy database
 */
async function deleteLegacyDatabase(): Promise<void> {
  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(LEGACY_DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => {
      log.warn("the emptied legacy database could not be deleted");
      resolve();
    };
  });
}

/**
 * The migration, run when this module loads (in a browser). Its promise is
 * here for whoever has to know it is over, which today is its test: that
 * waited a fixed 50 ms and, on a loaded machine, read the database first.
 * It never rejects: the migration catches and logs its own failures.
 */
export const legacyMigration: Promise<void> = typeof window !== "undefined" ? migrateLegacyData() : Promise.resolve();

// =============================================================================
// IndexedDB Access (uses shared database)
// =============================================================================

/**
 * Open the shared database for binary editor operations
 */
export async function openDatabase(): Promise<IDBDatabase> {
  const { db, success, reason, error } = await openSharedDatabase();
  if (!success || !db) {
    throw new StorageInitError(reason ?? "failed", error || "Failed to open database");
  }

  // Verify the binary editor store exists
  if (!db.objectStoreNames.contains(BINARY_EDITOR_STORE_NAME)) {
    const availableStores = Array.from(db.objectStoreNames);
    // Every call meets the same database, and each caller reports its own failure.
    log.errorOnce("store-missing", `the database (v${db.version}) has no "${BINARY_EDITOR_STORE_NAME}" store; it has:`, availableStores);

    // Release the connection through its owner. Closing the handle directly
    // left the opener's cache holding a dead connection, so every later
    // transaction in either tool threw InvalidStateError.
    closeSharedDatabase();

    // Not advice to clear the browser's IndexedDB: that is the one database
    // every tool's documents are in. Nor to use the recovery dialog, which
    // does not open for this and would not put the store back.
    throw new Error(
      `Binary editor store not found (DB v${db.version}, stores: ${availableStores.join(", ")}). ` +
        "Reload the page; if this keeps happening, report it.",
    );
  }

  return db;
}

// =============================================================================
// localStorage Fallback
// =============================================================================

/**
 * localStorage-backed document storage, used only when IndexedDB is genuinely
 * absent - private browsing, or a restricted context.
 *
 * The character editor has had this since `CharacterStorage._initialize`
 * (`character-editor/lib/storage/storage.ts`) learned to set `db = null` on
 * `reason === "unavailable"`. The binary editor never did: every document
 * function called `openDatabase()`, which throws, so with no IndexedDB the tool
 * failed outright rather than degrading. A working fallback existed in
 * `createBinaryDocumentStorageWithFallback` but had no callers.
 *
 * Only `reason === "unavailable"` selects the fallback. A blocked upgrade or a
 * failed open must keep surfacing as an error - silently writing to localStorage
 * in those cases would leave the library looking empty while every save went
 * somewhere the next session never reads.
 */
let fallbackStorage: LocalStorageBinaryDocumentStorage | null = null;
let fallbackResolved = false;

export async function getFallbackStorage(): Promise<LocalStorageBinaryDocumentStorage | null> {
  if (fallbackResolved) return fallbackStorage;

  const { success, reason } = await openSharedDatabase();
  if (!success && reason === "unavailable") {
    const storage = new LocalStorageBinaryDocumentStorage();
    await storage.initialize();
    fallbackStorage = storage;
    log.warn("IndexedDB is unavailable; binary documents are kept in localStorage.");
  }

  fallbackResolved = true;
  return fallbackStorage;
}

/** Where documents are kept: the database, or localStorage in a browser that offers none. */
export async function documentStorageBackend(): Promise<"indexeddb" | "localstorage"> {
  return (await getFallbackStorage()) ? "localstorage" : "indexeddb";
}
