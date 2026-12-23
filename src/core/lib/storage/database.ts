/**
 * Shared Database Manager
 *
 * Provides a unified IndexedDB database for all tools in the application.
 * Handles database opening, upgrades, and corruption detection.
 *
 * @module lib/storage/database
 */

import { promisifyTransaction } from "@/core/lib/storage/idb";
import {
  SHARED_DB_CONFIG,
  CHARACTER_EDITOR_STORES,
  BINARY_EDITOR_STORES,
  CHIPTUNE_STORES,
  VFS_STORES,
} from "./keyGenerator";
import { STALE_AFTER_RESET, STALE_AFTER_UPDATE, staleTab } from "@/core/lib/storage/staleTab";
import {
  isCorruptionError,
  sharedDatabaseCorruption,
} from "./corruption";
import { migrateCharacterSetRecords } from "@/core/lib/storage/migrations/characterSets";

// =============================================================================
// Types
// =============================================================================

/**
 * Store configuration for database setup
 */
export interface StoreConfig {
  /** Store name */
  name: string;
  /** Key path for the store */
  keyPath: string;
  /** Whether to auto-increment keys */
  autoIncrement?: boolean;
  /** Indexes to create */
  indexes?: Array<{
    name: string;
    keyPath: string | string[];
    options?: IDBIndexParameters;
  }>;
}

/**
 * Why an open did not produce a connection.
 *
 * - "unavailable": there is no usable IndexedDB at all (SSR, a browser without
 *   it, or a context where touching the global throws). The only case a
 *   localStorage fallback is appropriate for.
 * - "blocked": another connection holds an older version open; a retry after
 *   the other tab closes will succeed.
 * - "outdated": the database is on a newer version than this page's code
 *   asks for, because a tab on a newer release upgraded it. The database is
 *   fine; this tab has to be reloaded.
 * - "failed": the open errored (including a corrupted database).
 */
export type DatabaseOpenFailureReason = "unavailable" | "blocked" | "outdated" | "failed";

/**
 * What a tool's storage throws when the shared database would not open for a
 * reason a retry or the user can act on. The reason is the opener's, so a
 * caller can tell a blocked upgrade from a failure.
 */
export class StorageInitError extends Error {
  constructor(
    readonly reason: DatabaseOpenFailureReason,
    message: string,
  ) {
    super(message);
    this.name = "StorageInitError";
  }
}

/**
 * Database open result
 */
export interface DatabaseOpenResult {
  /** The open connection, or null when the open did not succeed */
  db: IDBDatabase | null;
  /** Whether a connection was obtained */
  success: boolean;
  /** Human-readable failure description */
  error?: string;
  /** Failure category, present whenever success is false */
  reason?: DatabaseOpenFailureReason;
}

// =============================================================================
// Store Configurations
// =============================================================================

/**
 * Character Editor store configurations
 */
const CHARACTER_EDITOR_STORE_CONFIGS: StoreConfig[] = [
  {
    name: CHARACTER_EDITOR_STORES.main,
    keyPath: "metadata.id",
    indexes: [
      { name: "by-name", keyPath: "metadata.name" },
      { name: "by-updated", keyPath: "metadata.updatedAt" },
      { name: "by-size", keyPath: "sizeKey" },
      { name: "by-manufacturer", keyPath: "metadata.manufacturer" },
      { name: "by-system", keyPath: "metadata.system" },
      { name: "by-locale", keyPath: "metadata.locale" },
    ],
  },
  {
    name: CHARACTER_EDITOR_STORES.snapshots,
    keyPath: "id",
    // These names match the character editor's own upgrade handler, which
    // created the same store under "by-character-set"/"by-created" when it won
    // the race to create the database. That is also what the only reader
    // (character-editor/lib/storage/snapshots.ts) looks for, so keeping these
    // names means the reader needs no change and no populated store has to be
    // re-indexed during the upgrade.
    indexes: [
      { name: "by-character-set", keyPath: "characterSetId" },
      { name: "by-created", keyPath: "createdAt" },
    ],
  },
];

/**
 * Binary Editor store configurations
 */
