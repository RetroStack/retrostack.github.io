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
 * The stores the upgrade handler actually declares.
 *
 * Deliberately not ALL_STORE_NAMES: that constant also lists
 * "character-editor-autosave", which no upgrade handler creates and nothing
 * reads or writes - the character editor's autosave uses localStorage. That
 * discrepancy is resolved separately; asserting against it here would make
 * this test fail for a reason unrelated to the opener.
 */
const DECLARED_STORES = [
  "character-editor-sets",
  "character-editor-snapshots",
  "binary-editor-documents",
  "binary-editor-snapshots",
  "binary-editor-autosave",
];

/**
 * Give every test a clean origin. dbInstance and dbInitPromise are module
 * level, so the module has to be reloaded alongside the factory reset.
 */
async function freshModule() {
  globalThis.indexedDB = new IDBFactory();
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
