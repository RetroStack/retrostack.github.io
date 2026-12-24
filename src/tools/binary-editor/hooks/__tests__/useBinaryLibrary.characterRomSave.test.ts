/**
 * Saving a character ROM that is open in the binary editor.
 *
 * The editor opens `char-<id>` from the character set, and saved it to the
 * binary store under that id - a record nothing ever read back. The edit was
 * "saved", and gone from both editors on the next visit.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import type { SerializedCharacterSet } from "@/core/lib/rom/types";
import { useBinaryEditor } from "@/tools/binary-editor/hooks/useBinaryEditor";
import { useBinaryLibrary, type IBinaryLibraryStorage } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { CharacterRomSyncError } from "@/tools/binary-editor/lib/integration/characterRomAdapter";
import { createDocumentFromFile, type BinaryDocument } from "@/tools/binary-editor/lib/types";

jest.mock("@/tools/binary-editor/lib/storage/documents", () => ({
  indexedDBDocumentStorage: { saveDocument: jest.fn() },
}));
jest.mock("@/tools/binary-editor/lib/storage/settings", () => ({
  settingsStorage: {
    getDisplaySettings: jest.fn(() => Promise.resolve(null)),
    setDisplaySettings: jest.fn(),
    addRecentFile: jest.fn(() => Promise.resolve()),
  },
}));
jest.mock("@/tools/binary-editor/lib/export/download", () => ({
  downloadDocument: jest.fn(),
  downloadSelection: jest.fn(),
}));

const set = (over: Partial<SerializedCharacterSet["metadata"]> = {}): SerializedCharacterSet => ({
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
    ...over,
  },
  config: { width: 8, height: 8, padding: "right", bitDirection: "msb" },
  binaryData: Buffer.alloc(16, 0xaa).toString("base64"),
});

/** A character store holding one set, which remembers what is saved into it. */
function characterStore(initial: SerializedCharacterSet | null = set()) {
  const store = {
    held: initial,
    save: jest.fn(async (next: SerializedCharacterSet) => {
      store.held = next;
      return next.metadata.id;
    }),
    getAll: async () => (store.held ? [store.held] : []),
    getById: async (id: string) => (store.held?.metadata.id === id ? store.held : null),
  };
  return store;
}

function binaryStore() {
  const saveDocument = jest.fn(async (_doc: { id: string; metadata: { linkedCharacterSetId?: string } }) => {});
  const storage: IBinaryLibraryStorage = {
    getAllSerializedDocuments: async () => [],
    loadDocument: async () => null,
    saveDocument,
    deleteDocument: async () => {},
    toggleDocumentPinned: async () => {},
    updateDocumentMetadata: async () => {},
    documentNameExists: async () => false,
    renameDocument: async () => {},
  };
  return { storage, saveDocument };
}

/** The library and an editor saving through it, as the edit page wires them. */
function open(characters: ReturnType<typeof characterStore>, binary = binaryStore()) {
  const options = { storage: binary.storage, characterStorage: characters };
  const hook = renderHook(() => {
    const library = useBinaryLibrary(options);
    const editor = useBinaryEditor({ autoSaveInterval: 0, documentStorage: library.documentStorage });
    return { library, editor };
  });
  return { ...hook, binary };
}

async function openRom(hook: ReturnType<typeof open>) {
  const doc = await hook.result.current.library.loadCharacterRom("cs-1");
  expect(doc?.id).toBe("char-cs-1");
  act(() => hook.result.current.editor.loadDocument(doc!));
}

const storedBytes = (characters: ReturnType<typeof characterStore>) => Array.from(Buffer.from(characters.held!.binaryData, "base64"));

