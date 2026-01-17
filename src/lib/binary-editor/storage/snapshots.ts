/**
 * Binary ROM Editor - Snapshots Storage
 *
 * Provides IndexedDB storage for named snapshots of binary documents.
 * Snapshots allow users to save multiple versions of their work.
 *
 * @module lib/binary-editor/storage/snapshots
 */

import {
  BINARY_EDITOR_SNAPSHOTS_STORE,
  MAX_SNAPSHOTS_PER_DOCUMENT,
} from "./keys";
import { bytesToBase64, base64ToBytes } from "../utils/conversion";
import type { SnapshotBase, ISnapshotStorageBase } from "@/lib/storage/snapshotInterfaces";

/**
 * Snapshot metadata and data for binary documents
 * Extends SnapshotBase for compatibility with shared hooks
 */
export interface BinarySnapshot extends SnapshotBase {
  /** ID of the binary document this snapshot belongs to */
  documentId: string;
  /** Binary data as base64 */
  binaryData: string;
  /** Size of the binary data in bytes */
  fileSize: number;
  /** CRC32 checksum for quick comparison */
  checksum: string;
  /** Optional description */
  description?: string;
}

/**
 * Storage interface for dependency injection
 * Extends base interface with binary-specific naming for backward compatibility
 */
export interface IBinarySnapshotStorage extends ISnapshotStorageBase<BinarySnapshot> {
  // Base interface methods are inherited:
  // - save, getForEntity, getById, delete, deleteAllForEntity, rename
  // - getCount, isAtCapacity, getMaxSnapshots

  // Legacy method aliases for backward compatibility
  /** @deprecated Use getForEntity instead */
  getSnapshotsForDocument(documentId: string): Promise<BinarySnapshot[]>;
  /** @deprecated Use getById instead */
  getSnapshotById(id: string): Promise<BinarySnapshot | null>;
  /** @deprecated Use save instead */
  saveSnapshot(snapshot: BinarySnapshot): Promise<void>;
  /** @deprecated Use delete instead */
  deleteSnapshot(id: string): Promise<void>;
  /** @deprecated Use deleteAllForEntity instead */
  deleteAllSnapshotsForDocument(documentId: string): Promise<void>;
  /** @deprecated Use rename instead */
  renameSnapshot(id: string, newName: string): Promise<void>;
  /** @deprecated Use getCount instead */
  getSnapshotCount(documentId: string): Promise<number>;
  /** @deprecated Use isAtCapacity instead */
  isAtSnapshotCapacity(documentId: string): Promise<boolean>;
}

/**
 * Simple CRC32 calculation for checksums
 */
function crc32(data: Uint8Array): string {
  let crc = 0xffffffff;
  const table: number[] = [];

  // Generate CRC table
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c;
  }

  // Calculate CRC
  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }

  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0");
}

/**
 * Create a snapshot from binary data
 */
export function createBinarySnapshot(
  documentId: string,
  name: string,
  data: Uint8Array,
  description?: string
): BinarySnapshot {
  return {
    id: crypto.randomUUID(),
    documentId,
    name,
    createdAt: Date.now(),
    binaryData: bytesToBase64(data),
    fileSize: data.length,
    checksum: crc32(data),
    description,
  };
}

/**
 * Restore binary data from a snapshot
 * @throws Error if snapshot data is corrupted
 */
export function restoreBinarySnapshot(snapshot: BinarySnapshot): Uint8Array {
  const data = base64ToBytes(snapshot.binaryData);
  if (!data) {
    throw new Error("Failed to restore snapshot: invalid data");
  }
  return data;
}

// Database singleton
let db: IDBDatabase | null = null;
let dbInitPromise: Promise<IDBDatabase | null> | null = null;

/**
 * Get or initialize the IndexedDB database
 */
async function getDatabase(): Promise<IDBDatabase | null> {
  if (db) return db;
  if (dbInitPromise) return dbInitPromise;

  dbInitPromise = new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(null);
      return;
    }

    // Use the same database as the character editor
    const DB_NAME = "retrostack-web";
    const DB_VERSION = 10; // Increment for new store

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error("Failed to open database for snapshots");
      resolve(null);
    };

    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = (event.target as IDBOpenDBRequest).result;

      // Create snapshots store if it doesn't exist
      if (!database.objectStoreNames.contains(BINARY_EDITOR_SNAPSHOTS_STORE)) {
        const store = database.createObjectStore(BINARY_EDITOR_SNAPSHOTS_STORE, {
          keyPath: "id",
        });
        store.createIndex("by-document", "documentId", { unique: false });
        store.createIndex("by-created", "createdAt", { unique: false });
      }
    };
  });

  return dbInitPromise;
}

/**
 * Get all snapshots for a document
 */
