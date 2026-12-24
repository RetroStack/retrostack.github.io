/**
 * Tests for useBinaryLibrary's character-ROM integration.
 *
 * The character storage module is imported lazily, so for a moment after
 * mount there is no adapter. These tests pin what callers may rely on during
 * that moment: `loadCharacterRom` keeps one identity for the life of the hook,
 * and a call made before the adapter lands waits for it instead of answering
 * "not found".
 *
 * Under this Jest config the dynamic import compiles to a promise resolved on
 * a microtask, and RTL's synchronous `act` does not drain microtasks - so
 * right after `renderHook` the adapter has not landed, which is exactly the
 * state to test from. The storage module is mocked; the binary library's own
 * storage is injected as a stub.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { useBinaryLibrary } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import type { IBinaryLibraryStorage } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { createEmptyFilterState } from "@/tools/binary-editor/lib/library/filters";
import type { BinaryDocument, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import type { SerializedCharacterSet } from "@/core/lib/rom/types";
import {
  createBinarySnapshot,
  deleteAllSnapshotsForDocument,
  getSnapshotsForDocument,
  saveSnapshot,
} from "@/tools/binary-editor/lib/storage/snapshots";

/**
 * A two-character 8x8 ROM - the smallest set the adapter converts. Built by
 * hand from the core type rather than with the character editor's test
 * helpers: this tool must not import from that one, tests included.
 */
const mockFixture: SerializedCharacterSet = {
  metadata: {
    id: "cs-1",
    name: "Fixture ROM",
    description: "",
    source: "test",
    manufacturer: "",
    system: "",
    chip: "",
    locale: "",
    createdAt: 0,
    updatedAt: 0,
    isBuiltIn: false,
  },
  config: { width: 8, height: 8, padding: "right", bitDirection: "msb" },
  binaryData: Buffer.alloc(16, 0xaa).toString("base64"),
};

/** Flipped by one test to make the lazy import reject. */
let mockImportFails = false;

jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => {
  if (mockImportFails) throw new Error("chunk failed to load");
  return {
    characterStorage: {
      getAll: async () => [mockFixture],
      getById: async (id: string) => (id === mockFixture.metadata.id ? mockFixture : null),
      save: async () => mockFixture.metadata.id,
    },
  };
});

/**
 * Hoisted, not inline: `options.characterStorage` is an effect dependency, so
 * a fresh object literal on every render re-runs the adapter init forever.
 */
const injectedCharacterStorage = {
  getAll: async () => [mockFixture],
  getById: async (id: string) => (id === "cs-1" ? mockFixture : null),
  save: async () => "cs-1",
};

const storageStub: IBinaryLibraryStorage = {
  getAllSerializedDocuments: async () => [],
  loadDocument: async () => null,
  saveDocument: async () => {},
  deleteDocument: async () => {},
  toggleDocumentPinned: async () => {},
  updateDocumentMetadata: async () => {},
  documentNameExists: async () => false,
  renameDocument: async () => {},
};

