/**
 * Tests for useCharacterLibrary's handling of storage initialisation.
 *
 * The library must turn a failed open into a visible, retryable error rather
 * than an empty list, and must report which backend ended up holding the data.
 */

import { renderHook, act, waitFor } from "@testing-library/react";
import { useCharacterLibrary } from "../useCharacterLibrary";
import {
  createMockCharacterSetStorage,
  createMockCharacterSetStorageWithDefaults,
  createMockSnapshotStorage,
} from "@/tools/character-editor/lib/__tests__/memoryStorage";
import { createSnapshot } from "@/tools/character-editor/lib/storage/snapshots";
import { createMockCharacters, createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { createDefaultConfig } from "@/core/lib/rom/types";
import type { ICharacterSetStorage } from "@/tools/character-editor/lib/storage/interfaces";
import { StorageInitError } from "@/core/lib/storage/database";

function storageThatFailsOnce(reason: "blocked" | "failed", message: string): ICharacterSetStorage {
  const storage = createMockCharacterSetStorageWithDefaults() as ICharacterSetStorage & {
    backend?: "indexeddb";
  };
  const realInitialize = storage.initialize.bind(storage);
  let failed = false;
  storage.initialize = jest.fn(async () => {
    if (!failed) {
      failed = true;
      throw new StorageInitError(reason, message);
    }
    return realInitialize();
  });
  Object.defineProperty(storage, "backend", { value: "indexeddb", configurable: true });
  return storage;
}

describe("useCharacterLibrary storage initialisation", () => {
  // A library that cannot be loaded is logged; these cases are about what the page shows.
  let consoleError: jest.SpyInstance;
  beforeEach(() => {
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => consoleError.mockRestore());

  it("reports a blocked database as an error the user can see, not as an empty library", async () => {
    const storage = storageThatFailsOnce(
      "blocked",
      "The database is open in another tab and could not be upgraded.",
    );
    const { result } = renderHook(() => useCharacterLibrary({ storage }));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toMatch(/another tab/i);
    expect(result.current.characterSets).toHaveLength(0);
  });

  it("loads the library on refresh once the database opens", async () => {
    const storage = storageThatFailsOnce(
      "blocked",
      "The database is open in another tab and could not be upgraded.",
    );
    const { result } = renderHook(() => useCharacterLibrary({ storage }));
    await waitFor(() => expect(result.current.error).not.toBeNull());

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.characterSets.length).toBeGreaterThan(0);
    expect(result.current.storageBackend).toBe("indexeddb");
  });

  it("hands the cards the bytes they draw their previews from", async () => {
    // The card renders a glyph strip from `binaryData`. A listing that returned
    // metadata-only summaries left every preview blank.
    const storage = createMockCharacterSetStorageWithDefaults();
    const { result } = renderHook(() => useCharacterLibrary({ storage }));

    await waitFor(() => expect(result.current.characterSets.length).toBeGreaterThan(0));

    expect(result.current.characterSets.every((set) => set.binaryData.length > 0)).toBe(true);
  });

  it("reports no backend for a storage that does not declare one", async () => {
    const storage = createMockCharacterSetStorage();
    const { result } = renderHook(() => useCharacterLibrary({ storage }));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.storageBackend).toBeNull();
  });
});

