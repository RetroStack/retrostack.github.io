/**
 * Character ROM Editor - Storage Layer
 *
 * Provides IndexedDB storage for character sets with localStorage fallback.
 * Handles CRUD operations, search, and filtering.
 */

import { SerializedCharacterSet, generateId, CharacterSetNote } from "../types";
import {
  DB_NAME,
  CHARACTER_EDITOR_STORE_NAME,
  CHARACTER_EDITOR_SNAPSHOTS_STORE,
  CHARACTER_EDITOR_STORAGE_KEY_FALLBACK,
  CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
} from "./keys";
import type { ICharacterSetStorage, IKeyValueStorage } from "./interfaces";
import {
  openSharedDatabase,
  closeSharedDatabase,
  clearStores,
  type DatabaseOpenFailureReason,
} from "@/core/lib/storage/database";
import {
  isCorruptionError,
  sharedDatabaseCorruption,
  type DatabaseCorruptionState,
  type DatabaseCorruptionCallback,
} from "@/core/lib/storage/corruption";

/**
 * Corruption state and notifications come from the shared database opener's
 * corruption manager. This module used to keep a private copy that nothing
 * ever set, so corruption detected while opening the shared database reached
 * the binary editor's recovery dialog but never the character editor's.
 */
export type { DatabaseCorruptionState, DatabaseCorruptionCallback };

/**
 * Subscribe to database corruption state changes
 * @param callback Function to call when corruption state changes; called at
 * once if the database is already known to be corrupted
 * @returns Unsubscribe function
 */
export function onDatabaseCorruption(callback: DatabaseCorruptionCallback): () => void {
  return sharedDatabaseCorruption.subscribe(callback);
}

/**
 * Get current database corruption state
 */
export function getDatabaseCorruptionState(): DatabaseCorruptionState {
  return sharedDatabaseCorruption.getState();
}

/**
 * Recover from a corrupted database and reload the page.
 *
 * Empties only the character editor's own stores and localStorage keys. The
 * database is shared with the binary editor, so deleting it outright - which
 * this used to do - destroyed every binary document while the recovery dialog
 * promised that only character sets would be lost. Deleting the whole database
 * remains the last resort for a database too damaged to run a transaction on,
 * and the dialog says so.
 *
 * @param reload Injected so tests can observe the reload without jsdom's
 * navigation; production always reloads the page.
 */
export async function resetDatabase(reload: () => void = () => window.location.reload()): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    // Forget this module's handle; the shared opener keeps the connection the
    // clear runs on, and the reload below re-initialises everything.
    (characterStorage as unknown as { db: IDBDatabase | null }).db = null;

    try {
      await clearStores([CHARACTER_EDITOR_STORE_NAME, CHARACTER_EDITOR_SNAPSHOTS_STORE]);
    } catch (error) {
      console.error(
        "Could not clear the character editor's stores; deleting the shared database as a last resort:",
        error
      );
      closeSharedDatabase();
      await deleteSharedDatabase();
    }

    const kvStorage = createLocalStorageWrapper();
    kvStorage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK);
    kvStorage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE);
    sharedDatabaseCorruption.clear();
  } catch (error) {
    console.error("Failed to reset database:", error);
  }

  // Reload the page to reinitialize everything, whatever happened above.
  reload();
}

/** Delete the whole shared database; resolves when blocked so the reload can proceed. */
function deleteSharedDatabase(): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error("Failed to delete database"));
    request.onblocked = () => resolve();
  });
}

/**
 * Check if IndexedDB is available
 */
function isIndexedDBAvailable(): boolean {
  try {
    if (typeof window === "undefined") return false;
    return !!window.indexedDB;
  } catch {
    return false;
  }
}

/**
 * Create a localStorage wrapper that implements IKeyValueStorage
 * Returns a safe wrapper that handles SSR (no window) gracefully
 */
function createLocalStorageWrapper(): IKeyValueStorage {
  return {
    getItem(key: string): string | null {
      if (typeof window === "undefined") return null;
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key: string, value: string): void {
      if (typeof window === "undefined") return;
      // Deliberately NOT wrapped in try/catch. Swallowing the failure here made
      // every caller believe the write succeeded: save() resolved, the editor
      // marked the document clean and cleared its autosave, and the UI reported
      // "Saved successfully" over data that was never persisted - losing it from
      // both places at once. Reads still fail soft below; a failed write must
      // reach the caller.
      localStorage.setItem(key, value);
    },
    removeItem(key: string): void {
      if (typeof window === "undefined") return;
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore errors
      }
    },
  };
}

