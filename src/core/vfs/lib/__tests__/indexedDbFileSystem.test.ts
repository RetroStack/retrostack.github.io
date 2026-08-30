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
