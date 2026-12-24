/**
 * Raw IndexedDB for the storage suites: what is in the database, read and
 * written without the code under test.
 *
 * Four suites each carried their own copies. A suite uses these to stand in
 * for another tab, an older build or a blocked browser, and to check what the
 * storage layer really wrote.
 */
import { IDBFactory } from "fake-indexeddb";
import { SHARED_DB_CONFIG } from "@/core/lib/storage/keyGenerator";

/**
 * Open a raw connection, bypassing the shared opener.
 *
 * Without a version the database is opened as it is, so nothing is upgraded.
 */
export function openRaw(version?: number, onUpgrade?: (db: IDBDatabase) => void, name: string = SHARED_DB_CONFIG.name): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = version === undefined ? indexedDB.open(name) : indexedDB.open(name, version);
    request.onupgradeneeded = () => onUpgrade?.(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * A connection on the previous version with no onversionchange handler: what
 * a second tab still running the last deployed build looks like.
 */
export function holdPreviousVersion(): Promise<IDBDatabase> {
  return openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
    db.createObjectStore("placeholder", { keyPath: "id" });
  });
}

/**
 * Read every record straight out of a store, bypassing deserialization.
 *
 * Without a version the database is opened as it is: a suite that has just
 * run a migration reads what the migration left, and upgrades nothing itself.
 */
export async function readAllRaw<T = unknown>(store: string, version?: number): Promise<T[]> {
  const db = await openRaw(version);
  try {
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction([store], "readonly");
      const request = tx.objectStore(store).getAll();
      request.onsuccess = () => resolve(request.result as T[]);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

/**
 * Build a database at `version` holding `records` in `store`, using only raw
 * IndexedDB. This stands in for a user whose browser last ran an older build.
 */
export function seedDatabaseAtVersion(version: number, store: string, records: object[], keyPath = "metadata.id"): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARED_DB_CONFIG.name, version);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(store)) {
        db.createObjectStore(store, { keyPath });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction([store], "readwrite");
      const target = tx.objectStore(store);
      for (const record of records) {
        target.put(record);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Run `fn` in a browser that refuses storage: reading the `indexedDB` global
 * throws, as it does in a document that is denied access. A fresh database is
 * put back afterwards, whatever `fn` did.
 */
export async function withInaccessibleIndexedDb<T>(fn: () => T | Promise<T>): Promise<T> {
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    get() {
      throw new DOMException("Access is denied for this document.", "SecurityError");
    },
  });
  try {
    return await fn();
  } finally {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      writable: true,
      value: new IDBFactory(),
    });
  }
}