/** Why the storage could not be initialised; mirrors the opener's reasons. */
export type StorageInitFailureReason = DatabaseOpenFailureReason;

/**
 * Thrown by CharacterStorage.initialize() (and therefore by every operation)
 * when the shared database could not be opened for a reason a retry or the
 * user can act on. "unavailable" never throws: it selects the localStorage
 * fallback instead.
 */
export class StorageInitError extends Error {
  readonly reason: StorageInitFailureReason;

  constructor(reason: StorageInitFailureReason, message: string) {
    super(message);
    this.name = "StorageInitError";
    this.reason = reason;
  }
}

/** Storage backend type */
export type StorageBackendType = "indexeddb" | "localstorage";

/**
 * Character storage class with IndexedDB and localStorage fallback
 * Implements ICharacterSetStorage for dependency injection
 */
class CharacterStorage implements ICharacterSetStorage {
  private db: IDBDatabase | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private kvStorage: IKeyValueStorage;

  /**
   * Create a new CharacterStorage instance
   * @param kvStorage Optional key-value storage for fallback (defaults to localStorage)
   */
  constructor(kvStorage?: IKeyValueStorage) {
    this.kvStorage = kvStorage ?? createLocalStorageWrapper();
  }

  /**
   * Initialize the storage (opens IndexedDB or sets up fallback)
   *
   * Rejects with a StorageInitError when the database is blocked by another
   * tab or fails to open. The failure is not remembered: the next call opens
   * again, so a Retry after closing the other tab succeeds. Only a genuinely
   * unavailable IndexedDB resolves into the localStorage fallback.
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;
    if (!this.initPromise) {
      this.initPromise = this._initialize().then(
        () => {
          this.initialized = true;
        },
        (error: unknown) => {
          this.initPromise = null;
          throw error;
        }
      );
    }
    return this.initPromise;
  }

  private async _initialize(): Promise<void> {
    // The schema is owned entirely by openSharedDatabase. This class used to
    // run its own indexedDB.open with its own onupgradeneeded against the same
    // database name and version, so whichever opener ran first decided which
    // stores existed - and the other tool's stores were then never created,
    // permanently, because the version already matched.
    const { db, success, error, reason } = await openSharedDatabase();

    if (success && db) {
      this.db = db;
      return;
    }

    if (reason === "unavailable") {
      // No IndexedDB at all (private browsing, a restricted context). The
      // localStorage fallback is the right answer here, and only here.
      console.warn("IndexedDB is unavailable; character sets are kept in localStorage for this session.");
      this.db = null;
      return;
    }

    // A blocked upgrade or a failed open used to land here too and silently
    // select the fallback: the library looked empty and every save went to a
    // place the next session would never read. Surface it instead.
    throw new StorageInitError(
      reason ?? "failed",
      error ?? "The character set database could not be opened."
    );
  }

  /**
   * Which backend holds the data after initialisation
   */
  get backend(): StorageBackendType {
    return this.db === null ? "localstorage" : "indexeddb";
  }

  /**
   * Check if using fallback storage
   */
  private useFallback(): boolean {
    return this.db === null;
  }