const BINARY_EDITOR_STORE_CONFIGS: StoreConfig[] = [
  {
    name: BINARY_EDITOR_STORES.main,
    keyPath: "id",
    indexes: [
      { name: "name", keyPath: "name" },
      { name: "updatedAt", keyPath: "metadata.updatedAt" },
    ],
  },
  {
    name: BINARY_EDITOR_STORES.snapshots,
    keyPath: "id",
    indexes: [
      { name: "by-documentId", keyPath: "documentId" },
      { name: "by-createdAt", keyPath: "createdAt" },
    ],
  },
  {
    name: BINARY_EDITOR_STORES.autosave,
    keyPath: "id",
  },
];

/**
 * Chiptune Studio store configurations
 */
const CHIPTUNE_STORE_CONFIGS: StoreConfig[] = [
  {
    name: CHIPTUNE_STORES.main,
    keyPath: "metadata.id",
    indexes: [
      { name: "by-name", keyPath: "metadata.name" },
      { name: "by-updated", keyPath: "metadata.updatedAt" },
      // Songs are filtered by which chips they use, so the library can offer an
      // "AY only" or "SID only" view without reading every song.
      { name: "by-chips", keyPath: "chipsKey" },
    ],
  },
  {
    name: CHIPTUNE_STORES.snapshots,
    keyPath: "id",
    indexes: [
      { name: "by-song", keyPath: "songId" },
      { name: "by-created", keyPath: "createdAt" },
    ],
  },
];

/**
 * Virtual filesystem store configurations
 *
 * Only three indexes, because everything else is answered by the in-memory
 * graph index the filesystem builds on open. `by-parent-name` is unique and is
 * what makes a duplicate name a ConstraintError rather than a read-then-write
 * race - the in-memory check is for an instant inline error, this is the
 * backstop that cannot be raced.
 */
const VFS_STORE_CONFIGS: StoreConfig[] = [
  {
    name: VFS_STORES.nodes,
    keyPath: "id",
    indexes: [
      { name: "by-parent", keyPath: "parentId" },
      { name: "by-parent-name", keyPath: ["parentId", "nameKey"], options: { unique: true } },
      { name: "by-builtin", keyPath: "builtinKey" },
    ],
  },
  { name: VFS_STORES.content, keyPath: "id" },
  { name: VFS_STORES.meta, keyPath: "id" },
];

/**
 * All store configurations for the shared database
 */
const ALL_STORE_CONFIGS: StoreConfig[] = [
  ...CHARACTER_EDITOR_STORE_CONFIGS,
  ...BINARY_EDITOR_STORE_CONFIGS,
  ...CHIPTUNE_STORE_CONFIGS,
  ...VFS_STORE_CONFIGS,
];

// =============================================================================
// Database Utilities
// =============================================================================

/**
 * Check if IndexedDB is available
 *
 * Returns false during SSR or in browsers without IndexedDB support.
 */
export function isIndexedDBAvailable(): boolean {
  try {
    if (typeof window === "undefined") return false;
    if (typeof indexedDB === "undefined") return false;
    return indexedDB !== null;
  } catch {
    // Some embedding contexts expose the global as a getter that throws
    // (storage access denied); that is "unavailable", not a crash.
    return false;
  }
}

/**
 * Create a store if it doesn't exist
 */
function createStoreIfNeeded(
  db: IDBDatabase,
  config: StoreConfig
): IDBObjectStore | null {
  if (db.objectStoreNames.contains(config.name)) {
    return null;
  }

  const store = db.createObjectStore(config.name, {
    keyPath: config.keyPath,
    autoIncrement: config.autoIncrement,
  });

  // Create indexes
  if (config.indexes) {
    for (const index of config.indexes) {
      store.createIndex(index.name, index.keyPath, index.options);
    }
  }

  return store;
}

/**
 * Ensure indexes exist on a store
 */
function ensureIndexes(
  store: IDBObjectStore,
  indexes: StoreConfig["indexes"]
): void {
  if (!indexes) return;

  for (const index of indexes) {
    if (!store.indexNames.contains(index.name)) {
      store.createIndex(index.name, index.keyPath, index.options);
    }
  }
}

