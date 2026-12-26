/**
 * Binary documents as files.
 *
 * The store is driven through a file system held in memory, and what it wrote
 * is read back from the file system as Files would read it: a document is
 * only a file if the bytes, the name and the type are the file's own.
 */

import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";
import { BINARY_DOCUMENTS_FOLDER } from "@/tools/binary-editor/lib/storage/keys";
import { createVfsDocumentStore, type VfsDocumentStore } from "../vfsDocuments";

let fs: FileSystem;
let store: VfsDocumentStore;
let clock: number;

beforeEach(async () => {
  clock = 5_000;
  fs = await createMemoryFileSystem({ now: () => (clock += 1) });
  store = createVfsDocumentStore(fs);
});

function doc(overrides: Partial<Omit<BinaryDocument, "metadata">> & { metadata?: Partial<BinaryDocument["metadata"]> } = {}): BinaryDocument {
  const id = overrides.id ?? "doc-1";
  const name = overrides.name ?? "kernal";
  return {
    id,
    name,
    data: new Uint8Array([0xa9, 0x00, 0x8d, 0x20, 0xd0]),
    regions: [],
    bookmarks: [],
    ...overrides,
    metadata: {
      id,
      name,
      fileName: "kernal.rom",
      fileSize: 5,
      createdAt: 1_000,
      updatedAt: 1_000,
      origin: "uploaded",
      ...overrides.metadata,
    },
  };
}

const bytesOf = async (path: string) => Array.from((await fs.readFile(path)).payload.data as Uint8Array);

describe("saving a document", () => {
  it("writes a file of the document's bytes into the Binary ROMs folder, under the document's own id", async () => {
    await store.save(doc());

    const node = fs.stat(`${BINARY_DOCUMENTS_FOLDER}/kernal.rom`);
    expect(node).toMatchObject({ id: "doc-1", kind: "file", typeId: "binary-rom", toolId: "binary-editor", size: 5 });
    // The bytes themselves, not an envelope: the file downloads from Files as a usable ROM.
    expect(await bytesOf(`${BINARY_DOCUMENTS_FOLDER}/kernal.rom`)).toEqual([0xa9, 0x00, 0x8d, 0x20, 0xd0]);
  });

  it("keeps the extension the file came with when a Binary ROM may have it, and gives .bin otherwise", async () => {
    await store.save(doc({ id: "a", name: "basic", metadata: { fileName: "basic.dat" } }));
    await store.save(doc({ id: "b", name: "dump", metadata: { fileName: "dump.hex" } }));
    await store.save(doc({ id: "c", name: "blank", metadata: { fileName: "" } }));

    expect(fs.list(BINARY_DOCUMENTS_FOLDER).nodes.map((node) => node.name)).toEqual(["basic.dat", "blank.bin", "dump.bin"]);
  });

  it("writes a name a file cannot have as one it can, and still shows the document under its own", async () => {
    await store.save(doc({ name: "ROM: v1/v2?" }));

    expect(fs.statById("doc-1")?.name).toBe("ROM: v1-v2?.rom");
    expect((await store.load("doc-1"))?.name).toBe("ROM: v1/v2?");
  });

  // Two documents may share a name, as they always could: an import of the same file twice is two documents.
  it("gives a second document of the same name a file name of its own, and both keep their name", async () => {
    await store.save(doc({ id: "first" }));
    await store.save(doc({ id: "second", data: new Uint8Array([1]) }));

    expect(fs.list(BINARY_DOCUMENTS_FOLDER).nodes.map((node) => node.name)).toEqual(["kernal (2).rom", "kernal.rom"]);
    expect((await store.load("first"))?.name).toBe("kernal");
    expect((await store.load("second"))?.name).toBe("kernal");
    expect(Array.from((await store.load("second"))!.data)).toEqual([1]);
  });

  it("writes again to the same file, wherever it has been moved, and leaves its type as it is", async () => {
    await store.save(doc());
    await fs.ensureFolder("/Machine ROMs");
    await fs.move(`${BINARY_DOCUMENTS_FOLDER}/kernal.rom`, "/Machine ROMs");
    await fs.setTypeId("/Machine ROMs/kernal.rom", "machine-rom");

    await store.save(doc({ data: new Uint8Array([7, 7]) }));

    expect(fs.list(BINARY_DOCUMENTS_FOLDER).total).toBe(0);
    expect(fs.stat("/Machine ROMs/kernal.rom")).toMatchObject({ id: "doc-1", typeId: "machine-rom", size: 2 });
    expect(await bytesOf("/Machine ROMs/kernal.rom")).toEqual([7, 7]);
  });

  it("renames the file when the document is renamed, and leaves it alone when it is not", async () => {
    await store.save(doc());
    await store.save(doc({ name: "kernal v2" }));

    expect(fs.statById("doc-1")?.name).toBe("kernal v2.rom");
    expect((await store.load("doc-1"))?.name).toBe("kernal v2");
  });

  it("puts the pin and the tags on the file, where Files shows them", async () => {
    await store.save(doc({ metadata: { isPinned: true, tags: ["c64", "kernal"] } }));
    expect(fs.statById("doc-1")).toMatchObject({ isPinned: true, tags: ["c64", "kernal"] });

    await store.save(doc({ metadata: { isPinned: false, tags: ["c64"] } }));
    expect(fs.statById("doc-1")).toMatchObject({ isPinned: false, tags: ["c64"] });
  });

  it("pins and unpins without writing the bytes again, a locked file too", async () => {
    await store.save(doc());
    await fs.setLocked(`${BINARY_DOCUMENTS_FOLDER}/kernal.rom`, true);
    const write = jest.spyOn(fs, "writeFile");

    expect(await store.togglePinned("doc-1")).toBe(true);
    expect(fs.statById("doc-1")?.isPinned).toBe(true);
    expect(await store.togglePinned("doc-1")).toBe(true);
    expect(fs.statById("doc-1")?.isPinned).toBe(false);

    expect(write).not.toHaveBeenCalled();
    expect(await store.togglePinned("nowhere")).toBe(false);
  });

  it("is refused for a file that is locked, with the file system's reason, and the file is as it was", async () => {
    await store.save(doc());
    await fs.setLocked(`${BINARY_DOCUMENTS_FOLDER}/kernal.rom`, true);

    await expect(store.save(doc({ data: new Uint8Array([9]) }))).rejects.toMatchObject({ code: "LOCKED" });

    expect(await bytesOf(`${BINARY_DOCUMENTS_FOLDER}/kernal.rom`)).toEqual([0xa9, 0x00, 0x8d, 0x20, 0xd0]);
  });
});