describe("useBinaryLibrary opening a document the store cannot read", () => {
  const failing: IBinaryLibraryStorage = {
    ...storageStub,
    loadDocument: async (id) => {
      if (id === "missing") return null;
      throw new Error("This document's data is damaged and cannot be opened.");
    },
  };

  it("answers null by default, which is what the actions and agent tools expect", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useBinaryLibrary({ storage: failing, characterStorage: null }));

    await expect(result.current.getById("rom-1")).resolves.toBeNull();

    // And says which document, which the log line never did.
    expect(consoleError.mock.calls.flat().join(" ")).toContain("rom-1");
    await act(async () => {});
    consoleError.mockRestore();
  });

  it("gives the reason to a caller that asks for it, so a page can say more than 'not found'", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useBinaryLibrary({ storage: failing, characterStorage: null }));

    await expect(result.current.getById("rom-1", { rethrow: true })).rejects.toThrow(
      "This document's data is damaged and cannot be opened.",
    );
    // The caller reports it. Logged here as well, the same failure showed twice.
    expect(consoleError.mock.calls.flat().join(" ")).not.toContain("rom-1");
    await act(async () => {});
    consoleError.mockRestore();
  });

  it("still answers null for a document that is simply not there, either way", async () => {
    const { result } = renderHook(() => useBinaryLibrary({ storage: failing, characterStorage: null }));

    await expect(result.current.getById("missing")).resolves.toBeNull();
    await expect(result.current.getById("missing", { rethrow: true })).resolves.toBeNull();
    await act(async () => {});
  });

  it("does the same for a character ROM opened as a binary document", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const characterStorage = {
      ...injectedCharacterStorage,
      getById: async () => {
        throw new Error("the file store is closed");
      },
    };
    const { result } = renderHook(() => useBinaryLibrary({ storage: storageStub, characterStorage }));

    await expect(result.current.loadCharacterRom("cs-1")).resolves.toBeNull();
    await expect(result.current.loadCharacterRom("cs-1", { rethrow: true })).rejects.toThrow("the file store is closed");
    await act(async () => {});
    consoleError.mockRestore();
  });
});

describe("useBinaryLibrary character ROM readiness", () => {
  // First, while the default adapter has never been resolved in this module.
  it("resolves null when the character storage import fails, and recovers on the next call", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    mockImportFails = true;

    const { result } = renderHook(() => useBinaryLibrary({ storage: storageStub }));
    await expect(result.current.loadCharacterRom("cs-1")).resolves.toBeNull();

    mockImportFails = false;
    await expect(result.current.loadCharacterRom("cs-1")).resolves.toMatchObject({ name: "Fixture ROM" });

    await act(async () => {});
    consoleError.mockRestore();
  });

  it("keeps loadCharacterRom's identity when the character adapter lands", async () => {
    const { result } = renderHook(() => useBinaryLibrary({ storage: storageStub }));
    const beforeLanding = result.current.loadCharacterRom;

    await act(async () => {});
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.loadCharacterRom).toBe(beforeLanding);
  });

  it("waits for the adapter when called before it has landed", async () => {
    const { result } = renderHook(() => useBinaryLibrary({ storage: storageStub }));

    // No `act` between render and call: the adapter is still on its way.
    const pending = result.current.loadCharacterRom("cs-1");

    // The adapter prefixes ids so character ROMs cannot collide with binary documents.
    await expect(pending).resolves.toMatchObject({ id: "char-cs-1", name: "Fixture ROM" });
    await act(async () => {});
  });

  it("uses an injected character storage", async () => {
    const { result } = renderHook(() => useBinaryLibrary({ storage: storageStub, characterStorage: injectedCharacterStorage }));

    await expect(result.current.loadCharacterRom("cs-1")).resolves.toMatchObject({ name: "Fixture ROM" });
    await expect(result.current.loadCharacterRom("missing")).resolves.toBeNull();
    await act(async () => {});
  });

  it("resolves null, without waiting, when character ROMs are disabled", async () => {
    const disabled = renderHook(() => useBinaryLibrary({ storage: storageStub, characterStorage: null }));
    await expect(disabled.result.current.loadCharacterRom("cs-1")).resolves.toBeNull();

    const excluded = renderHook(() => useBinaryLibrary({ storage: storageStub, includeCharacterRoms: false }));
    await expect(excluded.result.current.loadCharacterRom("cs-1")).resolves.toBeNull();

    await act(async () => {});
  });

  it("reports the character ROMs loaded only once they are in the list", async () => {
    const { result } = renderHook(() => useBinaryLibrary({ storage: storageStub, characterStorage: injectedCharacterStorage }));
    expect(result.current.characterRomsLoaded).toBe(false);

    await waitFor(() => expect(result.current.characterRomsLoaded).toBe(true));
    expect(result.current.documents.map((doc) => doc.metadata.id)).toEqual(["char-cs-1"]);
  });

  it("reports them loaded at once when there are none to wait for", async () => {
    const disabled = renderHook(() => useBinaryLibrary({ storage: storageStub, includeCharacterRoms: false }));
    expect(disabled.result.current.characterRomsLoaded).toBe(true);

    const none = renderHook(() => useBinaryLibrary({ storage: storageStub, characterStorage: null }));
    await waitFor(() => expect(none.result.current.characterRomsLoaded).toBe(true));
  });
});

