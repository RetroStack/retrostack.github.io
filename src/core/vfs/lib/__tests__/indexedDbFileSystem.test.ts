/**
 * The same conformance suite, against real IndexedDB.
 *
 * The connection is a module-level singleton, so each test gets a fresh
 * IDBFactory *and* a fresh module registry - otherwise the second test would
 * reuse the first one's cached connection to a database that no longer exists.
 */

import { IDBDatabase as FakeDatabase, IDBFactory } from "fake-indexeddb";
import type { VfsBackend } from "@/core/vfs/lib/backend";
import { describeFileSystem } from "./fileSystemConformance";

let closeDatabase: (() => void) | null = null;

describeFileSystem("IndexedDB", {
  makeBackend: async (): Promise<VfsBackend> => {
    globalThis.indexedDB = new IDBFactory();
    jest.resetModules();

    const database = await import("@/core/lib/storage/database");
    const { IndexedDbBackend } = await import("@/core/vfs/lib/IndexedDbBackend");
    closeDatabase = database.closeSharedDatabase;

    return new IndexedDbBackend();
  },
  teardown: () => {
    closeDatabase?.();
    closeDatabase = null;
  },
});

describe("the IndexedDB backend when another tab holds the database", () => {
  it("says the store is blocked, which is not the same as broken", async () => {
    globalThis.indexedDB = new IDBFactory();
    jest.resetModules();
    const { SHARED_DB_CONFIG } = await import("@/core/lib/storage/keyGenerator");
    const { IndexedDbBackend } = await import("@/core/vfs/lib/IndexedDbBackend");
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

    // A tab still on the previous release: its connection holds the old version open.
    const otherTab = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(SHARED_DB_CONFIG.name, SHARED_DB_CONFIG.version - 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    try {
      await expect(new IndexedDbBackend().load()).rejects.toMatchObject({
        name: "VfsError",
        code: "BLOCKED",
        message: expect.stringMatching(/another tab/i),
      });
    } finally {
      otherTab.close();
      warn.mockRestore();
    }
  });
});

describe("the IndexedDB backend in a browser that will not store anything", () => {
  it("says so once, with the two usual causes, in a sentence that can be shown as it is", async () => {
    const original = globalThis.indexedDB;
    (globalThis as { indexedDB?: IDBFactory }).indexedDB = undefined;
    jest.resetModules();
    const { IndexedDbBackend } = await import("@/core/vfs/lib/IndexedDbBackend");

    try {
      await expect(new IndexedDbBackend().load()).rejects.toMatchObject({
        name: "VfsError",
        code: "UNAVAILABLE",
        // The hint lives here, with the one cause it explains. The Files page
        // and its agent tools used to append it to every failure.
        message:
          "This browser has no usable storage for files. Private browsing and blocked site data both prevent it.",
      });
    } finally {
      globalThis.indexedDB = original;
    }
  });
});

describe("the IndexedDB backend when a name is already taken", () => {
  it("answers EXISTS and does not call the store damaged", async () => {
    globalThis.indexedDB = new IDBFactory();
    jest.resetModules();
    const database = await import("@/core/lib/storage/database");
    const { sharedDatabaseCorruption } = await import("@/core/lib/storage/corruption");
    const { IndexedDbBackend } = await import("@/core/vfs/lib/IndexedDbBackend");
    const { createRootRecord } = await import("@/core/vfs/lib/records");
    const backend = new IndexedDbBackend();
    const record = { ...createRootRecord(1), id: "a", parentId: "root", kind: "file" as const, name: "a.bin", nameKey: "a.bin" };
    await backend.commit({ puts: [{ record }], deletes: [] });

    await expect(backend.commit({ puts: [{ record: { ...record, id: "b" } }], deletes: [] })).rejects.toMatchObject({
      name: "VfsError",
      code: "EXISTS",
    });

    expect(sharedDatabaseCorruption.getState().isCorrupted).toBe(false);
    database.closeSharedDatabase();
  });
});

describe("the IndexedDB backend when its connection fails", () => {
  async function setUp() {
    globalThis.indexedDB = new IDBFactory();
    jest.resetModules();
    const database = await import("@/core/lib/storage/database");
    const { sharedDatabaseCorruption } = await import("@/core/lib/storage/corruption");
    const { IndexedDbBackend } = await import("@/core/vfs/lib/IndexedDbBackend");
    const { createRootRecord } = await import("@/core/vfs/lib/records");
    const backend = new IndexedDbBackend();
    const record = { ...createRootRecord(1), id: "a", parentId: "root", kind: "file" as const, name: "a.bin", nameKey: "a.bin" };
    await backend.commit({ puts: [{ record }], deletes: [] });
    return { backend, database, record, corruption: sharedDatabaseCorruption };
  }

  it("reopens a connection the browser closed under the page, and reads and saves as before", async () => {
    const { backend, database, record, corruption } = await setUp();

    // What a tab put to sleep leaves behind: the connection is closed, and
    // nothing told the module that still caches it. The opener hands back
    // the connection it caches, so closing that one closes it under the module.
    (await database.openSharedDatabase()).db!.close();

    await expect(backend.load()).resolves.toEqual([record]);

    (await database.openSharedDatabase()).db!.close();
    const renamed = { ...record, name: "b.bin", nameKey: "b.bin" };
    await backend.commit({ puts: [{ record: renamed }], deletes: [] });

    await expect(backend.load()).resolves.toEqual([renamed]);
    expect(corruption.getState().isCorrupted).toBe(false);
    database.closeSharedDatabase();
  });

  it("calls the store damaged once a fresh connection fails the same way", async () => {
    const { backend, database, corruption } = await setUp();
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const transaction = jest.spyOn(FakeDatabase.prototype, "transaction").mockImplementation(() => {
      throw new DOMException("Internal error opening backing store", "UnknownError");
    });

    try {
      await expect(backend.load()).rejects.toMatchObject({ name: "VfsError", code: "IO" });
      // Once on the cached connection, once on the fresh one, and no third try.
      expect(transaction).toHaveBeenCalledTimes(2);
      expect(corruption.getState()).toMatchObject({
        isCorrupted: true,
        errorMessage: "Internal error opening backing store",
        // Which reset can fix it: the tool's own never touches these stores.
        source: "files",
      });
    } finally {
      transaction.mockRestore();
      error.mockRestore();
      database.closeSharedDatabase();
    }
  });

  it("does not try a refused save a second time", async () => {
    const { backend, database, record, corruption } = await setUp();
    const transaction = jest.spyOn(FakeDatabase.prototype, "transaction");

    try {
      await expect(
        backend.commit({ puts: [{ record: { ...record, id: "b" } }], deletes: [] }),
      ).rejects.toMatchObject({ code: "EXISTS" });
      expect(transaction).toHaveBeenCalledTimes(1);
      expect(corruption.getState().isCorrupted).toBe(false);
    } finally {
      transaction.mockRestore();
      database.closeSharedDatabase();
    }
  });
});
