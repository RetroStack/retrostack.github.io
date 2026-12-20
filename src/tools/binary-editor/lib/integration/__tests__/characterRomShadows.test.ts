/**
 * Records the binary editor used to write under `char-<set id>`.
 *
 * Until character ROMs were saved into their sets, every save of one went to
 * the binary store under the set's `char-` id - where nothing read it, since
 * opening that id goes to the set. Those records hold edits somebody made.
 * They are turned into ordinary documents, which can be opened, and never
 * dropped unless they hold nothing the set does not.
 */
import type { SerializedCharacterSet } from "@/core/lib/rom/types";
import { CharacterRomAdapter } from "@/tools/binary-editor/lib/integration/characterRomAdapter";
import { recoverCharacterRomShadows, type ShadowStorage } from "@/tools/binary-editor/lib/integration/characterRomShadows";
import type { BinaryDocument, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

const SET_BYTES = Buffer.alloc(16, 0xaa);

function characterSet(id = "cs-1", name = "PET font"): SerializedCharacterSet {
  return {
    metadata: { id, name, description: "", source: "", manufacturer: "", system: "", chip: "", locale: "", createdAt: 0, updatedAt: 0, isBuiltIn: false },
    config: { width: 8, height: 8, padding: "right", bitDirection: "msb" },
    binaryData: SET_BYTES.toString("base64"),
  };
}

/** A binary-store record as the old save path left it. */
function shadow(bytes: Uint8Array, setId = "cs-1", name = "PET font"): BinaryDocument {
  const id = `char-${setId}`;
  return {
    id,
    name,
    data: bytes,
    metadata: { id, name, fileName: `${name}.bin`, fileSize: bytes.length, createdAt: 1, updatedAt: 2, origin: "character-editor", linkedCharacterSetId: setId },
    regions: [],
    bookmarks: [{ id: "b1", offset: 2, name: "mine", createdAt: 1 }],
  };
}

/** A binary store over a map, which records what was done to it. */
function store(...docs: BinaryDocument[]) {
  const held = new Map(docs.map((doc) => [doc.id, doc]));
  const storage: ShadowStorage & { held: Map<string, BinaryDocument> } = {
    held,
    getAllSerializedDocuments: async () =>
      [...held.values()].map((doc) => ({ metadata: doc.metadata, binaryData: "", regions: doc.regions, bookmarks: doc.bookmarks }) as SerializedBinaryDocument),
    loadDocument: async (id) => held.get(id) ?? null,
    saveDocument: jest.fn(async (doc: BinaryDocument) => {
      held.set(doc.id, doc);
    }),
    deleteDocument: jest.fn(async (id: string) => {
      held.delete(id);
    }),
  };
  return storage;
}

function adapterOver(sets: SerializedCharacterSet[], getById?: (id: string) => Promise<SerializedCharacterSet | null>) {
  return new CharacterRomAdapter({
    getAll: async () => sets,
    getById: getById ?? (async (id) => sets.find((set) => set.metadata.id === id) ?? null),
    save: async (set) => set.metadata.id,
  });
}

const edited = () => {
  const bytes = new Uint8Array(SET_BYTES);
  bytes[0] = 0x3c;
  return bytes;
};

describe("recoverCharacterRomShadows", () => {
  it("turns a record with edits the set does not have into an ordinary document", async () => {
    const storage = store(shadow(edited()));

    expect(await recoverCharacterRomShadows(storage, adapterOver([characterSet()]))).toBe(1);

    expect([...storage.held.keys()]).toEqual(["recovered-char-cs-1"]);
    const recovered = storage.held.get("recovered-char-cs-1")!;
    expect(Array.from(recovered.data)).toEqual(Array.from(edited()));
    // An ordinary document: its own id and name, and no tie to the set, so
    // opening and saving it never goes near the set.
    expect(recovered).toMatchObject({
      name: "PET font (binary edits)",
      metadata: { id: "recovered-char-cs-1", name: "PET font (binary edits)", origin: "created", isBuiltIn: false },
    });
    expect(recovered.metadata.linkedCharacterSetId).toBeUndefined();
    expect(recovered.metadata.characterEditorId).toBeUndefined();
    // What else was in the record comes with it.
    expect(recovered.bookmarks).toEqual([{ id: "b1", offset: 2, name: "mine", createdAt: 1 }]);
  });

  it("removes a record that holds exactly what the set holds: there is nothing in it to keep", async () => {
    const storage = store(shadow(new Uint8Array(SET_BYTES)));

    expect(await recoverCharacterRomShadows(storage, adapterOver([characterSet()]))).toBe(0);

    expect(storage.held.size).toBe(0);
    expect(storage.saveDocument).not.toHaveBeenCalled();
  });

  it("keeps the bytes of a record whose set is gone", async () => {
    const storage = store(shadow(new Uint8Array(SET_BYTES)));

    expect(await recoverCharacterRomShadows(storage, adapterOver([]))).toBe(1);

    expect([...storage.held.keys()]).toEqual(["recovered-char-cs-1"]);
  });

  it("leaves a record alone when the set could not be read: not knowing is not a reason to delete", async () => {
    const storage = store(shadow(new Uint8Array(SET_BYTES)));
    const failing = adapterOver([characterSet()], async () => {
      throw new Error("The file system is busy.");
    });

    expect(await recoverCharacterRomShadows(storage, failing)).toBe(0);

    expect([...storage.held.keys()]).toEqual(["char-cs-1"]);
    expect(storage.deleteDocument).not.toHaveBeenCalled();
  });

  it("leaves the record where it is when the copy could not be written", async () => {
    const storage = store(shadow(edited()));
    jest.mocked(storage.saveDocument).mockRejectedValueOnce(new Error("The storage is full."));

    expect(await recoverCharacterRomShadows(storage, adapterOver([characterSet()]))).toBe(0);

    expect([...storage.held.keys()]).toEqual(["char-cs-1"]);
  });

  it("makes one document, not two, when it runs again after stopping half way", async () => {
    // The copy was written and the record not yet removed.
    const storage = store(shadow(edited()));
    jest.mocked(storage.deleteDocument).mockRejectedValueOnce(new Error("interrupted"));
    await recoverCharacterRomShadows(storage, adapterOver([characterSet()]));
    expect([...storage.held.keys()].sort()).toEqual(["char-cs-1", "recovered-char-cs-1"]);

    await recoverCharacterRomShadows(storage, adapterOver([characterSet()]));

    expect([...storage.held.keys()]).toEqual(["recovered-char-cs-1"]);
  });

  it("does not touch ordinary documents, or anything when there are no such records", async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const ordinary: BinaryDocument = {
      id: "doc-1",
      name: "Kernal",
      data: bytes,
      metadata: { id: "doc-1", name: "Kernal", fileName: "kernal.bin", fileSize: 3, createdAt: 1, updatedAt: 1, origin: "created" },
      regions: [],
      bookmarks: [],
    };
    const storage = store(ordinary);

    expect(await recoverCharacterRomShadows(storage, adapterOver([characterSet()]))).toBe(0);

    expect(storage.held.get("doc-1")).toBe(ordinary);
    expect(storage.saveDocument).not.toHaveBeenCalled();
    expect(storage.deleteDocument).not.toHaveBeenCalled();
  });
});
