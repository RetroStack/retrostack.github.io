/**
 * Character ROM Editor - Snapshots Storage
 *
 * Provides IndexedDB storage for named snapshots of character sets.
 * Snapshots allow users to save multiple versions of their work.
 */

import { Character, CharacterSetConfig, generateId } from "../types";
import { serializeCharacterRom, binaryToBase64, base64ToBinary, parseCharacterRom } from "../import/binary";
import { getSharedDatabase } from "./storage";
import { CHARACTER_EDITOR_SNAPSHOTS_STORE } from "./keys";
import type { Snapshot, ISnapshotStorage } from "./interfaces";
import { DEFAULT_MAX_SNAPSHOTS } from "@/core/lib/storage/snapshotUtils";

// Re-export Snapshot type for backward compatibility
export type { Snapshot };

const SNAPSHOTS_STORE = CHARACTER_EDITOR_SNAPSHOTS_STORE;

/**
 * Maximum number of snapshots per character set.
 * Uses the shared default from snapshotUtils.
 */
const MAX_SNAPSHOTS_PER_SET = DEFAULT_MAX_SNAPSHOTS;

/**
 * Get the IndexedDB database (uses shared database from storage.ts)
 * Returns null if database or snapshots store is not available
 */
async function getDatabase(): Promise<IDBDatabase | null> {
  const db = await getSharedDatabase();
  if (!db) {
    return null;
  }
  // Verify the snapshots store exists
  if (!db.objectStoreNames.contains(SNAPSHOTS_STORE)) {
    console.warn("Snapshots store not found in database. Please refresh the page to trigger database migration.");
    return null;
  }
  return db;
}

/**
 * Create a snapshot from characters
 */
export function createSnapshot(
  characterSetId: string,
  name: string,
  characters: Character[],
  config: CharacterSetConfig,
): Snapshot {
  const binaryData = binaryToBase64(serializeCharacterRom(characters, config));

  return {
    id: generateId(),
    characterSetId,
    name,
    createdAt: Date.now(),
    binaryData,
    config,
    characterCount: characters.length,
  };
}

/**
 * Restore characters from a snapshot
 */
export function restoreSnapshot(snapshot: Snapshot): Character[] {
  const binary = base64ToBinary(snapshot.binaryData);
  return parseCharacterRom(binary, snapshot.config);
}

/**
 * Save a snapshot to IndexedDB
 */
export async function saveSnapshot(snapshot: Snapshot): Promise<void> {
  const db = await getDatabase();
  if (!db) {
    throw new Error("Snapshots not available. Please refresh the page.");
  }

  // Check if we've exceeded the limit for this character set
  const existingSnapshots = await getSnapshotsForCharacterSet(snapshot.characterSetId);
  if (existingSnapshots.length >= MAX_SNAPSHOTS_PER_SET) {
    throw new Error(
      `Maximum of ${MAX_SNAPSHOTS_PER_SET} snapshots per character set. Delete an existing snapshot first.`,
    );
  }

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SNAPSHOTS_STORE], "readwrite");
    const store = transaction.objectStore(SNAPSHOTS_STORE);
    store.put(snapshot);

    // Commit, not request success: a request that succeeds can still be rolled
    // back when the transaction aborts.
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Snapshot save aborted before it was committed"));
    transaction.onerror = () => reject(transaction.error ?? new Error("Failed to save snapshot"));
  });
}

/**
 * Get all snapshots for a character set
 * Returns empty array if snapshots store is not available
 */
