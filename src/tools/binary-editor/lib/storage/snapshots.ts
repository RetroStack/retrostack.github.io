/**
 * Binary ROM Editor - Snapshots Storage
 *
 * Provides IndexedDB storage for named snapshots of binary documents.
 * Snapshots allow users to save multiple versions of their work. In a
 * browser with no database they are kept in localStorage, as the documents
 * are.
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
import { LocalStorageSnapshotStorage } from "@/core/lib/storage/localStorageSnapshotStorage";
import { newId } from "@/core/lib/id";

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
    // Said once: every card in the library asks. A browser with no database
    // is not a failure, and its snapshots go to `withoutDatabase` below.
    if (reason !== "unavailable") {
      log.errorOnce("open-failed", `snapshots are not available: the shared database did not open (${reason ?? "failed"}):`, error);
    }
    return null;
  }
  return db;
}

/**
 * Where snapshots are kept in a browser with no database at all (a private
 * window, in some): localStorage, where the documents go in the same case
 * (`getFallbackStorage`). They used to go nowhere: a save was refused with
 * "Please refresh the page", which a refresh cannot fix.
 *
 * Only `unavailable` selects it. A blocked upgrade or a failed open keeps
 * failing: writing to localStorage then would hide snapshots from the next
 * visit, which reads the database.
 */
let localSnapshots: ISnapshotStorageBase<BinarySnapshot> | null = null;
let localResolved = false;

const createLocalSnapshots = () =>
  new LocalStorageSnapshotStorage<BinarySnapshot>({
    toolName: "binary-editor",
    getEntityId: (snapshot) => snapshot.documentId,
    maxSnapshots: MAX_SNAPSHOTS_PER_DOCUMENT,
    entityNoun: "document",
    serialize: (snapshot) => JSON.stringify(snapshot),
    deserialize: (data) => JSON.parse(data) as BinarySnapshot,
  });

/** Every localStorage key the snapshots have been written under: what a reset of the tool has to remove with the documents. */
export const localSnapshotKeys = (): string[] => createLocalSnapshots().storageKeys();

async function withoutDatabase(): Promise<ISnapshotStorageBase<BinarySnapshot> | null> {
  if (localResolved) return localSnapshots;

  const { success, reason } = await openSharedDatabase();
  if (!success && reason === "unavailable") {
    localSnapshots = createLocalSnapshots();
    log.warnOnce("no-database", "this browser has no database; snapshots are kept in localStorage");
  }
  localResolved = true;
  return localSnapshots;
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
  fallback: withoutDatabase,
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
