/**
 * The character library in a browser that offers no IndexedDB, with nothing
 * stubbed: the real storage on the real file store.
 *
 * Every open of the file store threw there, so the library showed "This
 * browser has no usable storage for files" and no sets, the bundled ones
 * included. The storage said its backend was "indexeddb" whatever it was on,
 * so the notice above the grid could never show.
 *
 * One test, because the storage and the file store are one each to a page,
 * and so to this file.
 */
import { renderHook, waitFor } from "@testing-library/react";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { CHARACTER_EDITOR_STORAGE_KEY_FALLBACK, CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION } from "@/tools/character-editor/lib/storage/keys";
import { useCharacterLibrary } from "../useCharacterLibrary";

// The hundred-odd bundled sets are stored one by one, which takes seconds.
jest.setTimeout(60_000);

describe("useCharacterLibrary without IndexedDB", () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");

  beforeEach(() => {
    // As a browser without it presents itself: the global is there and holds nothing.
    Object.defineProperty(globalThis, "indexedDB", { value: undefined, configurable: true, writable: true });
    localStorage.clear();
  });
  afterEach(() => {
    if (real) Object.defineProperty(globalThis, "indexedDB", real);
  });

  it("lists the bundled sets and those the earlier release kept in localStorage, held in memory, and says so", async () => {
    // The deployed build kept sets under this key in exactly such a browser.
    const mine = createMockSerializedCharacterSet({ metadata: { id: "old-1", name: "My PET", isBuiltIn: false } });
    localStorage.setItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK, JSON.stringify([mine]));

    const { result } = renderHook(() => useCharacterLibrary());
    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 50_000 });

    expect(result.current.error).toBeNull();
    expect(result.current.storageBackend).toBe("memory");
    const sets = result.current.characterSets;
    expect(sets.filter((set) => set.metadata.isBuiltIn).length).toBeGreaterThan(50);
    expect(sets.filter((set) => !set.metadata.isBuiltIn).map((set) => set.metadata.name)).toEqual(["My PET"]);
    // The copy is gone with the tab: a record that it was made would hide the set on every later visit.
    expect(localStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION)).toBeNull();
    expect(JSON.parse(localStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK)!)).toHaveLength(1);
  });
});