  /**
   * Get all character sets from fallback storage
   */
  private fallbackGetAll(): SerializedCharacterSet[] {
    try {
      const data = this.kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK);
      if (!data) return [];
      const sets = JSON.parse(data) as SerializedCharacterSet[];
      // Ensure manufacturer/system/locale/isPinned/notes/origin fields exist for migrated data
      return sets.map((set) => {
        // Convert legacy "imported" origin to "binary"
        // Cast to string for comparison since old data may have deprecated values
        let origin = set.metadata.origin;
        if (origin === undefined) {
          origin = set.metadata.isBuiltIn ? "binary" : "created";
        } else if ((origin as string) === "imported") {
          origin = "binary";
        }
        return {
          ...set,
          metadata: {
            ...set.metadata,
            manufacturer: set.metadata.manufacturer ?? "",
            system: set.metadata.system ?? "",
            locale: set.metadata.locale ?? "",
            isPinned: set.metadata.isPinned ?? false,
            notes: set.metadata.notes ?? [],
            origin,
          },
        };
      });
    } catch {
      return [];
    }
  }

  /**
   * Save all character sets to fallback storage
   */
  private fallbackSaveAll(sets: SerializedCharacterSet[]): void {
    try {
      this.kvStorage.setItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK, JSON.stringify(sets));
    } catch (e) {
      console.error("Failed to save to fallback storage:", e);
      throw new Error("Storage quota exceeded");
    }
  }

  /**
   * Get all character sets
   */
  async getAll(): Promise<SerializedCharacterSet[]> {
    await this.initialize();

    if (this.useFallback()) {
      return this.fallbackGetAll();
    }

    return new Promise((resolve, reject) => {
      let transaction: IDBTransaction;
      try {
        transaction = this.db!.transaction([CHARACTER_EDITOR_STORE_NAME], "readonly");
      } catch (error) {
        // Transaction creation failed - likely database corruption
        if (isCorruptionError(error)) {
          const message = error instanceof Error ? error.message : "Failed to create transaction";
          sharedDatabaseCorruption.setCorrupted(message);
        }
        reject(new Error("Failed to access database"));
        return;
      }

      const store = transaction.objectStore(CHARACTER_EDITOR_STORE_NAME);
      const request = store.getAll();

      // Handle transaction-level errors
      transaction.onerror = (event) => {
        const txError = (event.target as IDBTransaction).error;
        if (txError && isCorruptionError(txError)) {
          sharedDatabaseCorruption.setCorrupted(txError.message || "Database read failed - database may be corrupted.");
        }
      };

      request.onsuccess = () => {
        // Sort by pinned first, then by updated date (newest first)
        const results = request.result as SerializedCharacterSet[];
        results.sort((a, b) => {
          // Pinned items come first
          const aPinned = a.metadata.isPinned ? 1 : 0;
          const bPinned = b.metadata.isPinned ? 1 : 0;
          if (aPinned !== bPinned) return bPinned - aPinned;
          // Then sort by updated date
          return b.metadata.updatedAt - a.metadata.updatedAt;
        });
        resolve(results);
      };

      request.onerror = (event) => {
        const error = (event.target as IDBRequest).error;
        if (error && isCorruptionError(error)) {
          sharedDatabaseCorruption.setCorrupted(error.message || "Failed to read character sets - database may be corrupted.");
        }
        reject(new Error("Failed to get character sets"));
      };
    });
  }

  /**
   * Get a character set by ID
   */
  async getById(id: string): Promise<SerializedCharacterSet | null> {
    await this.initialize();

    if (this.useFallback()) {
      const sets = this.fallbackGetAll();
      return sets.find((s) => s.metadata.id === id) || null;
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([CHARACTER_EDITOR_STORE_NAME], "readonly");
      const store = transaction.objectStore(CHARACTER_EDITOR_STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = () => {
        reject(new Error("Failed to get character set"));
      };
    });
  }

  /**
   * Save a character set (insert or update)
   */
  async save(characterSet: SerializedCharacterSet): Promise<string> {
    await this.initialize();

    // Add size key for indexing
    const setWithSizeKey = {
      ...characterSet,
      sizeKey: `${characterSet.config.width}x${characterSet.config.height}`,
    };

    if (this.useFallback()) {
      const sets = this.fallbackGetAll();
      const existingIndex = sets.findIndex((s) => s.metadata.id === characterSet.metadata.id);

      if (existingIndex >= 0) {
        sets[existingIndex] = characterSet;
      } else {
        sets.push(characterSet);
      }

      this.fallbackSaveAll(sets);
      return characterSet.metadata.id;
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([CHARACTER_EDITOR_STORE_NAME], "readwrite");
      const store = transaction.objectStore(CHARACTER_EDITOR_STORE_NAME);
      store.put(setWithSizeKey);

      // Resolve on commit, not on the request. A request succeeding only means
      // it was accepted; the transaction can still abort afterwards - on quota,
      // on disk error, or when the tab is torn down mid-write. Resolving early
      // told the editor the save had landed, so it marked the document clean
      // and cleared the auto-save before the data was durable.
      transaction.oncomplete = () => {
        resolve(characterSet.metadata.id);
      };

      transaction.onabort = () => {
        reject(transaction.error ?? new Error("Save aborted before it was committed"));
      };

      transaction.onerror = () => {
        reject(transaction.error ?? new Error("Failed to save character set"));
      };
    });
  }

  /**
   * Save as a new character set with a new name
   */
  async saveAs(characterSet: SerializedCharacterSet, newName: string): Promise<string> {
    const newId = generateId();
    const now = Date.now();

    const newSet: SerializedCharacterSet = {
      ...characterSet,
      metadata: {
        ...characterSet.metadata,
        id: newId,
        name: newName,
        createdAt: now,
        updatedAt: now,
        isBuiltIn: false,
        source: "yourself",
      },
    };

    await this.save(newSet);
    return newId;
  }

  /**
   * Toggle the pinned state of a character set
   */
  async togglePinned(id: string): Promise<boolean> {
    await this.initialize();

    const set = await this.getById(id);
    if (!set) {
      throw new Error("Character set not found");
    }

    const newPinnedState = !set.metadata.isPinned;
    const updated: SerializedCharacterSet = {
      ...set,
      metadata: {
        ...set.metadata,
        isPinned: newPinnedState,
      },
    };

    await this.save(updated);
    return newPinnedState;
  }

  /**
   * Add a note to a character set
   */
  async addNote(id: string, text: string): Promise<CharacterSetNote> {
    await this.initialize();

    const set = await this.getById(id);
    if (!set) {
      throw new Error("Character set not found");
    }

    const now = Date.now();
    const note: CharacterSetNote = {
      id: generateId(),
      text,
      createdAt: now,
      updatedAt: now,
    };

    const updated: SerializedCharacterSet = {
      ...set,
      metadata: {
        ...set.metadata,
        notes: [...(set.metadata.notes ?? []), note],
      },
    };

    await this.save(updated);
    return note;
  }

  /**
   * Update a note's text
   */
  async updateNote(id: string, noteId: string, text: string): Promise<CharacterSetNote> {
    await this.initialize();

    const set = await this.getById(id);
    if (!set) {
      throw new Error("Character set not found");
    }

    const notes = set.metadata.notes ?? [];
    const noteIndex = notes.findIndex((n) => n.id === noteId);
    if (noteIndex === -1) {
      throw new Error("Note not found");
    }

    const updatedNote: CharacterSetNote = {
      ...notes[noteIndex],
      text,
      updatedAt: Date.now(),
    };

    const updatedNotes = [...notes];
    updatedNotes[noteIndex] = updatedNote;

    const updated: SerializedCharacterSet = {
      ...set,
      metadata: {
        ...set.metadata,
        notes: updatedNotes,
      },
    };

    await this.save(updated);
    return updatedNote;
  }

  /**
   * Delete a note from a character set
   */
  async deleteNote(id: string, noteId: string): Promise<void> {
    await this.initialize();

    const set = await this.getById(id);
    if (!set) {
      throw new Error("Character set not found");
    }

    const notes = set.metadata.notes ?? [];
    const updatedNotes = notes.filter((n) => n.id !== noteId);

    const updated: SerializedCharacterSet = {
      ...set,
      metadata: {
        ...set.metadata,
        notes: updatedNotes,
      },
    };

    await this.save(updated);
  }

  /**
   * Get all notes for a character set
   */
  async getNotes(id: string): Promise<CharacterSetNote[]> {
    await this.initialize();

    const set = await this.getById(id);
    if (!set) {
      throw new Error("Character set not found");
    }

    return set.metadata.notes ?? [];
  }

  /**
   * Delete a character set by ID
   */
  async delete(id: string): Promise<void> {
    await this.initialize();

    if (this.useFallback()) {
      const sets = this.fallbackGetAll();
      const filtered = sets.filter((s) => s.metadata.id !== id);
      this.fallbackSaveAll(filtered);
      return;
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([CHARACTER_EDITOR_STORE_NAME], "readwrite");
      const store = transaction.objectStore(CHARACTER_EDITOR_STORE_NAME);
      store.delete(id);

      transaction.oncomplete = () => {
        resolve();
      };

      transaction.onabort = () => {
        reject(transaction.error ?? new Error("Delete aborted before it was committed"));
      };

      transaction.onerror = () => {
        reject(transaction.error ?? new Error("Failed to delete character set"));
      };
    });
  }

  /**
   * Search character sets by name, description, source, manufacturer, system, or locale
   */
  async search(query: string): Promise<SerializedCharacterSet[]> {
    const all = await this.getAll();
    const lowerQuery = query.toLowerCase();

    return all.filter(
      (set) =>
        set.metadata.name.toLowerCase().includes(lowerQuery) ||
        set.metadata.description.toLowerCase().includes(lowerQuery) ||
        set.metadata.source.toLowerCase().includes(lowerQuery) ||
        set.metadata.manufacturer.toLowerCase().includes(lowerQuery) ||
        set.metadata.system.toLowerCase().includes(lowerQuery) ||
        set.metadata.locale.toLowerCase().includes(lowerQuery),
    );
  }

  /**
   * Filter character sets by size
   */
  async filterBySize(width: number | null, height: number | null): Promise<SerializedCharacterSet[]> {
    const all = await this.getAll();

    return all.filter((set) => {
      if (width !== null && set.config.width !== width) return false;
      if (height !== null && set.config.height !== height) return false;
      return true;
    });
  }

  /**
   * Filter character sets by manufacturers (OR logic)
   */
  async filterByManufacturers(manufacturers: string[]): Promise<SerializedCharacterSet[]> {
    if (manufacturers.length === 0) {
      return this.getAll();
    }
    const all = await this.getAll();
    const lowerManufacturers = manufacturers.map((m) => m.toLowerCase());
    return all.filter((set) => lowerManufacturers.includes(set.metadata.manufacturer.toLowerCase()));
  }

  /**
   * Filter character sets by systems (OR logic)
   */
  async filterBySystems(systems: string[]): Promise<SerializedCharacterSet[]> {
    if (systems.length === 0) {
      return this.getAll();
    }
    const all = await this.getAll();
    const lowerSystems = systems.map((s) => s.toLowerCase());
    return all.filter((set) => lowerSystems.includes(set.metadata.system.toLowerCase()));
  }

  /**
   * Get unique manufacturers available in the library
   */
  async getAvailableManufacturers(): Promise<string[]> {
    const all = await this.getAll();
    const manufacturers = new Set<string>();
    for (const set of all) {
      if (set.metadata.manufacturer) {
        manufacturers.add(set.metadata.manufacturer);
      }
    }
    return Array.from(manufacturers).sort();
  }

  /**
   * Get unique systems available in the library
   */
  async getAvailableSystems(): Promise<string[]> {
    const all = await this.getAll();
    const systems = new Set<string>();
    for (const set of all) {
      if (set.metadata.system) {
        systems.add(set.metadata.system);
      }
    }
    return Array.from(systems).sort();
  }

  /**
   * Get unique sizes available in the library
   */
  async getAvailableSizes(): Promise<{ width: number; height: number }[]> {
    const all = await this.getAll();
    const sizeMap = new Map<string, { width: number; height: number }>();

    for (const set of all) {
      const key = `${set.config.width}x${set.config.height}`;
      if (!sizeMap.has(key)) {
        sizeMap.set(key, {
          width: set.config.width,
          height: set.config.height,
        });
      }
    }

    return Array.from(sizeMap.values()).sort((a, b) => {
      if (a.width !== b.width) return a.width - b.width;
      return a.height - b.height;
    });
  }

  /**
   * Check if a character set with the given name exists
   */
  async nameExists(name: string, excludeId?: string): Promise<boolean> {
    const all = await this.getAll();
    return all.some((set) => set.metadata.name.toLowerCase() === name.toLowerCase() && set.metadata.id !== excludeId);
  }

  /**
   * Get count of character sets
   */
  async count(): Promise<number> {
    const all = await this.getAll();
    return all.length;
  }

  /**
   * Check if library is empty (no user sets, only built-in)
   */
  async isEmpty(): Promise<boolean> {
    const all = await this.getAll();
    return all.length === 0;
  }

  /**
   * Clear all data (for testing purposes)
   */
  async clear(): Promise<void> {
    await this.initialize();

    if (this.useFallback()) {
      this.kvStorage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK);
      return;
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([CHARACTER_EDITOR_STORE_NAME], "readwrite");
      const store = transaction.objectStore(CHARACTER_EDITOR_STORE_NAME);
      store.clear();

      transaction.oncomplete = () => {
        resolve();
      };

      transaction.onabort = () => {
        reject(transaction.error ?? new Error("Clear aborted before it was committed"));
      };

      transaction.onerror = () => {
        reject(transaction.error ?? new Error("Failed to clear storage"));
      };
    });
  }
}