describe("useBinaryLibrary sort and page-size persistence", () => {
  /** A Storage stand-in, so the test never touches the real localStorage. */
  function memoryStorage(): Storage {
    const map = new Map<string, string>();
    return {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => {
        map.set(key, value);
      },
      removeItem: (key) => {
        map.delete(key);
      },
      clear: () => map.clear(),
      key: (index) => [...map.keys()][index] ?? null,
      get length() {
        return map.size;
      },
    };
  }

  it("restores the sort field, direction and page size on the next mount", () => {
    const sortStorage = memoryStorage();
    const options = { storage: storageStub, includeCharacterRoms: false, sortStorage };

    const first = renderHook(() => useBinaryLibrary(options));
    act(() => {
      first.result.current.setSortField("fileSize");
      first.result.current.setSortDirection("desc");
      first.result.current.setPageSize(50);
    });
    first.unmount();

    const second = renderHook(() => useBinaryLibrary(options));
    expect(second.result.current.sortField).toBe("fileSize");
    expect(second.result.current.sortDirection).toBe("desc");
    expect(second.result.current.pageSize).toBe(50);
    expect(localStorage.getItem("retrostack-binary-editor-sort-field")).toBeNull();
  });

  it("starts from the defaults when nothing has been persisted", () => {
    const options = { storage: storageStub, includeCharacterRoms: false, sortStorage: memoryStorage() };
    const { result } = renderHook(() => useBinaryLibrary(options));
    expect(result.current.sortField).toBe("fileName");
    expect(result.current.sortDirection).toBe("asc");
    expect(result.current.pageSize).toBe(20);
  });
});

/*
 * A document's snapshots are kept in a store of their own, by the document's
 * id. Deleting the document left them there: up to ten copies of up to 16 MB
 * each that nothing lists and nothing can open again.
 */
describe("useBinaryLibrary deleting a document", () => {
  const snapshotOf = async (documentId: string, name: string) => saveSnapshot(createBinarySnapshot(documentId, name, new Uint8Array([1, 2, 3])));
  const names = async (documentId: string) => (await getSnapshotsForDocument(documentId)).map((snapshot) => snapshot.name).sort();

  beforeEach(async () => {
    for (const id of ["doc-a", "doc-b", "doc-c"]) await deleteAllSnapshotsForDocument(id);
  });

  it("deletes the document's snapshots with it, and nobody else's", async () => {
    await snapshotOf("doc-a", "Clean");
    await snapshotOf("doc-a", "Patched");
    await snapshotOf("doc-b", "Other");
    const { result } = renderHook(() => useBinaryLibrary({ storage: storageStub, characterStorage: null }));

    await act(async () => result.current.deleteDocument("doc-a"));

    expect(await names("doc-a")).toEqual([]);
    expect(await names("doc-b")).toEqual(["Other"]);
  });

  it("does the same for each of several documents deleted together", async () => {
    await snapshotOf("doc-a", "Clean");
    await snapshotOf("doc-b", "Other");
    await snapshotOf("doc-c", "Kept");
    const { result } = renderHook(() => useBinaryLibrary({ storage: storageStub, characterStorage: null }));

    await act(async () => result.current.deleteMultiple(["doc-a", "doc-b"]));

    expect(await names("doc-a")).toEqual([]);
    expect(await names("doc-b")).toEqual([]);
    expect(await names("doc-c")).toEqual(["Kept"]);
  });

  it("keeps the snapshots of a document that could not be deleted", async () => {
    await snapshotOf("doc-a", "Clean");
    const refusing: IBinaryLibraryStorage = {
      ...storageStub,
      deleteDocument: async () => {
        throw new Error("The document is locked.");
      },
    };
    const { result } = renderHook(() => useBinaryLibrary({ storage: refusing, characterStorage: null }));

    await act(async () => {
      await expect(result.current.deleteDocument("doc-a")).rejects.toThrow("The document is locked.");
    });

    expect(await names("doc-a")).toEqual(["Clean"]);
  });

  it("still reports the document deleted when its snapshots could not be, and says so in the log", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const snapshots = { deleteAllForEntity: jest.fn(async () => Promise.reject(new Error("The snapshot store is blocked."))) };
    const { result } = renderHook(() => useBinaryLibrary({ storage: storageStub, characterStorage: null, snapshotStorage: snapshots }));

    await act(async () => {
      await expect(result.current.deleteDocument("doc-a")).resolves.toBeUndefined();
    });

    expect(snapshots.deleteAllForEntity).toHaveBeenCalledWith("doc-a");
    expect(warn.mock.calls.flat().join(" ")).toContain("doc-a");
    warn.mockRestore();
  });
});