export async function getSnapshotsForDocument(
  documentId: string
): Promise<BinarySnapshot[]> {
  const database = await getDatabase();
  if (!database) return [];

  if (!database.objectStoreNames.contains(BINARY_EDITOR_SNAPSHOTS_STORE)) {
    return [];
  }

  return new Promise((resolve, reject) => {
    const transaction = database.transaction([BINARY_EDITOR_SNAPSHOTS_STORE], "readonly");
    const store = transaction.objectStore(BINARY_EDITOR_SNAPSHOTS_STORE);
    const index = store.index("by-document");
    const request = index.getAll(documentId);

    request.onsuccess = () => {
      const snapshots = request.result as BinarySnapshot[];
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
export async function getSnapshotById(id: string): Promise<BinarySnapshot | null> {
  const database = await getDatabase();
  if (!database) return null;

  if (!database.objectStoreNames.contains(BINARY_EDITOR_SNAPSHOTS_STORE)) {
    return null;
  }

  return new Promise((resolve, reject) => {
    const transaction = database.transaction([BINARY_EDITOR_SNAPSHOTS_STORE], "readonly");
    const store = transaction.objectStore(BINARY_EDITOR_SNAPSHOTS_STORE);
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
 * Save a snapshot to IndexedDB
 */
export async function saveSnapshot(snapshot: BinarySnapshot): Promise<void> {
  const database = await getDatabase();
  if (!database) {
    throw new Error("Snapshots not available. Please refresh the page.");
  }

  if (!database.objectStoreNames.contains(BINARY_EDITOR_SNAPSHOTS_STORE)) {
    throw new Error("Snapshots store not available. Please refresh the page.");
  }

  // Check if we've exceeded the limit for this document
  const existingSnapshots = await getSnapshotsForDocument(snapshot.documentId);
  if (existingSnapshots.length >= MAX_SNAPSHOTS_PER_DOCUMENT) {
    throw new Error(
      `Maximum of ${MAX_SNAPSHOTS_PER_DOCUMENT} snapshots per document. Delete an existing snapshot first.`
    );
  }

  return new Promise((resolve, reject) => {
    const transaction = database.transaction([BINARY_EDITOR_SNAPSHOTS_STORE], "readwrite");
    const store = transaction.objectStore(BINARY_EDITOR_SNAPSHOTS_STORE);
    const request = store.put(snapshot);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error("Failed to save snapshot"));
  });
}

/**
 * Delete a snapshot
 */
export async function deleteSnapshot(id: string): Promise<void> {
  const database = await getDatabase();
  if (!database) {
    throw new Error("Snapshots not available. Please refresh the page.");
  }

  if (!database.objectStoreNames.contains(BINARY_EDITOR_SNAPSHOTS_STORE)) {
    throw new Error("Snapshots store not available. Please refresh the page.");
  }

  return new Promise((resolve, reject) => {
    const transaction = database.transaction([BINARY_EDITOR_SNAPSHOTS_STORE], "readwrite");
    const store = transaction.objectStore(BINARY_EDITOR_SNAPSHOTS_STORE);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error("Failed to delete snapshot"));
  });
}

/**
 * Delete all snapshots for a document
 */
export async function deleteAllSnapshotsForDocument(documentId: string): Promise<void> {
  const snapshots = await getSnapshotsForDocument(documentId);

  for (const snapshot of snapshots) {
    await deleteSnapshot(snapshot.id);
  }
}

/**
 * Rename a snapshot
 */
export async function renameSnapshot(id: string, newName: string): Promise<void> {
  const database = await getDatabase();
  if (!database) {
    throw new Error("Snapshots not available. Please refresh the page.");
  }

  if (!database.objectStoreNames.contains(BINARY_EDITOR_SNAPSHOTS_STORE)) {
    throw new Error("Snapshots store not available. Please refresh the page.");
  }

  const snapshot = await getSnapshotById(id);
  if (!snapshot) {
    throw new Error("Snapshot not found");
  }

  const updatedSnapshot: BinarySnapshot = {
    ...snapshot,
    name: newName,
  };

  return new Promise((resolve, reject) => {
    const transaction = database.transaction([BINARY_EDITOR_SNAPSHOTS_STORE], "readwrite");
    const store = transaction.objectStore(BINARY_EDITOR_SNAPSHOTS_STORE);
    const request = store.put(updatedSnapshot);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error("Failed to rename snapshot"));
  });
}

/**
 * Get snapshot count for a document
 */
export async function getSnapshotCount(documentId: string): Promise<number> {
  const snapshots = await getSnapshotsForDocument(documentId);
  return snapshots.length;
}

/**
 * Check if snapshots are at capacity
 */
export async function isAtSnapshotCapacity(documentId: string): Promise<boolean> {
  const count = await getSnapshotCount(documentId);
  return count >= MAX_SNAPSHOTS_PER_DOCUMENT;
}

/**
 * Get max snapshots per document
 */
export function getMaxSnapshots(): number {
  return MAX_SNAPSHOTS_PER_DOCUMENT;
}

/**
 * Default snapshot storage implementation
 * Implements ISnapshotStorageBase with legacy method aliases
 */
export const indexedDBSnapshotStorage: IBinarySnapshotStorage = {
  // Base interface methods (ISnapshotStorageBase)
  save: saveSnapshot,
  getForEntity: getSnapshotsForDocument,
  getById: getSnapshotById,
  delete: deleteSnapshot,
  deleteAllForEntity: deleteAllSnapshotsForDocument,
  rename: renameSnapshot,
  getCount: getSnapshotCount,
  isAtCapacity: isAtSnapshotCapacity,
  getMaxSnapshots,

  // Legacy method aliases for backward compatibility
  getSnapshotsForDocument,
  getSnapshotById,
  saveSnapshot,
  deleteSnapshot,
  deleteAllSnapshotsForDocument,
  renameSnapshot,
  getSnapshotCount,
  isAtSnapshotCapacity,
};

// =============================================================================
// localStorage Fallback for Snapshots
// =============================================================================

import {
  LocalStorageSnapshotStorage,
  type LocalStorageSnapshotConfig,
} from "@/lib/storage/localStorageSnapshotStorage";
import { isIndexedDBAvailable } from "@/lib/storage/database";
import type { IKeyValueStorage } from "@/lib/storage/interfaces";

/**
 * Configuration for binary editor snapshot localStorage storage
 */
const binaryEditorSnapshotConfig: LocalStorageSnapshotConfig<BinarySnapshot> = {
  toolName: "binary-editor",
  getEntityId: (snapshot) => snapshot.documentId,
  maxSnapshots: MAX_SNAPSHOTS_PER_DOCUMENT,
  serialize: (snapshot) => JSON.stringify(snapshot),
  deserialize: (data) => JSON.parse(data) as BinarySnapshot,
};

/**
 * localStorage-backed snapshot storage for binary editor
 * Wraps LocalStorageSnapshotStorage with binary-editor-specific interface
 */
class LocalStorageBinaryEditorSnapshotStorage implements IBinarySnapshotStorage {
  private baseStorage: LocalStorageSnapshotStorage<BinarySnapshot>;

  constructor(kvStorage?: IKeyValueStorage) {
    this.baseStorage = new LocalStorageSnapshotStorage(
      binaryEditorSnapshotConfig,
      kvStorage
    );
  }

  // ISnapshotStorageBase methods
  save = (snapshot: BinarySnapshot) => this.baseStorage.save(snapshot);
  getForEntity = (entityId: string) => this.baseStorage.getForEntity(entityId);
  getById = (id: string) => this.baseStorage.getById(id);
  delete = (id: string) => this.baseStorage.delete(id);
  deleteAllForEntity = (entityId: string) => this.baseStorage.deleteAllForEntity(entityId);
  rename = (id: string, newName: string) => this.baseStorage.rename(id, newName);
  getCount = (entityId: string) => this.baseStorage.getCount(entityId);
  isAtCapacity = (entityId: string) => this.baseStorage.isAtCapacity(entityId);
  getMaxSnapshots = () => this.baseStorage.getMaxSnapshots();

  // Legacy method aliases for backward compatibility
  getSnapshotsForDocument = (documentId: string) => this.baseStorage.getForEntity(documentId);
  getSnapshotById = (id: string) => this.baseStorage.getById(id);
  saveSnapshot = (snapshot: BinarySnapshot) => this.baseStorage.save(snapshot);
  deleteSnapshot = (id: string) => this.baseStorage.delete(id);
  deleteAllSnapshotsForDocument = (documentId: string) => this.baseStorage.deleteAllForEntity(documentId);
  renameSnapshot = (id: string, newName: string) => this.baseStorage.rename(id, newName);
  getSnapshotCount = (documentId: string) => this.baseStorage.getCount(documentId);
  isAtSnapshotCapacity = (documentId: string) => this.baseStorage.isAtCapacity(documentId);
}

/** Storage backend type */
export type SnapshotStorageBackendType = "indexeddb" | "localstorage";

/** Result of storage creation */
export interface SnapshotStorageResult {
  storage: IBinarySnapshotStorage;
  backend: SnapshotStorageBackendType;
}

/**
 * Create snapshot storage with automatic IndexedDB -> localStorage fallback
 *
 * @param kvStorage - Optional key-value storage for testing
 * @returns Promise resolving to storage with backend metadata
 */
export async function createBinarySnapshotStorage(
  kvStorage?: IKeyValueStorage
): Promise<SnapshotStorageResult> {
  // Check if IndexedDB is available and database/store exists
  if (isIndexedDBAvailable()) {
    const database = await getDatabase();
    if (database !== null && database.objectStoreNames.contains(BINARY_EDITOR_SNAPSHOTS_STORE)) {
      console.log("[Binary Editor Snapshots] Using IndexedDB storage");
      return { storage: indexedDBSnapshotStorage, backend: "indexeddb" };
    }
  }

  // Fall back to localStorage
  console.log("[Binary Editor Snapshots] Using localStorage fallback");
  const lsStorage = new LocalStorageBinaryEditorSnapshotStorage(kvStorage);
  return { storage: lsStorage, backend: "localstorage" };
}

// Export the localStorage snapshot storage class for direct use if needed
export { LocalStorageBinaryEditorSnapshotStorage };
