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
import { CHARACTER_EDITOR_STORAGE_KEY_FALLBACK } from "../keys";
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
    const { characterStorage } = await freshStorage();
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
    const { characterStorage } = await freshStorage();
    const blocker = await holdPreviousVersion();
    await characterStorage.initialize().catch(() => undefined);

    blocker.close();
    await characterStorage.initialize();
    await characterStorage.save(createMockSerializedCharacterSet({ metadata: { name: "Recovered" } }));

    expect(localStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK)).toBeNull();
    expect(await readStoredSets()).toHaveLength(1);
  });

  it("falls back to localStorage only when IndexedDB is unavailable", async () => {
    const { characterStorage } = await freshStorage();
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      get() {
        throw new DOMException("Access is denied for this document.", "SecurityError");
      },
    });

    try {
      await characterStorage.initialize();
      expect(characterStorage.backend).toBe("localstorage");
      await characterStorage.save(createMockSerializedCharacterSet({ metadata: { name: "Offline" } }));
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