/*
 * The library's filters, as the filter bar's controls set them: one setter
 * per filter, over one state.
 */
describe("useBinaryLibrary filters", () => {
  const document = (name: string, manufacturer: string, system: string, tags: string[] = []): SerializedBinaryDocument => ({
    metadata: { id: name.toLowerCase(), name, fileName: `${name}.bin`, fileSize: 16, origin: "uploaded", createdAt: 1, updatedAt: 1, manufacturer, system, tags },
    binaryData: "",
    regions: [],
    bookmarks: [],
  });
  const stored = [
    document("Alpha", "Acme", "Model I", ["boot"]),
    document("Beta", "Bolt", "B-1"),
    ...Array.from({ length: 30 }, (_, i) => document(`Filler ${String(i).padStart(2, "0")}`, "Acme", "Model II")),
  ];
  const storage: IBinaryLibraryStorage = { ...storageStub, getAllSerializedDocuments: async () => stored };

  async function library() {
    const { result } = renderHook(() => useBinaryLibrary({ storage, includeCharacterRoms: false }));
    await waitFor(() => expect(result.current.documents).toHaveLength(stored.length));
    return result;
  }
  const shown = (result: Awaited<ReturnType<typeof library>>) => result.current.filteredDocuments.map((doc) => doc.metadata.name);

  it("sets each filter by its own setter, and clears them all", async () => {
    const result = await library();

    act(() => {
      result.current.setSearchQuery("a");
      result.current.setTagFilters(["boot"]);
      result.current.setFileSizeFilters(["0-1kb"]);
      result.current.setOriginFilters(["uploaded"]);
      result.current.setIsPinnedFilters(["not-pinned"]);
    });

    expect(result.current.filters).toMatchObject({ searchQuery: "a", tagFilters: ["boot"], fileSizeFilters: ["0-1kb"], originFilters: ["uploaded"], isPinnedFilters: ["not-pinned"] });
    expect(shown(result)).toEqual(["Alpha"]);
    expect(result.current.activeFilterCount).toBe(4);

    act(() => result.current.clearFilters());

    expect(result.current.filters).toEqual(createEmptyFilterState());
    expect(result.current.activeFilterCount).toBe(0);
    expect(shown(result)).toHaveLength(stored.length);
  });

  it("drops a chosen system that the chosen manufacturers do not make", async () => {
    const result = await library();
    act(() => result.current.setSystemFilters(["Model I", "B-1"]));

    act(() => result.current.setManufacturerFilters(["Bolt"]));

    expect(result.current.filters.systemFilters).toEqual(["B-1"]);
    expect(shown(result)).toEqual(["Beta"]);
  });

  it("leaves the chosen systems alone when the manufacturers are cleared", async () => {
    const result = await library();
    act(() => result.current.setManufacturerFilters(["Bolt"]));
    act(() => result.current.setSystemFilters(["B-1"]));

    act(() => result.current.setManufacturerFilters([]));

    expect(result.current.filters).toMatchObject({ manufacturerFilters: [], systemFilters: ["B-1"] });
  });

  it("turns back to the first page when the sort changes", async () => {
    const result = await library();
    act(() => result.current.setCurrentPage(2));

    act(() => result.current.setSortField("fileSize"));
    expect(result.current.currentPage).toBe(1);

    act(() => result.current.setCurrentPage(2));
    act(() => result.current.setSortDirection("desc"));
    expect(result.current.currentPage).toBe(1);
  });

  it("turns back to the first page when a filter changes", async () => {
    const result = await library();
    act(() => result.current.setCurrentPage(2));
    expect(result.current.currentPage).toBe(2);

    act(() => result.current.setManufacturerFilters(["Acme"]));

    expect(result.current.currentPage).toBe(1);
  });
});