// =============================================================================
// Database Manager
// =============================================================================

/**
 * Singleton database instance
 */
let dbInstance: IDBDatabase | null = null;
let dbInitPromise: Promise<DatabaseOpenResult> | null = null;

/**
 * Set while an open request that was reported as blocked is still pending.
 * IndexedDB cannot abort an open request, and a second open issued behind it
 * would only queue up, so later callers are handed this promise instead: it
 * settles with the outcome of the original request once the other connection
 * closes (or the request fails).
 */
/**
 * True while an open() is waiting for another connection to let go of the old
 * version. The request stays alive and caches its connection when it lands;
 * until then every caller is told "blocked" rather than left waiting on it.
 */
let openBlocked = false;

const BLOCKED_RESULT: DatabaseOpenResult = {
  db: null,
  success: false,
  reason: "blocked",
  error: "The database is open in another tab and could not be upgraded. Close other RetroStack tabs and reload.",
};

/**
 * Open the shared database
 *
 * Returns a cached instance if already open. Handles all store creation
 * and upgrades for both character editor and binary editor.
 *
 * @returns Promise resolving to the database open result
 *
 * @example
 * ```typescript
 * const { db, success, error } = await openSharedDatabase();
 * if (success && db) {
 *   const transaction = db.transaction(["character-editor-sets"], "readonly");
 *   // ... use database
 * }
 * ```
 */