describe("saving a character ROM from the binary editor", () => {
  it("writes the edited bytes into the character set, and nothing under char-<id> in the binary store", async () => {
    const characters = characterStore();
    const hook = open(characters);
    await openRom(hook);
    act(() => hook.result.current.editor.overwrite(0, new Uint8Array([0x3c])));

    await act(async () => {
      await hook.result.current.editor.save();
    });

    expect(characters.save).toHaveBeenCalledTimes(1);
    expect(storedBytes(characters)).toEqual([0x3c, ...new Array(15).fill(0xaa)]);
    expect(hook.binary.saveDocument).not.toHaveBeenCalled();
    expect(hook.result.current.editor.isDirty).toBe(false);

    // Opened again, by either editor's route, the edit is there.
    const again = await hook.result.current.library.loadCharacterRom("cs-1");
    expect(again?.data[0]).toBe(0x3c);
  });

  it("keeps the set's own details: only its bytes are the binary editor's to change", async () => {
    const characters = characterStore(set({ name: "My Font", description: "hand drawn" }));
    const hook = open(characters);
    await openRom(hook);
    act(() => hook.result.current.editor.overwrite(0, new Uint8Array([0x3c])));

    await act(async () => {
      await hook.result.current.editor.save();
    });

    expect(characters.held?.metadata).toMatchObject({ id: "cs-1", name: "My Font", description: "hand drawn" });
    expect(characters.held?.config).toEqual({ width: 8, height: 8, padding: "right", bitDirection: "msb" });
  });

  it("refuses a built-in set, and says how to keep the edits", async () => {
    const characters = characterStore(set({ isBuiltIn: true }));
    const hook = open(characters);
    await openRom(hook);
    act(() => hook.result.current.editor.overwrite(0, new Uint8Array([0x3c])));

    let failure: unknown;
    await act(async () => {
      failure = await hook.result.current.editor.save().catch((error: unknown) => error);
    });

    expect(failure).toBeInstanceOf(CharacterRomSyncError);
    expect((failure as CharacterRomSyncError).reason).toBe("built-in");
    expect((failure as Error).message).toMatch(/Save As/);
    expect(characters.save).not.toHaveBeenCalled();
    expect(hook.binary.saveDocument).not.toHaveBeenCalled();
    // Not saved, and the editor does not say it was.
    expect(hook.result.current.editor.isDirty).toBe(true);
  });

  it("refuses a ROM whose size changed: the set's characters would no longer line up", async () => {
    const characters = characterStore();
    const hook = open(characters);
    await openRom(hook);
    act(() => hook.result.current.editor.insert(0, new Uint8Array([0x00])));

    let failure: unknown;
    await act(async () => {
      failure = await hook.result.current.editor.save().catch((error: unknown) => error);
    });

    expect((failure as CharacterRomSyncError).reason).toBe("size-changed");
    expect((failure as Error).message).toMatch(/17 bytes.*16|16.*17 bytes/);
    expect(storedBytes(characters)).toEqual(new Array(16).fill(0xaa));
  });

  it("refuses when the set is gone, rather than making a record nothing reads", async () => {
    const characters = characterStore();
    const hook = open(characters);
    await openRom(hook);
    act(() => hook.result.current.editor.overwrite(0, new Uint8Array([0x3c])));
    characters.held = null;

    let failure: unknown;
    await act(async () => {
      failure = await hook.result.current.editor.save().catch((error: unknown) => error);
    });

    expect((failure as CharacterRomSyncError).reason).toBe("missing");
    expect(hook.binary.saveDocument).not.toHaveBeenCalled();
  });

  it("still saves an ordinary document to the binary store", async () => {
    const characters = characterStore();
    const hook = open(characters);
    const bytes = new Uint8Array([1, 2, 3]);
    act(() => hook.result.current.editor.loadDocument(createDocumentFromFile(new File([bytes], "rom.bin"), bytes)));
    act(() => hook.result.current.editor.overwrite(0, new Uint8Array([0xff])));

    await act(async () => {
      await hook.result.current.editor.save();
    });

    expect(hook.binary.saveDocument).toHaveBeenCalledTimes(1);
    expect(characters.save).not.toHaveBeenCalled();
  });

  it("saves a copy made with Save As as an ordinary document, with no tie to the set", async () => {
    const characters = characterStore();
    const hook = open(characters);
    await openRom(hook);

    let newId = "";
    await act(async () => {
      newId = await hook.result.current.library.saveAs(hook.result.current.editor.document!, "My copy");
    });

    const copy = hook.binary.saveDocument.mock.calls[0]![0];
    expect(copy.id).toBe(newId);
    expect(copy.id.startsWith("char-")).toBe(false);
    expect(copy.metadata.linkedCharacterSetId).toBeUndefined();
  });
});

describe("a library that holds a record from before, saved under the set's char- id", () => {
  it("lists the set once, and the record's edits as a document of their own", async () => {
    // Listed as they were, the record and the set shared one id: two rows,
    // both opening the set, and the edits in the record out of reach.
    const edited = new Uint8Array(16).fill(0xaa);
    edited[0] = 0x3c;
    const held = new Map<string, BinaryDocument>([
      [
        "char-cs-1",
        {
          id: "char-cs-1",
          name: "Fixture ROM",
          data: edited,
          metadata: {
            id: "char-cs-1",
            name: "Fixture ROM",
            fileName: "fixture.bin",
            fileSize: 16,
            createdAt: 1,
            updatedAt: 2,
            origin: "character-editor",
            linkedCharacterSetId: "cs-1",
          },
          regions: [],
          bookmarks: [],
        },
      ],
    ]);
    const storage: IBinaryLibraryStorage = {
      ...binaryStore().storage,
      getAllSerializedDocuments: async () =>
        [...held.values()].map((doc) => ({
          metadata: doc.metadata,
          binaryData: Buffer.from(doc.data).toString("base64"),
          regions: doc.regions,
          bookmarks: doc.bookmarks,
        })),
      loadDocument: async (id) => held.get(id) ?? null,
      saveDocument: async (doc) => {
        held.set(doc.id, doc);
      },
      deleteDocument: async (id) => {
        held.delete(id);
      },
    };
    const options = { storage, characterStorage: characterStore() };

    const { result } = renderHook(() => useBinaryLibrary(options));

    await waitFor(() => expect(result.current.documents.map((doc) => doc.metadata.id).sort()).toEqual(["char-cs-1", "recovered-char-cs-1"]));
    const recovered = result.current.documents.find((doc) => doc.metadata.id === "recovered-char-cs-1")!;
    expect(recovered.metadata.name).toBe("Fixture ROM (binary edits)");
    expect(result.current.isCharacterRom(recovered)).toBe(false);
    // The row that is the set still is, and the set itself was not written to.
    expect(result.current.isCharacterRom(result.current.documents.find((doc) => doc.metadata.id === "char-cs-1")!)).toBe(true);
    expect(options.characterStorage.save).not.toHaveBeenCalled();
    expect([...held.keys()]).toEqual(["recovered-char-cs-1"]);
  });
});