// Export singleton instance
export const characterStorage = new CharacterStorage();

/**
 * Get the shared IndexedDB database instance
 * Used by other modules (like snapshots) that need to access the same database
 */
export async function getSharedDatabase(): Promise<IDBDatabase | null> {
  await characterStorage.initialize();
  const db = (characterStorage as unknown as { db: IDBDatabase | null }).db;

  // This used to "repair" a missing snapshots store by calling
  // indexedDB.deleteDatabase on DB_NAME. That name is the SHARED database, so
  // a character-editor-only condition destroyed every binary editor document
  // as well, with no warning and no confirmation. Its onblocked handler also
  // resolved as though the delete had succeeded, so a blocked delete left the
  // code reinitializing against the database it believed it had removed.
  //
  // Creating a missing store is the upgrade handler's job, and it now does it
  // for every store on every version bump. Nothing here needs to delete data.
  if (db && !db.objectStoreNames.contains(CHARACTER_EDITOR_SNAPSHOTS_STORE)) {
    console.error(
      `Database is missing the ${CHARACTER_EDITOR_SNAPSHOTS_STORE} store. ` +
        "Snapshot operations will fail until the schema is upgraded."
    );
  }

  return db;
}

// Auto-save utilities - re-exported from autosave.ts
export { saveAutoSave, getAutoSave, clearAutoSave, hasNewerAutoSave } from "./autosave";