export async function openSharedDatabase(): Promise<DatabaseOpenResult> {
  // Return cached instance if available
  if (dbInstance) {
    return { db: dbInstance, success: true };
  }

  // Return existing promise if initialization is in progress
  if (dbInitPromise) {
    return dbInitPromise;
  }

  // A blocked open is still waiting for another tab to close. Answer now,
  // and do not queue a second request behind it. Waiting on the first one
  // meant waiting for as long as the other tab stayed open, with the page
  // showing an empty library and no reason for it.
  if (openBlocked) {
    console.warn("[storage] the shared database is still blocked by another tab");
    return { ...BLOCKED_RESULT };
  }

  // Check if IndexedDB is available
  if (!isIndexedDBAvailable()) {
    return {
      db: null,
      success: false,
      reason: "unavailable",
      error: "IndexedDB is not available",
    };
  }

  // open() itself can throw (storage access denied). It is issued before the
  // promise exists: thrown inside the executor it would have rejected the
  // cached promise, and every later caller would inherit that rejection for
  // the rest of the session.
  let request: IDBOpenDBRequest;
  try {
    request = indexedDB.open(SHARED_DB_CONFIG.name, SHARED_DB_CONFIG.version);
  } catch (error) {
    console.error("Failed to open shared database:", error);
    return {
      db: null,
      success: false,
      reason: "failed",
      error: error instanceof Error ? error.message : "Failed to open database",
    };
  }

  // Start initialization
  dbInitPromise = new Promise<DatabaseOpenResult>((resolve) => {
    // Whichever of onerror/onsuccess eventually fires on this request ends
    // the blocked state as well. After onblocked the promise is already
    // settled, so resolving it again is a no-op and only the flag matters.
    const settle = (result: DatabaseOpenResult) => {
      resolve(result);
      openBlocked = false;
    };

    // Fired when this open() needs to upgrade the database but another
    // connection is still holding the old version open. Without this handler
    // none of onerror/onsuccess/onupgradeneeded ever fires, so the promise
    // below would never settle - and because dbInitPromise stays non-null,
    // every later caller would be handed that same permanently pending
    // promise, hanging the whole storage layer with no error and no fallback.
    request.onblocked = () => {
      // Expected whenever a second tab is open across a release, and the user
      // is told what to do about it: a warning, not an error.
      console.warn(
        "[storage] the shared database upgrade is blocked by another open connection (likely this app in another tab)."
      );
      dbInitPromise = null;
      openBlocked = true;
      resolve({ ...BLOCKED_RESULT });
    };

    request.onerror = () => {
      const error = request.error;

      // A newer release in another tab has upgraded the database. Nothing is
      // wrong with it, and the raw "requested version is less than" text told
      // the user nothing they could act on.
      if (error?.name === "VersionError") {
        console.warn("[storage] the shared database is on a newer version than this page; it needs a reload");
        staleTab.mark(STALE_AFTER_UPDATE);
        dbInitPromise = null;
        settle({ db: null, success: false, reason: "outdated", error: STALE_AFTER_UPDATE });
        return;
      }

      console.error("Failed to open shared database:", error);

      // Check for corruption
      if (error && isCorruptionError(error)) {
        sharedDatabaseCorruption.setCorrupted(
          error.message || "Database appears to be corrupted and cannot be opened."
        );
      }

      dbInitPromise = null;
      settle({
        db: null,
        success: false,
        reason: "failed",
        error: error?.message || "Failed to open database",
      });
    };

    request.onsuccess = () => {
      const connection = request.result;

      if (dbInstance) {
        // Another open won the race in the meantime. Exactly one connection
        // stays; this one is closed, not leaked.
        connection.close();
        settle({ db: dbInstance, success: true });
        return;
      }

      dbInstance = connection;

      // Handle database close (e.g., due to version change in another tab)
      dbInstance.onclose = () => {
        dbInstance = null;
        dbInitPromise = null;
      };

      dbInstance.onversionchange = (event) => {
        // Another tab is on a newer release and needs to upgrade, or is
        // deleting the database. Holding on would block it. Either way this
        // page can no longer save, and says so: a null newVersion is a delete.
        console.warn("[storage] closing the shared database so another tab can upgrade or reset it");
        dbInstance?.close();
        dbInstance = null;
        dbInitPromise = null;
        staleTab.mark(event.newVersion === null ? STALE_AFTER_RESET : STALE_AFTER_UPDATE);
      };

      settle({ db: dbInstance, success: true });
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      const transaction = (event.target as IDBOpenDBRequest).transaction!;
      const oldVersion = event.oldVersion;

      // Handle transaction errors
      transaction.onerror = (txEvent) => {
        const txError = (txEvent.target as IDBTransaction).error;
        console.error("Database upgrade transaction error:", txError);
        if (txError && isCorruptionError(txError)) {
          sharedDatabaseCorruption.setCorrupted(
            txError.message || "Database upgrade failed - database may be corrupted."
          );
        }
      };

      transaction.onabort = (txEvent) => {
        const txError = (txEvent.target as IDBTransaction).error;
        console.error("Database upgrade transaction aborted:", txError);
        if (txError && isCorruptionError(txError)) {
          sharedDatabaseCorruption.setCorrupted(
            txError.message || "Database upgrade aborted - database may be corrupted."
          );
        }
      };

      // Create all stores that don't exist
      for (const config of ALL_STORE_CONFIGS) {
        const newStore = createStoreIfNeeded(db, config);

        // If store already existed, ensure indexes are up to date
        if (!newStore && db.objectStoreNames.contains(config.name)) {
          try {
            const existingStore = transaction.objectStore(config.name);
            ensureIndexes(existingStore, config.indexes);
          } catch (e) {
            // Store might not be in this transaction's scope
            console.warn(`Could not update indexes for ${config.name}:`, e);
          }
        }
      }

      // Record-level migrations for pre-existing character sets. Only relevant
      // when the store already held data, so it is skipped for a fresh
      // database, where createStoreIfNeeded just created an empty store.
      if (oldVersion > 0 && db.objectStoreNames.contains(CHARACTER_EDITOR_STORES.main)) {
        try {
          migrateCharacterSetRecords(
            transaction.objectStore(CHARACTER_EDITOR_STORES.main),
            oldVersion
          );
        } catch (e) {
          console.warn("Could not migrate character set records:", e);
        }
      }
    };
  });

  return dbInitPromise;
}

/**
 * Close the shared database connection
 *
 * Call this when the application is shutting down or when you need
 * to force a reconnection.
 */
export function closeSharedDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
  dbInitPromise = null;
  openBlocked = false;
}

/**
 * Empty the given object stores in one readwrite transaction, leaving every
 * other store - and the database itself - intact. Names the database does not
 * have are skipped, so a tool can list every store it owns without knowing
 * which upgrade created it.
 *
 * Rejects when the database cannot be opened or the transaction fails; a
 * database too damaged for that needs resetSharedDatabase instead.
 */
