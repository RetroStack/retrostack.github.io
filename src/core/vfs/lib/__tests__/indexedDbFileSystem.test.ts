/**
 * The same conformance suite, against real IndexedDB.
 *
 * The connection is a module-level singleton, so each test gets a fresh
 * IDBFactory *and* a fresh module registry - otherwise the second test would
 * reuse the first one's cached connection to a database that no longer exists.
 */

import { IDBFactory } from "fake-indexeddb";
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
