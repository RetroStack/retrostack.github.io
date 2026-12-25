/**
 * Snapshot stores
 *
 * One implementation of `ISnapshotStorageBase` over IndexedDB and one in
 * memory, for every tool that keeps named snapshots. A tool says which object
 * store and index hold its snapshots and what its entity is called; the rest
 * is the same for all of them:
 *
 * - a read where there is no database, or no such store, comes back empty,
 *   so an editor opens without its snapshots rather than not at all;
 * - a write that cannot happen says so;
 * - an entity holds a limited number of snapshots, and the one over the limit
 *   is refused with what to do about it;
 * - snapshots are listed newest first.
 *
 * @module lib/storage/snapshotStorage
 */

import { openSharedDatabase } from "./database";
import { promisifyRequest, promisifyTransaction } from "./idb";
import type { ISnapshotStorageBase, SnapshotBase } from "./snapshotInterfaces";
import { DEFAULT_MAX_SNAPSHOTS, getCapacityErrorMessage, sortSnapshotsByDate } from "./snapshotUtils";
import { createLogger } from "@/core/lib/log";

const log = createLogger("storage");

interface SnapshotStorageConfig<T extends SnapshotBase> {
  /** The id of the entity a snapshot belongs to. */
  getEntityId: (snapshot: T) => string;
  /** The entity's noun, for the message at the limit: "character set". */
  entityNoun: string;
  /** How many snapshots one entity may have (default 10). */
  maxSnapshots?: number;
}

export interface IndexedDBSnapshotStorageConfig<T extends SnapshotBase> extends SnapshotStorageConfig<T> {
  /** The object store that holds the snapshots, keyed by `id`. */
  storeName: string;
  /** The store's index on the entity id. */
  indexName: string;
  /** The database, or null where there is none. Defaults to the site's shared database. */
  openDatabase?: () => Promise<IDBDatabase | null>;
  /**
   * Another store for the snapshots, or null to use the database. Asked before
   * every operation; where it answers with a store, the operation goes there.
   * For a tool whose documents go elsewhere in a browser with no database, so
   * that its snapshots go with them.
   */
  fallback?: () => Promise<ISnapshotStorageBase<T> | null>;
}

const UNAVAILABLE = "Snapshots not available. Please refresh the page.";
const STORE_MISSING = "Snapshots store not available. Please refresh the page.";
const NOT_FOUND = "Snapshot not found";

async function sharedDatabase(): Promise<IDBDatabase | null> {
  const { db, success } = await openSharedDatabase();
  return success && db ? db : null;
}