describe("useCharacterLibrary when the bundled sets cannot be stored", () => {
  it("still lists the sets the user has, because seeding is not their data", async () => {
    const storage = createMockCharacterSetStorage();
    await storage.save({
      metadata: {
        id: "",
        name: "Mine",
        description: "",
        source: "",
        manufacturer: "",
        system: "",
        chip: "",
        locale: "",
        createdAt: 0,
        updatedAt: 0,
        isBuiltIn: false,
      },
      config: createDefaultConfig(),
      binaryData: "",
    });
    storage.seedProvidedContent = jest.fn(async () => {
      throw new Error("The browser's storage is full.");
    });
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

    const { result } = renderHook(() => useCharacterLibrary({ storage }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBeNull();
    expect(result.current.characterSets.map((set) => set.metadata.name)).toEqual(["Mine"]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("useCharacterLibrary opening a set the store cannot read", () => {
  function failingStorage() {
    const storage = createMockCharacterSetStorage();
    const realGetById = storage.getById.bind(storage);
    storage.getById = jest.fn(async (id: string) => {
      if (id === "missing") return realGetById(id);
      throw new Error("The file store could not be opened.");
    });
    return storage;
  }

  it("answers null by default, and logs which set", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useCharacterLibrary({ storage: failingStorage() }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await expect(result.current.getById("set-1")).resolves.toBeNull();

    expect(consoleError.mock.calls.flat().join(" ")).toContain("set-1");
    consoleError.mockRestore();
  });

  it("gives the reason to a caller that asks for it", async () => {
    // The edit page said "Character set not found" for a set that was there
    // and could not be read, which sends the user looking for a deleted file.
    const { result } = renderHook(() => useCharacterLibrary({ storage: failingStorage() }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await expect(result.current.getById("set-1", { rethrow: true })).rejects.toThrow(
      "The file store could not be opened.",
    );
    await expect(result.current.getById("missing", { rethrow: true })).resolves.toBeNull();
  });
});

/*
 * A set's snapshots are kept in a store of their own, by the set's id.
 * Deleting the set left them there, where nothing lists them again.
 */
describe("useCharacterLibrary deleting a set", () => {
  const config = createDefaultConfig();
  const snapshot = (characterSetId: string, name: string) => createSnapshot(characterSetId, name, createMockCharacters(2, 8, 8), config);

  async function libraryWith(snapshots = createMockSnapshotStorage()) {
    const storage = createMockCharacterSetStorage();
    const first = await storage.save(createMockSerializedCharacterSet({ metadata: { id: "set-a", name: "Alpha" } }));
    const second = await storage.save(createMockSerializedCharacterSet({ metadata: { id: "set-b", name: "Beta" } }));
    expect(second).not.toBe(first);
    const { result } = renderHook(() => useCharacterLibrary({ storage, snapshotStorage: snapshots }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    return { result, storage, snapshots, first, second };
  }

  it("deletes the set's snapshots with it, and nobody else's", async () => {
    const { result, snapshots, first, second } = await libraryWith();
    await snapshots.save(snapshot(first, "Clean"));
    await snapshots.save(snapshot(first, "Patched"));
    await snapshots.save(snapshot(second, "Other"));

    await act(async () => result.current.deleteSet(first));

    expect(await snapshots.getForEntity(first)).toEqual([]);
    expect((await snapshots.getForEntity(second)).map((entry) => entry.name)).toEqual(["Other"]);
  });

  it("keeps the snapshots of a set that could not be deleted", async () => {
    const { result, storage, snapshots, first } = await libraryWith();
    await snapshots.save(snapshot(first, "Clean"));
    storage.delete = jest.fn(async () => {
      throw new Error("The set is locked.");
    });

    await act(async () => {
      await expect(result.current.deleteSet(first)).rejects.toThrow("The set is locked.");
    });

    expect((await snapshots.getForEntity(first)).map((entry) => entry.name)).toEqual(["Clean"]);
  });

  it("still reports the set deleted when its snapshots could not be, and says so in the log", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const blocked = createMockSnapshotStorage();
    blocked.deleteAllForEntity = jest.fn(async () => Promise.reject(new Error("The snapshot store is blocked.")));
    const { result, storage, first } = await libraryWith(blocked);

    await act(async () => {
      await expect(result.current.deleteSet(first)).resolves.toBeUndefined();
    });

    expect(await storage.getById(first)).toBeNull();
    expect(warn.mock.calls.flat().join(" ")).toContain(first);
    warn.mockRestore();
  });
});

/*
 * Save As read the clock twice for the copy, once for "created" and once for
 * "updated", so a copy nobody had touched could say it was changed after it
 * was made.
 */
describe("useCharacterLibrary saving a copy", () => {
  it("stamps the copy once: created and updated at the same moment, though the clock moves on", async () => {
    const storage = createMockCharacterSetStorage();
    await storage.save(createMockSerializedCharacterSet({ metadata: { id: "set-a", name: "Alpha" } }));
    const { result } = renderHook(() => useCharacterLibrary({ storage }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const original = (await result.current.getById(result.current.characterSets[0].metadata.id))!;
    const saved = jest.spyOn(storage, "save");

    let tick = 1_700_000_000_000;
    const clock = jest.spyOn(Date, "now").mockImplementation(() => (tick += 7));
    try {
      await act(async () => {
        await result.current.saveAs(original, "Alpha, the copy");
      });
    } finally {
      clock.mockRestore();
    }

    const { metadata } = saved.mock.calls[0][0];
    expect(metadata.name).toBe("Alpha, the copy");
    expect(metadata.updatedAt).toBe(metadata.createdAt);
    expect(metadata.createdAt).toBeGreaterThan(1_700_000_000_000);
    // And it is a copy: its own id, pointing back at the set it came from.
    expect(metadata.id).not.toBe(original.metadata.id);
    expect(metadata.copiedFromId).toBe(original.metadata.id);
  });
});

/*
 * Each write caught what the store threw and threw a new Error with the same
 * message, which dropped the stack and the file store's error code. A load
 * that failed set the page's error and wrote nothing to the console.
 */
describe("useCharacterLibrary when the store refuses", () => {
  class CodedError extends Error {
    readonly code = "LOCKED";
  }
  const refusal = new CodedError("The set is locked.");
  const refuse = async () => {
    throw refusal;
  };

  async function libraryWithOneSet() {
    const storage = createMockCharacterSetStorage();
    const id = await storage.save(createMockSerializedCharacterSet({ metadata: { id: "set-a", name: "Alpha" } }));
    // Made once: the hook's effects key on what it is handed.
    const snapshotStorage = createMockSnapshotStorage();
    const { result } = renderHook(() => useCharacterLibrary({ storage, snapshotStorage }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const set = (await result.current.getById(id))!;
    return { result, storage, id, set };
  }

  type Library = Awaited<ReturnType<typeof libraryWithOneSet>>;
  const WRITES: Array<[string, "save" | "delete" | "togglePinned", (library: Library) => Promise<unknown>]> = [
    ["save", "save", ({ result, set }) => result.current.save(set)],
    ["saveAs", "save", ({ result, set }) => result.current.saveAs(set, "Alpha (Copy)")],
    ["rename", "save", ({ result, id }) => result.current.rename(id, "Renamed")],
    ["updateMetadata", "save", ({ result, id }) => result.current.updateMetadata(id, { description: "Patched" })],
    ["deleteSet", "delete", ({ result, id }) => result.current.deleteSet(id)],
    ["togglePinned", "togglePinned", ({ result, id }) => result.current.togglePinned(id)],
  ];

  it.each(WRITES)("%s throws what the store threw, not a copy of its message", async (_name, method, write) => {
    const library = await libraryWithOneSet();
    library.storage[method] = jest.fn(refuse);

    await act(async () => {
      await expect(write(library)).rejects.toBe(refusal);
    });
  });

  it("puts the action's own words on a thrown value that is no Error", async () => {
    const library = await libraryWithOneSet();
    library.storage.togglePinned = jest.fn(() => Promise.reject("quota"));

    await act(async () => {
      await expect(library.result.current.togglePinned(library.id)).rejects.toThrow("Failed to toggle pinned state");
    });
  });

  it("logs a library that could not be loaded, once and with what was thrown, and shows its message as before", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const storage = createMockCharacterSetStorage();
    storage.getAll = jest.fn(refuse);

    const { result } = renderHook(() => useCharacterLibrary({ storage }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe("The set is locked.");
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith("[character-editor] the library could not be loaded:", refusal);
    consoleError.mockRestore();
  });
});