describe("loading a document", () => {
  it("gives back what was saved: bytes, details, regions and bookmarks", async () => {
    const saved = doc({
      metadata: {
        description: "The C64 KERNAL",
        manufacturer: "Commodore",
        system: "C64",
        chip: "901227-03",
        baseAddress: 0xe000,
        entryPoint: 0xfce2,
        checksums: { crc32: "dbe3e7c7" },
        linkedCharacterSetId: "set-9",
      },
      regions: [{ id: "r1", name: "Vectors", start: 0, end: 1, color: "#ff2a6d", type: "program" }],
      bookmarks: [{ id: "b1", offset: 3, name: "Border", createdAt: 900 }],
    });
    await store.save(saved);

    const loaded = await store.load("doc-1");

    expect(loaded).toMatchObject({ id: "doc-1", name: "kernal", regions: saved.regions, bookmarks: saved.bookmarks });
    expect(Array.from(loaded!.data)).toEqual([0xa9, 0x00, 0x8d, 0x20, 0xd0]);
    expect(loaded!.metadata).toMatchObject({
      id: "doc-1",
      name: "kernal",
      fileName: "kernal.rom",
      origin: "uploaded",
      description: "The C64 KERNAL",
      manufacturer: "Commodore",
      system: "C64",
      chip: "901227-03",
      baseAddress: 0xe000,
      entryPoint: 0xfce2,
      checksums: { crc32: "dbe3e7c7" },
      linkedCharacterSetId: "set-9",
    });
  });

  it("dates the document from when it was made, and its last change from the write", async () => {
    await store.save(doc());
    const written = fs.statById("doc-1")!.updatedAt;

    const { metadata } = (await store.load("doc-1"))!;

    expect(metadata.createdAt).toBe(1_000);
    expect(metadata.updatedAt).toBe(written);
    expect(written).toBeGreaterThan(5_000);
  });

  it("measures the size from the bytes, whatever the document said", async () => {
    await store.save(doc({ metadata: { fileSize: 99_999 } }));

    expect((await store.load("doc-1"))?.metadata.fileSize).toBe(5);
  });

  it("takes the name a file was given in Files", async () => {
    await store.save(doc());
    await fs.rename(`${BINARY_DOCUMENTS_FOLDER}/kernal.rom`, "basic v2.bin");

    expect((await store.load("doc-1"))?.name).toBe("basic v2");
    expect((await store.load("doc-1"))?.metadata.name).toBe("basic v2");
  });

  // What Files' Upload writes: the bytes and a type, and nothing the editor wrote.
  it("opens a file the editor never saved, a machine ROM included, with what the file itself says", async () => {
    const uploaded = await fs.writeFile("/Machine ROMs/level2.rom", { encoding: "bytes", data: new Uint8Array([1, 2, 3]) }, { createParents: true, typeId: "machine-rom" });

    const loaded = await store.load(uploaded.id);

    expect(loaded).toMatchObject({ id: uploaded.id, name: "level2", regions: [], bookmarks: [] });
    expect(loaded!.metadata).toMatchObject({ name: "level2", fileName: "level2.rom", fileSize: 3, origin: "uploaded", createdAt: uploaded.createdAt });
    expect(Array.from(loaded!.data)).toEqual([1, 2, 3]);
  });

  it("says a built-in file is built in, so the editor does not offer to change it", async () => {
    await fs.ensureFolder("/Machine ROMs");
    await fs.seedBuiltin("/Machine ROMs/diag.rom", { encoding: "bytes", data: new Uint8Array([1]) }, { typeId: "machine-rom", builtinKey: "diag", builtinVersion: 1 });

    expect((await store.load(fs.stat("/Machine ROMs/diag.rom")!.id))?.metadata.isBuiltIn).toBe(true);
    await store.save(doc());
    expect((await store.load("doc-1"))?.metadata.isBuiltIn).toBeUndefined();
  });

  it("has nothing for an id no file has, for a folder, and for a file that does not hold bytes", async () => {
    const folder = await fs.createFolder("/Folder");
    const song = await fs.writeFile("/tune.rsong.json", { encoding: "json", data: { bpm: 1 } }, { typeId: "song" });

    expect(await store.load("nowhere")).toBeNull();
    expect(await store.load(folder.id)).toBeNull();
    expect(await store.load(song.id)).toBeNull();
  });
});

