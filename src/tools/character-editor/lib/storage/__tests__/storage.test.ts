/**
 * Tests for the character editor's storage layer against fake-indexeddb.
 *
 * The load-bearing rule under test: IndexedDB being *unavailable* is the only
 * condition that may route character sets to localStorage. An open that is
 * blocked by another tab or that fails must surface as an error the library
 * can show and retry, never as a silent fallback that writes data somewhere
 * the next session will not read.
 */

import { IDBFactory } from "fake-indexeddb";
import { SHARED_DB_CONFIG, CHARACTER_EDITOR_STORES } from "@/core/lib/storage/keyGenerator";
import { CHARACTER_EDITOR_STORAGE_KEY_FALLBACK, CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION } from "../keys";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  // The opener and the storage layer report blocked and failed opens on the
  // console; keep the expected ones out of the test output.
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/**
 * Reload the modules under test. The storage singleton and the opener's
 * cached connection are module level, so a stale import would carry state
 * over from the previous test. Both modules come from the same registry
 * generation, so the corruption manager is the one the storage layer uses.
 */
async function freshStorage() {
  jest.resetModules();
  const storage = await import("@/tools/character-editor/lib/storage/storage");
  const corruption = await import("@/core/lib/storage/corruption");
  return { ...storage, corruption };
}

/**
 * A fresh IndexedDB-backed store.
 *
 * These tests are about `CharacterStorage` itself - how it handles a blocked
 * upgrade and an unavailable IndexedDB. The exported `characterStorage`
 * singleton is the filesystem adapter now and has none of that behaviour, so
 * they instantiate the class rather than reaching for the singleton.
 */
async function freshCharacterStorage() {
  const { CharacterStorage } = await freshStorage();
  return new CharacterStorage();
}

/** Open a raw connection at a given version, bypassing the shared opener. */
function openRaw(version: number, onUpgrade?: (db: IDBDatabase) => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARED_DB_CONFIG.name, version);
    request.onupgradeneeded = () => onUpgrade?.(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * A connection on the previous version with no onversionchange handler: what
 * a second tab still running the last deployed build looks like.
 */
function holdPreviousVersion(): Promise<IDBDatabase> {
  return openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
    db.createObjectStore("placeholder", { keyPath: "id" });
  });
}

/** Read every character set record straight out of IndexedDB. */
async function readStoredSets(): Promise<unknown[]> {
  const db = await openRaw(SHARED_DB_CONFIG.version);
  try {
    return await new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction([CHARACTER_EDITOR_STORES.main], "readonly");
      const request = tx.objectStore(CHARACTER_EDITOR_STORES.main).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

describe("CharacterStorage initialisation", () => {
  it("rejects when the upgrade is blocked instead of falling back to localStorage", async () => {
    const characterStorage = await freshCharacterStorage();
    const blocker = await holdPreviousVersion();

    try {
      await expect(characterStorage.initialize()).rejects.toMatchObject({
        name: "StorageInitError",
        reason: "blocked",
      });
      expect(characterStorage.backend).toBe("localstorage");
      // Nothing was written to the fallback: a later session would never read
      // it once the real database opens.
      expect(localStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK)).toBeNull();
    } finally {
      blocker.close();
    }
  });

  it("recovers once the blocker closes and then stores sets in IndexedDB", async () => {
    const characterStorage = await freshCharacterStorage();
    const blocker = await holdPreviousVersion();
    await characterStorage.initialize().catch(() => undefined);

    blocker.close();
    // The blocked request finishes on its own once nothing holds the old
    // version. Until it has, an open is still answered "blocked" - at once,
    // rather than by waiting on it. Asked until it has: the upgrade takes as
    // long as the machine lets it, and a fixed pause failed under load.
    for (let waited = 0; waited < 5000; waited += 20) {
      const opened = await characterStorage.initialize().then(
        () => true,
        () => false,
      );
      if (opened) break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await characterStorage.initialize();
    await characterStorage.save(
      createMockSerializedCharacterSet({ metadata: { name: "Recovered" } }),
    );

    expect(localStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK)).toBeNull();
    expect(await readStoredSets()).toHaveLength(1);
  });

  it("falls back to localStorage only when IndexedDB is unavailable", async () => {
    const characterStorage = await freshCharacterStorage();
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      get() {
        throw new DOMException("Access is denied for this document.", "SecurityError");
      },
    });

    try {
      await characterStorage.initialize();
      expect(characterStorage.backend).toBe("localstorage");
      await characterStorage.save(
        createMockSerializedCharacterSet({ metadata: { name: "Offline" } }),
      );
      expect(localStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK)).toContain("Offline");
    } finally {
      Object.defineProperty(globalThis, "indexedDB", {
        configurable: true,
        writable: true,
        value: new IDBFactory(),
      });
    }
  });

  it("does not fall back to localStorage in the storage factory either", async () => {
    const { createCharacterSetStorage } = await freshStorage();
    const blocker = await holdPreviousVersion();

    try {
      await expect(createCharacterSetStorage()).rejects.toMatchObject({ reason: "blocked" });
    } finally {
      blocker.close();
    }
  });
});