/** A snapshot store in IndexedDB. */
export function createIndexedDBSnapshotStorage<T extends SnapshotBase>(config: IndexedDBSnapshotStorageConfig<T>): ISnapshotStorageBase<T> {
  const { storeName, indexName, getEntityId, entityNoun, maxSnapshots = DEFAULT_MAX_SNAPSHOTS, openDatabase = sharedDatabase, fallback } = config;

  /** The store to read from, or null where there is no database or no such store. */
  async function readable(): Promise<IDBObjectStore | null> {
    const db = await openDatabase();
    if (!db || !db.objectStoreNames.contains(storeName)) return null;
    return db.transaction([storeName], "readonly").objectStore(storeName);
  }

  /**
   * The database, for a write. The transaction is opened by the caller, after
   * any read it has to make first: one left idle across another's request is
   * committed before it is used.
   */
  async function writableDatabase(): Promise<IDBDatabase> {
    const db = await openDatabase();
    if (!db) throw new Error(UNAVAILABLE);
    if (!db.objectStoreNames.contains(storeName)) throw new Error(STORE_MISSING);
    return db;
  }

  async function getForEntity(entityId: string): Promise<T[]> {
    const store = await readable();
    if (!store) return [];
    // A database left behind by an older schema has the store without its
    // index, and `store.index()` throws for it.
    const hasIndex = store.indexNames.contains(indexName);
    if (!hasIndex) log.warnOnce(`index-missing:${storeName}:${indexName}`, `the ${storeName} store has no '${indexName}' index; listing by reading every snapshot`);
    const found = (await promisifyRequest(hasIndex ? store.index(indexName).getAll(entityId) : store.getAll())) as T[];
    return sortSnapshotsByDate(hasIndex ? found : found.filter((snapshot) => getEntityId(snapshot) === entityId));
  }

  async function getById(id: string): Promise<T | null> {
    const store = await readable();
    if (!store) return null;
    return ((await promisifyRequest(store.get(id))) as T | undefined) ?? null;
  }

  async function put(db: IDBDatabase, snapshot: T, what: string): Promise<void> {
    const transaction = db.transaction([storeName], "readwrite");
    transaction.objectStore(storeName).put(snapshot);
    await promisifyTransaction(transaction, what);
  }

  const getCount = async (entityId: string) => (await getForEntity(entityId)).length;

  const inDatabase: ISnapshotStorageBase<T> = {
    async save(snapshot) {
      const db = await writableDatabase();
      if ((await getCount(getEntityId(snapshot))) >= maxSnapshots) throw new Error(getCapacityErrorMessage(maxSnapshots, entityNoun));
      await put(db, snapshot, "Snapshot save");
    },
    getForEntity,
    getById,
    async delete(id) {
      const db = await writableDatabase();
      const transaction = db.transaction([storeName], "readwrite");
      transaction.objectStore(storeName).delete(id);
      await promisifyTransaction(transaction, "Snapshot delete");
    },
    async deleteAllForEntity(entityId) {
      const snapshots = await getForEntity(entityId);
      if (snapshots.length === 0) return;
      const db = await writableDatabase();
      const transaction = db.transaction([storeName], "readwrite");
      const store = transaction.objectStore(storeName);
      for (const snapshot of snapshots) store.delete(snapshot.id);
      await promisifyTransaction(transaction, "Snapshot delete");
    },
    async rename(id, newName) {
      const db = await writableDatabase();
      const snapshot = await getById(id);
      if (!snapshot) throw new Error(NOT_FOUND);
      await put(db, { ...snapshot, name: newName }, "Snapshot rename");
    },
    getCount,
    isAtCapacity: async (entityId) => (await getCount(entityId)) >= maxSnapshots,
    getMaxSnapshots: () => maxSnapshots,
  };
  if (!fallback) return inDatabase;

  /** The store an operation goes to: the other one where it is offered. */
  const chosen = async () => (await fallback()) ?? inDatabase;
  return {
    save: async (snapshot) => (await chosen()).save(snapshot),
    getForEntity: async (entityId) => (await chosen()).getForEntity(entityId),
    getById: async (id) => (await chosen()).getById(id),
    delete: async (id) => (await chosen()).delete(id),
    deleteAllForEntity: async (entityId) => (await chosen()).deleteAllForEntity(entityId),
    rename: async (id, newName) => (await chosen()).rename(id, newName),
    getCount: async (entityId) => (await chosen()).getCount(entityId),
    isAtCapacity: async (entityId) => (await chosen()).isAtCapacity(entityId),
    getMaxSnapshots: () => maxSnapshots,
  };
}

/** A snapshot store that lasts as long as the page: for tests, and for a tool with nowhere to keep them. */
export function createMemorySnapshotStorage<T extends SnapshotBase>(config: SnapshotStorageConfig<T>): ISnapshotStorageBase<T> {
  const { getEntityId, entityNoun, maxSnapshots = DEFAULT_MAX_SNAPSHOTS } = config;
  let snapshots: T[] = [];

  const forEntity = (entityId: string) => sortSnapshotsByDate(snapshots.filter((snapshot) => getEntityId(snapshot) === entityId));

  return {
    async save(snapshot) {
      if (forEntity(getEntityId(snapshot)).length >= maxSnapshots) throw new Error(getCapacityErrorMessage(maxSnapshots, entityNoun));
      snapshots = [...snapshots.filter((entry) => entry.id !== snapshot.id), snapshot];
    },
    getForEntity: async (entityId) => forEntity(entityId),
    getById: async (id) => snapshots.find((snapshot) => snapshot.id === id) ?? null,
    async delete(id) {
      snapshots = snapshots.filter((snapshot) => snapshot.id !== id);
    },
    async deleteAllForEntity(entityId) {
      snapshots = snapshots.filter((snapshot) => getEntityId(snapshot) !== entityId);
    },
    async rename(id, newName) {
      if (!snapshots.some((snapshot) => snapshot.id === id)) throw new Error(NOT_FOUND);
      snapshots = snapshots.map((snapshot) => (snapshot.id === id ? { ...snapshot, name: newName } : snapshot));
    },
    getCount: async (entityId) => forEntity(entityId).length,
    isAtCapacity: async (entityId) => forEntity(entityId).length >= maxSnapshots,
    getMaxSnapshots: () => maxSnapshots,
  };
}