// Re-export types from interfaces for convenience
export type { AutoSaveData, IKeyValueStorage, ICharacterSetStorage } from "./interfaces";

// Export the localStorage wrapper factory for use in other modules
export { createLocalStorageWrapper };

// =============================================================================
// Storage Factory with Automatic Fallback
// =============================================================================

import { LocalStorageCharacterSetStorage } from "./localStorageCharacterSetStorage";
import { isIndexedDBAvailable as checkIndexedDBAvailable } from "@/core/lib/storage/database";

/** Result of storage creation */
export interface CharacterStorageResult {
  storage: ICharacterSetStorage;
  backend: StorageBackendType;
}

/**
 * Create character set storage with automatic fallback
 *
 * Tries IndexedDB first, falls back to localStorage if unavailable.
 * The storage interface is the same regardless of backend.
 *
 * @param kvStorage - Optional key-value storage for testing
 * @returns Promise resolving to storage with backend metadata
 *
 * @example
 * ```typescript
 * const { storage, backend } = await createCharacterSetStorage();
 * console.log(`Using ${backend} storage`);
 * const sets = await storage.getAll();
 * ```
 */
export async function createCharacterSetStorage(kvStorage?: IKeyValueStorage): Promise<CharacterStorageResult> {
  // Try IndexedDB first if available. A blocked or failed open propagates as a
  // StorageInitError rather than being swallowed into the fallback.
  if (checkIndexedDBAvailable()) {
    const idbStorage = new CharacterStorage(kvStorage);
    await idbStorage.initialize();
    if (idbStorage.backend === "indexeddb") {
      return { storage: idbStorage, backend: "indexeddb" };
    }
  }

  // IndexedDB is unavailable: fall back to localStorage
  const lsStorage = new LocalStorageCharacterSetStorage(kvStorage);
  await lsStorage.initialize();
  return { storage: lsStorage, backend: "localstorage" };
}

/**
 * Create character set storage (simple version without metadata)
 *
 * @param kvStorage - Optional key-value storage for testing
 * @returns Promise resolving to storage instance
 */
export async function createCharacterStorage(kvStorage?: IKeyValueStorage): Promise<ICharacterSetStorage> {
  const result = await createCharacterSetStorage(kvStorage);
  return result.storage;
}

// Export the localStorage storage class for direct use if needed
export { LocalStorageCharacterSetStorage } from "./localStorageCharacterSetStorage";