describe("corruption notifications", () => {
  it("reports corruption detected by the shared opener to the character editor's subscribers", async () => {
    const { onDatabaseCorruption, getDatabaseCorruptionState, corruption } = await freshStorage();
    const seen = jest.fn();
    const unsubscribe = onDatabaseCorruption(seen);

    try {
      corruption.sharedDatabaseCorruption.setCorrupted("Database appears to be corrupted");

      expect(seen).toHaveBeenCalledWith(expect.objectContaining({ isCorrupted: true }));
      expect(getDatabaseCorruptionState().isCorrupted).toBe(true);
    } finally {
      unsubscribe();
      corruption.sharedDatabaseCorruption.clear();
    }
  });
});

describe("resetDatabase", () => {
  const BINARY_STORE = "binary-editor-documents";

  async function withStore<T>(
    store: string,
    mode: IDBTransactionMode,
    run: (s: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await openRaw(SHARED_DB_CONFIG.version);
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction([store], mode);
        const request = run(tx.objectStore(store));
        tx.oncomplete = () => resolve(request.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }

  it("clears the character editor's snapshots and autosave, and nothing that holds anyone's documents", async () => {
    const { resetDatabase } = await freshStorage();
    // The shared opener creates the stores; nothing else here would, now that
    // the exported storage is the filesystem adapter.
    await (await import("@/core/lib/storage/database")).openSharedDatabase();
    // A set an earlier release saved, which may not have been adopted into the
    // filesystem yet: until it has, this record is the only copy there is.
    await withStore(CHARACTER_EDITOR_STORES.main, "readwrite", (s) =>
      s.put({ id: "cs-1", metadata: { id: "cs-1", name: "Mine", updatedAt: 1 } }),
    );
    await withStore(CHARACTER_EDITOR_STORES.snapshots, "readwrite", (s) =>
      s.put({ id: "snap-1", characterSetId: "cs-1", createdAt: 1 }),
    );
    await withStore(BINARY_STORE, "readwrite", (s) =>
      s.put({ id: "rom-1", name: "Keep me", metadata: { updatedAt: 1 } }),
    );
    localStorage.setItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK, "[]");
    localStorage.setItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION, '{"complete":true,"adopted":{}}');
    localStorage.setItem("retrostack-character-editor-autosave", "{}");
    const reload = jest.fn();

    await resetDatabase(reload);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(await withStore(CHARACTER_EDITOR_STORES.snapshots, "readonly", (s) => s.getAll())).toHaveLength(0);
    expect(localStorage.getItem("retrostack-character-editor-autosave")).toBeNull();

    expect(await readStoredSets()).toHaveLength(1);
    expect(await withStore(BINARY_STORE, "readonly", (s) => s.getAll())).toHaveLength(1);
    expect(localStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK)).toBe("[]");
    expect(localStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION)).not.toBeNull();
  });

  it("deletes the whole database only when its stores cannot be cleared", async () => {
    const { resetDatabase } = await freshStorage();
    await (await import("@/core/lib/storage/database")).openSharedDatabase();
    const transaction = jest.spyOn(IDBDatabase.prototype, "transaction").mockImplementation(() => {
      throw new DOMException("The database is corrupted.", "InvalidStateError");
    });
    const reload = jest.fn();

    try {
      await resetDatabase(reload);
    } finally {
      transaction.mockRestore();
    }

    expect(reload).toHaveBeenCalledTimes(1);
    const names = (await indexedDB.databases()).map((entry) => entry.name);
    expect(names).not.toContain(SHARED_DB_CONFIG.name);
  });
});
