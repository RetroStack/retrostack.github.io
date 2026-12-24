/**
 * Binary ROM Editor - Snapshots Storage
 *
 * Provides IndexedDB storage for named snapshots of binary documents.
 * Snapshots allow users to save multiple versions of their work.
 *
 * @module lib/binary-editor/storage/snapshots
 */

import { BINARY_EDITOR_SNAPSHOTS_STORE, MAX_SNAPSHOTS_PER_DOCUMENT } from "./keys";
import { bytesToBase64, base64ToBytes } from "@/tools/binary-editor/lib/utils/conversion";
import type { SnapshotBase, ISnapshotStorageBase } from "@/core/lib/storage/snapshotInterfaces";
import { createIndexedDBSnapshotStorage } from "@/core/lib/storage/snapshotStorage";
import { openSharedDatabase } from "@/core/lib/storage/database";
import { crc32 } from "@/core/lib/checksum";
import { createLogger } from "@/core/lib/log";

const log = createLogger("binary-editor");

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
 * Create a snapshot from binary data
 */
export function createBinarySnapshot(
  documentId: string,
  name: string,
  data: Uint8Array,
  description?: string,
): BinarySnapshot {
  return {
    id: newId(),
    documentId,
    name,
    createdAt: Date.now(),
    binaryData: bytesToBase64(data),
    fileSize: data.length,
    checksum: crc32(data).toString(16).padStart(8, "0"),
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

/**
 * Get the shared IndexedDB database
 */
async function getDatabase(): Promise<IDBDatabase | null> {
  const { db, success, reason, error } = await openSharedDatabase();
  if (!success || !db) {
    // Said once: every card in the library asks. A browser with no database,
    // a private window in some, is not a failure.
    if (reason === "unavailable") {
      log.warnOnce("no-database", "snapshots are not available: this browser has no database to keep them in");
    } else {
      log.errorOnce("open-failed", `snapshots are not available: the shared database did not open (${reason ?? "failed"}):`, error);
    }
    return null;
  }
  return db;
}

/**
 * Default snapshot storage implementation: the shared store over this tool's
 * object store, under the base interface's names and the binary editor's own.
 */
const store = createIndexedDBSnapshotStorage<BinarySnapshot>({
  storeName: BINARY_EDITOR_SNAPSHOTS_STORE,
  indexName: "by-documentId",
  getEntityId: (snapshot) => snapshot.documentId,
  entityNoun: "document",
  maxSnapshots: MAX_SNAPSHOTS_PER_DOCUMENT,
  openDatabase: getDatabase,
});

/** Save a snapshot */
export const saveSnapshot = store.save;
/** Get all snapshots for a document, newest first */
export const getSnapshotsForDocument = store.getForEntity;
/** Delete all snapshots for a document */
export const deleteAllSnapshotsForDocument = store.deleteAllForEntity;

export const indexedDBSnapshotStorage: IBinarySnapshotStorage = {
  ...store,

  // Legacy method aliases for backward compatibility
  getSnapshotsForDocument,
  getSnapshotById: store.getById,
  saveSnapshot,
  deleteSnapshot: store.delete,
  deleteAllSnapshotsForDocument,
  renameSnapshot: store.rename,
  getSnapshotCount: store.getCount,
  isAtSnapshotCapacity: store.isAtCapacity,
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
import { newId } from "@/core/lib/id";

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
    this.baseStorage = new LocalStorageSnapshotStorage(binaryEditorSnapshotConfig, kvStorage);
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
export async function createBinarySnapshotStorage(kvStorage?: IKeyValueStorage): Promise<SnapshotStorageResult> {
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
