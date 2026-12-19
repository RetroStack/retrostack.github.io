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
} from "@/tools/character-editor/lib/storage/memoryStorage";
import { createDefaultConfig } from "@/core/lib/rom/types";
import {
  StorageInitError,
  type ICharacterSetStorage,
} from "@/tools/character-editor/lib/storage/storage";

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