/*
 * Each write caught what the store threw and threw a new Error with the same
 * message: the stack, the class and the file store's error code went no
 * further. A load that failed set the page's error and wrote nothing to the
 * console, where a save that failed did.
 */
describe("useBinaryLibrary when the store refuses", () => {
  /** An error that carries more than its message, as the file store's carry a code. */
  class CodedError extends Error {
    readonly code = "LOCKED";
  }
  const refusal = new CodedError("The document is locked.");
  const refuse = async () => {
    throw refusal;
  };
  const doc: BinaryDocument = {
    id: "doc-a",
    name: "ROM",
    data: new Uint8Array([1, 2, 3]),
    metadata: { id: "doc-a", name: "ROM", description: "", fileName: "rom.bin", fileSize: 3, origin: "created", createdAt: 1, updatedAt: 1 },
    regions: [],
    bookmarks: [],
  };

  type Library = ReturnType<typeof useBinaryLibrary>;
  const WRITES: Array<[string, keyof IBinaryLibraryStorage, (library: Library) => Promise<unknown>]> = [
    ["save", "saveDocument", (library) => library.save(doc)],
    ["saveAs", "saveDocument", (library) => library.saveAs(doc, "ROM (Copy)")],
    ["rename", "renameDocument", (library) => library.rename("doc-a", "Renamed")],
    ["updateMetadata", "updateDocumentMetadata", (library) => library.updateMetadata("doc-a", { description: "Patched" })],
    ["deleteDocument", "deleteDocument", (library) => library.deleteDocument("doc-a")],
    ["deleteMultiple", "deleteDocument", (library) => library.deleteMultiple(["doc-a"])],
    ["togglePinned", "toggleDocumentPinned", (library) => library.togglePinned("doc-a")],
  ];

  it.each(WRITES)("%s throws what the store threw, not a copy of its message", async (_name, method, write) => {
    const storage: IBinaryLibraryStorage = { ...storageStub, [method]: refuse };
    const { result } = renderHook(() => useBinaryLibrary({ storage, characterStorage: null }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await expect(write(result.current)).rejects.toBe(refusal);
    });
  });

  it("puts the action's own words on a thrown value that is no Error", async () => {
    const storage: IBinaryLibraryStorage = { ...storageStub, renameDocument: () => Promise.reject("quota") };
    const { result } = renderHook(() => useBinaryLibrary({ storage, characterStorage: null }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await expect(result.current.rename("doc-a", "Renamed")).rejects.toThrow("Failed to rename document");
    });
  });

  it("logs a library that could not be loaded, once and with what was thrown, and shows its message as before", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const storage: IBinaryLibraryStorage = { ...storageStub, getAllSerializedDocuments: refuse };

    const { result } = renderHook(() => useBinaryLibrary({ storage, characterStorage: null }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe("The document is locked.");
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith("[binary-editor] the library could not be loaded:", refusal);
    consoleError.mockRestore();
  });
});
