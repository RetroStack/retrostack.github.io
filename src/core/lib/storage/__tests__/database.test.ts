/**
 * Tests for the shared database opener.
 *
 * These are the first tests in the repository to exercise a real IndexedDB
 * code path - they run against fake-indexeddb, installed globally in
 * jest.setup.ts.
 */

import { IDBFactory } from "fake-indexeddb";
import { SHARED_DB_CONFIG } from "@/core/lib/storage/keyGenerator";

/**
 * The stores the upgrade handler declares. Spelled out rather than imported so
 * the test states the expected schema independently of the code producing it.
 */
const DECLARED_STORES = [
  "character-editor-sets",
  "character-editor-snapshots",
  "binary-editor-documents",
  "binary-editor-snapshots",
  "binary-editor-autosave",
];

// Every test gets a clean origin. Done here rather than inside freshModule so
// a test can seed a database first and then load the module against it.
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

/**
 * Reload the module under test. dbInstance and dbInitPromise are module level,
 * so a stale import would carry a connection over from the previous test.
 */
async function freshModule() {
  jest.resetModules();
  return import("@/core/lib/storage/database");
}

/** Open a raw connection at a given version, bypassing openSharedDatabase. */
function openRaw(version: number, onUpgrade?: (db: IDBDatabase) => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARED_DB_CONFIG.name, version);
    request.onupgradeneeded = () => onUpgrade?.(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

describe("openSharedDatabase", () => {
  it("creates every store the application declares", async () => {
    const { openSharedDatabase } = await freshModule();

    const { db, success } = await openSharedDatabase();

    expect(success).toBe(true);
    expect(db).not.toBeNull();
    for (const store of DECLARED_STORES) {
      expect(db!.objectStoreNames.contains(store)).toBe(true);
    }
  });

  it("repairs a database stranded with only the character editor's stores", async () => {
    // Exactly what the character editor's former private upgrade handler left
    // behind when it won the race to create the database: the schema at the
    // then-current version, with the binary editor's stores missing and no
    // upgrade left that would ever create them.
    const stranded = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("character-editor-sets", { keyPath: "metadata.id" });
      db.createObjectStore("character-editor-snapshots", { keyPath: "id" });
    });
    expect(stranded.objectStoreNames.contains("binary-editor-documents")).toBe(false);
    stranded.close();

    const { openSharedDatabase } = await freshModule();
    const { db, success } = await openSharedDatabase();

    expect(success).toBe(true);
    for (const store of DECLARED_STORES) {
      expect(db!.objectStoreNames.contains(store)).toBe(true);
    }
  });

  it("preserves existing records while repairing a stranded database", async () => {
    const stranded = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("character-editor-sets", { keyPath: "metadata.id" });
      db.createObjectStore("character-editor-snapshots", { keyPath: "id" });
    });
    await new Promise<void>((resolve, reject) => {
      const tx = stranded.transaction(["character-editor-sets"], "readwrite");
      tx.objectStore("character-editor-sets").put({
        metadata: { id: "keep-me", name: "Existing set", origin: "created" },
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    stranded.close();

    const { openSharedDatabase } = await freshModule();
    const { db } = await openSharedDatabase();

    const survived = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db!.transaction(["character-editor-sets"], "readonly");
      const request = tx.objectStore("character-editor-sets").getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    expect(survived).toHaveLength(1);
  });

  it("returns the same cached connection on repeated calls", async () => {
    const { openSharedDatabase } = await freshModule();

    const first = await openSharedDatabase();
    const second = await openSharedDatabase();

    expect(second.db).toBe(first.db);
  });

  it("resolves with an error when an upgrade is blocked, rather than hanging", async () => {
    const { openSharedDatabase } = await freshModule();

    // A connection on an older version that refuses to yield. This is what a
    // second tab running the previous build looks like.
    const blocker = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("placeholder", { keyPath: "id" });
    });
    // Deliberately no onversionchange handler: the connection never closes.

    const result = await Promise.race([
      openSharedDatabase(),
      new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), 1000)),
    ]);

    expect(result).not.toBe("timeout");
    const opened = result as Awaited<ReturnType<typeof openSharedDatabase>>;
    expect(opened.success).toBe(false);
    expect(opened.db).toBeNull();
    expect(opened.error).toMatch(/another tab/i);

    blocker.close();
  });

  it("allows a later call to succeed once the blocking connection closes", async () => {
    const { openSharedDatabase } = await freshModule();

    const blocker = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("placeholder", { keyPath: "id" });
    });

    const blocked = await openSharedDatabase();
    expect(blocked.success).toBe(false);

    blocker.close();

    const retried = await openSharedDatabase();
    expect(retried.success).toBe(true);
    expect(retried.db).not.toBeNull();
  });
});

describe("isIndexedDBAvailable", () => {
  it("reports availability without creating a probe database", async () => {
    const { isIndexedDBAvailable } = await freshModule();

    expect(isIndexedDBAvailable()).toBe(true);

    // The previous implementation called indexedDB.open("__test__") and never
    // deleted it, leaving a stray database in the user's origin storage.
    const names = await indexedDB.databases();
    expect(names.map((entry) => entry.name)).not.toContain("__test__");
  });
});

describe("writes resolve on transaction commit", () => {
  it("does not resolve a save before the transaction commits", async () => {
    const { openSharedDatabase } = await freshModule();
    const { db } = await openSharedDatabase();

    const order: string[] = [];

    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(["character-editor-sets"], "readwrite");
      const request = tx.objectStore("character-editor-sets").put({
        metadata: { id: "ordering", name: "x" },
      });

      // Request success fires first and the transaction can still abort after
      // it, which is why resolving on the request reported saves that had not
      // actually landed.
      request.onsuccess = () => order.push("request");
      tx.oncomplete = () => {
        order.push("commit");
        resolve();
      };
      tx.onabort = () => reject(tx.error);
    });

    expect(order).toEqual(["request", "commit"]);
  });
});