export async function getSnapshotsForCharacterSet(characterSetId: string): Promise<Snapshot[]> {
  const db = await getDatabase();
  if (!db) {
    return []; // Gracefully return empty if store not available
  }

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SNAPSHOTS_STORE], "readonly");
    const store = transaction.objectStore(SNAPSHOTS_STORE);

    // Check if the index exists - if not, fall back to manual filtering
    let request: IDBRequest<Snapshot[]>;
    if (store.indexNames.contains("by-character-set")) {
      const index = store.index("by-character-set");
      request = index.getAll(characterSetId);
    } else {
      // Fallback: get all and filter manually
      console.warn("Snapshots index 'by-character-set' not found, using fallback query");
      request = store.getAll() as IDBRequest<Snapshot[]>;
    }

    request.onsuccess = () => {
      let snapshots = request.result as Snapshot[];
      // Filter by characterSetId if we used the fallback
      if (!store.indexNames.contains("by-character-set")) {
        snapshots = snapshots.filter((s) => s.characterSetId === characterSetId);
      }
      // Sort by created date, newest first
      snapshots.sort((a, b) => b.createdAt - a.createdAt);
      resolve(snapshots);
    };

    request.onerror = () => {
      reject(new Error("Failed to get snapshots"));
    };
  });
}

/**
 * Get a snapshot by ID
 */
export async function getSnapshotById(id: string): Promise<Snapshot | null> {
  const db = await getDatabase();
  if (!db) {
    return null;
  }

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SNAPSHOTS_STORE], "readonly");
    const store = transaction.objectStore(SNAPSHOTS_STORE);
    const request = store.get(id);

    request.onsuccess = () => {
      resolve(request.result || null);
    };

    request.onerror = () => {
      reject(new Error("Failed to get snapshot"));
    };
  });
}

/**
 * Delete a snapshot
 */
export async function deleteSnapshot(id: string): Promise<void> {
  const db = await getDatabase();
  if (!db) {
    throw new Error("Snapshots not available. Please refresh the page.");
  }

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SNAPSHOTS_STORE], "readwrite");
    const store = transaction.objectStore(SNAPSHOTS_STORE);
    store.delete(id);

    // Commit, not request success: a request that succeeds can still be rolled
    // back when the transaction aborts.
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Snapshot delete aborted before it was committed"));
    transaction.onerror = () => reject(transaction.error ?? new Error("Failed to delete snapshot"));
  });
}

/**
 * Delete all snapshots for a character set
 */
export async function deleteAllSnapshotsForCharacterSet(characterSetId: string): Promise<void> {
  const snapshots = await getSnapshotsForCharacterSet(characterSetId);

  for (const snapshot of snapshots) {
    await deleteSnapshot(snapshot.id);
  }
}

/**
 * Rename a snapshot
 */
export async function renameSnapshot(id: string, newName: string): Promise<void> {
  const db = await getDatabase();
  if (!db) {
    throw new Error("Snapshots not available. Please refresh the page.");
  }

  const snapshot = await getSnapshotById(id);
  if (!snapshot) {
    throw new Error("Snapshot not found");
  }

  const updatedSnapshot: Snapshot = {
    ...snapshot,
    name: newName,
  };

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SNAPSHOTS_STORE], "readwrite");
    const store = transaction.objectStore(SNAPSHOTS_STORE);
    store.put(updatedSnapshot);

    // Commit, not request success: a request that succeeds can still be rolled
    // back when the transaction aborts.
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Snapshot rename aborted before it was committed"));
    transaction.onerror = () => reject(transaction.error ?? new Error("Failed to rename snapshot"));
  });
}

/**
 * Get snapshot count for a character set
 */
export async function getSnapshotCount(characterSetId: string): Promise<number> {
  const snapshots = await getSnapshotsForCharacterSet(characterSetId);
  return snapshots.length;
}

/**
 * Check if snapshots are at capacity
 */
export async function isAtSnapshotCapacity(characterSetId: string): Promise<boolean> {
  const count = await getSnapshotCount(characterSetId);
  return count >= MAX_SNAPSHOTS_PER_SET;
}

/**
 * Get max snapshots per character set
 */
export function getMaxSnapshots(): number {
  return MAX_SNAPSHOTS_PER_SET;
}

/**
 * Default snapshot storage implementation
 * Implements ISnapshotStorage with both base interface and character-editor-specific methods
 */
