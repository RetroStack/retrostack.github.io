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