describe("the library's listings", () => {
  beforeEach(async () => {
    await store.save(doc({ id: "old", name: "old" }));
    await store.save(doc({ id: "new", name: "new", data: new Uint8Array([1, 2]), metadata: { isPinned: true } }));
    // A Binary ROM anywhere is the library's; a machine ROM and a song are not.
    await fs.writeFile("/Elsewhere/loose.bin", { encoding: "bytes", data: new Uint8Array([5]) }, { createParents: true, typeId: "binary-rom", id: "loose" });
    await fs.writeFile("/Machine ROMs/level2.rom", { encoding: "bytes", data: new Uint8Array([6]) }, { createParents: true, typeId: "machine-rom" });
    await fs.writeFile("/tune.rsong.json", { encoding: "json", data: {} }, { typeId: "song" });
  });

  it("lists every Binary ROM in the file store, the latest change first", async () => {
    expect((await store.list()).map(({ id, name, size }) => [id, name, size])).toEqual([
      ["loose", "loose", 1],
      ["new", "new", 2],
      ["old", "old", 5],
    ]);
  });

  it("gives each document's details without its bytes, and each whole document with them as base64", async () => {
    const metadata = await store.allMetadata();
    expect(metadata.map((entry) => [entry.id, entry.name, entry.fileSize, entry.isPinned ?? false]).sort()).toEqual([
      ["loose", "loose", 1, false],
      ["new", "new", 2, true],
      ["old", "old", 5, false],
    ]);

    const serialized = await store.allSerialized();
    expect(serialized.find((entry) => entry.metadata.id === "new")).toMatchObject({ binaryData: "AQI=", regions: [], bookmarks: [] });
    expect(serialized).toHaveLength(3);
  });
});

describe("deleting a document", () => {
  it("removes its file, and does nothing for an id no file has", async () => {
    await store.save(doc());

    await store.remove("doc-1");
    await store.remove("nowhere");

    expect(fs.statById("doc-1")).toBeNull();
    expect(await store.load("doc-1")).toBeNull();
  });
});