export const indexedDBSnapshotStorage: ISnapshotStorage = {
  // Base interface methods (ISnapshotStorageBase)
  save: saveSnapshot,
  getForEntity: getSnapshotsForCharacterSet,
  getById: getSnapshotById,
  delete: deleteSnapshot,
  deleteAllForEntity: deleteAllSnapshotsForCharacterSet,
  rename: renameSnapshot,
  getCount: getSnapshotCount,
  isAtCapacity: isAtSnapshotCapacity,
  getMaxSnapshots,

  // Character-editor-specific method aliases
  getForCharacterSet: getSnapshotsForCharacterSet,
  deleteAllForCharacterSet: deleteAllSnapshotsForCharacterSet,
};

// =============================================================================
// localStorage Fallback for Snapshots
// =============================================================================

import {
  LocalStorageSnapshotStorage,
  type LocalStorageSnapshotConfig,
} from "@/core/lib/storage/localStorageSnapshotStorage";
import { isIndexedDBAvailable } from "@/core/lib/storage/database";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";

/**
 * Configuration for character editor snapshot localStorage storage
 */
const characterEditorSnapshotConfig: LocalStorageSnapshotConfig<Snapshot> = {
  toolName: "character-editor",
  getEntityId: (snapshot) => snapshot.characterSetId,
  maxSnapshots: MAX_SNAPSHOTS_PER_SET,
  serialize: (snapshot) => JSON.stringify(snapshot),
  deserialize: (data) => JSON.parse(data) as Snapshot,
};

/**
 * localStorage-backed snapshot storage for character editor
 * Wraps LocalStorageSnapshotStorage with character-editor-specific interface
 */
class LocalStorageCharacterEditorSnapshotStorage implements ISnapshotStorage {
  private baseStorage: LocalStorageSnapshotStorage<Snapshot>;

  constructor(kvStorage?: IKeyValueStorage) {
    this.baseStorage = new LocalStorageSnapshotStorage(characterEditorSnapshotConfig, kvStorage);
  }

  // ISnapshotStorageBase methods
  save = (snapshot: Snapshot) => this.baseStorage.save(snapshot);
  getForEntity = (entityId: string) => this.baseStorage.getForEntity(entityId);
  getById = (id: string) => this.baseStorage.getById(id);
  delete = (id: string) => this.baseStorage.delete(id);
  deleteAllForEntity = (entityId: string) => this.baseStorage.deleteAllForEntity(entityId);
  rename = (id: string, newName: string) => this.baseStorage.rename(id, newName);
  getCount = (entityId: string) => this.baseStorage.getCount(entityId);
  isAtCapacity = (entityId: string) => this.baseStorage.isAtCapacity(entityId);
  getMaxSnapshots = () => this.baseStorage.getMaxSnapshots();

  // Character-editor-specific aliases
  getForCharacterSet = (characterSetId: string) => this.baseStorage.getForEntity(characterSetId);
  deleteAllForCharacterSet = (characterSetId: string) => this.baseStorage.deleteAllForEntity(characterSetId);
}

/** Storage backend type */
export type SnapshotStorageBackendType = "indexeddb" | "localstorage";

/** Result of storage creation */
export interface SnapshotStorageResult {
  storage: ISnapshotStorage;
  backend: SnapshotStorageBackendType;
}

/**
 * Create snapshot storage with automatic IndexedDB -> localStorage fallback
 *
 * @param kvStorage - Optional key-value storage for testing
 * @returns Promise resolving to storage with backend metadata
 */
export async function createSnapshotStorage(kvStorage?: IKeyValueStorage): Promise<SnapshotStorageResult> {
  // Check if IndexedDB is available and database/store exists
  if (isIndexedDBAvailable()) {
    const db = await getDatabase();
    if (db !== null) {
      console.log("[Character Editor Snapshots] Using IndexedDB storage");
      return { storage: indexedDBSnapshotStorage, backend: "indexeddb" };
    }
  }

  // Fall back to localStorage
  console.log("[Character Editor Snapshots] Using localStorage fallback");
  const lsStorage = new LocalStorageCharacterEditorSnapshotStorage(kvStorage);
  return { storage: lsStorage, backend: "localstorage" };
}

// Export the localStorage snapshot storage class for direct use if needed
export { LocalStorageCharacterEditorSnapshotStorage };