export async function clearStores(names: readonly string[]): Promise<void> {
  const { db, success, error } = await openSharedDatabase();
  if (!success || !db) {
    throw new Error(error ?? "Failed to open database");
  }

  const present = names.filter((name) => db.objectStoreNames.contains(name));
  if (present.length === 0) return;

  const transaction = db.transaction(present, "readwrite");
  for (const name of present) {
    transaction.objectStore(name).clear();
  }
  await promisifyTransaction(transaction, "Clear");
}

/**
 * Reset the shared database
 *
 * Deletes all data and recreates the database. Use with caution.
 * This is typically used when the database is corrupted.
 *
 * @returns Promise that resolves when the database has been reset
 */
export async function resetSharedDatabase(): Promise<void> {
  if (typeof window === "undefined") return;

  // Close any existing connection
  closeSharedDatabase();

  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(SHARED_DB_CONFIG.name);

    request.onerror = () => {
      console.error("Failed to delete database:", request.error);
      reject(request.error);
    };

    request.onsuccess = () => {
      sharedDatabaseCorruption.clear();
      resolve();
    };

    // Another connection (this app in another tab) is holding the database
    // open. The deletion stays queued and completes once that connection
    // closes, but the caller must not wait on it: the recovery dialog used to
    // sit on "Resetting..." forever here.
    request.onblocked = () => {
      console.warn("Database deletion blocked - close all tabs and try again");
      reject(
        new Error(
          "The database is still open in another tab. Close other RetroStack tabs and try again."
        )
      );
    };
  });
}

export interface ResetToolStoresOptions {
  /** The object stores the tool owns. */
  stores: readonly string[];
  /** The tool's localStorage keys that hold documents or recovery copies. */
  localKeys?: readonly string[];
  /** Injected so tests can observe it; production reloads the page. */
  reload?: () => void;
}

/**
 * What every tool's "Reset Database" does.
 *
 * Empties the tool's own stores and removes its keys, then reloads. The three
 * tools each had a version of this, and each differed where it mattered: one
 * reloaded into the same state when another tab held the database, one left
 * its localStorage copies behind, one never deleted a database it could not
 * clear.
 *
 * Deleting the whole shared database is the last resort, for a database that
 * opens but cannot run a transaction; it takes every tool's data, and the
 * recovery dialog says so. A database another tab is holding is not damaged:
 * nothing is deleted, and the rejection tells the user to close that tab. A
 * deletion queued behind it would run whenever the tab closed, whatever the
 * user had chosen by then.
 *
 * Rejects without reloading when the reset did not happen.
 */
export async function resetToolStores({
  stores,
  localKeys = [],
  reload = () => window.location.reload(),
}: ResetToolStoresOptions): Promise<void> {
  if (typeof window === "undefined") return;

  const opened = await openSharedDatabase();
  if (opened.reason === "blocked") {
    throw new Error(opened.error);
  }

  // With no IndexedDB there is nothing to clear, and the keys are all there is.
  if (opened.reason !== "unavailable") {
    try {
      await clearStores(stores);
    } catch (error) {
      console.error(
        `[storage] could not clear ${stores.join(", ")}; deleting the shared database as a last resort:`,
        error
      );
      await resetSharedDatabase();
    }
  }

  for (const key of localKeys) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Storage access can be denied; the reload is still worth doing.
    }
  }

  sharedDatabaseCorruption.clear();
  reload();
}

/**
 * Get the current database instance without opening
 *
 * Returns null if the database hasn't been opened yet.
 */
export function getSharedDatabaseInstance(): IDBDatabase | null {
  return dbInstance;
}

// =============================================================================
// Re-exports for convenience
// =============================================================================

export { SHARED_DB_CONFIG, CHARACTER_EDITOR_STORES, BINARY_EDITOR_STORES, CHIPTUNE_STORES, VFS_STORES };
export { sharedDatabaseCorruption, isCorruptionError };
export type { CorruptionState, CorruptionCallback, ICorruptionManager } from "./corruption";
