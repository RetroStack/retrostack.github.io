/**
 * Documents saved before they became files.
 *
 * Until the file store, the library kept its documents in the shared
 * database's `binary-editor-documents` store, or in localStorage where there
 * was no IndexedDB. The library reads the file store now, so a returning
 * user's documents have to be brought across, once, or they are not there.
 */

import { IDBFactory } from "fake-indexeddb";
import { createMemoryStorage, type IEnumerableKeyValueStorage } from "@/core/lib/storage/interfaces";
import { BINARY_EDITOR_STORES } from "@/core/lib/storage/keyGenerator";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";
import { BINARY_DOCUMENTS_FOLDER, BINARY_EDITOR_STORAGE_KEY_VFS_ADOPTION } from "../keys";
import { adoptLegacyBinaryDocuments, type LegacyDocument, type LegacyDocumentSource } from "../legacyAdoption";
import { DAMAGED_DOCUMENT } from "../storedBytes";
import { createVfsDocumentStore } from "../vfsDocuments";

let fs: FileSystem;
let kv: IEnumerableKeyValueStorage;

beforeEach(async () => {
  let clock = 50_000;
  fs = await createMemoryFileSystem({ now: () => (clock += 1) });
  kv = createMemoryStorage();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

function legacy(id: string, overrides: Partial<Omit<BinaryDocument, "metadata">> & { metadata?: Partial<BinaryDocument["metadata"]> } = {}): BinaryDocument {
  const name = overrides.name ?? id;
  return {
    id,
    name,
    data: new Uint8Array([1, 2, 3]),
    regions: [],
    bookmarks: [],
    ...overrides,
    metadata: { id, name, fileName: `${name}.bin`, fileSize: 3, createdAt: 1_000, updatedAt: 2_000, origin: "uploaded", ...overrides.metadata },
  };
}

/** What an earlier release left, each document read only when it is adopted. */
function sourceOf(...documents: BinaryDocument[]): LegacyDocumentSource & { loads: string[] } {
  const loads: string[] = [];
  return {
    loads,
    read: async () =>
      documents.map<LegacyDocument>((document) => ({
        id: document.id,
        updatedAt: document.metadata.updatedAt,
        load: async () => {
          loads.push(document.id);
          return document;
        },
      })),
  };
}

const adopt = (source: LegacyDocumentSource) => adoptLegacyBinaryDocuments({ fs, source, kvStorage: kv });
const library = () => createVfsDocumentStore(fs);

describe("bringing an earlier release's documents into the file store", () => {
  it("brings a document across as a file under its own id, with everything it had", async () => {
    const document = legacy("doc-1", {
      name: "kernal",
      metadata: { description: "C64", baseAddress: 0xe000, isPinned: true, tags: ["c64"], fileName: "kernal.rom" },
      regions: [{ id: "r", name: "Vectors", start: 0, end: 1, color: "#fff", type: "program" }],
      bookmarks: [{ id: "b", offset: 2, name: "Here", createdAt: 5 }],
    });

    expect(await adopt(sourceOf(document))).toEqual({ adopted: 1, failed: 0 });

    // The id is the one links, snapshots and an unsaved session already name.
    expect(fs.stat(`${BINARY_DOCUMENTS_FOLDER}/kernal.rom`)).toMatchObject({ id: "doc-1", typeId: "binary-rom", isPinned: true, tags: ["c64"] });
    const adopted = (await library().load("doc-1"))!;
    expect(Array.from(adopted.data)).toEqual([1, 2, 3]);
    expect(adopted).toMatchObject({ name: "kernal", regions: document.regions, bookmarks: document.bookmarks });
    expect(adopted.metadata).toMatchObject({ description: "C64", baseAddress: 0xe000, fileName: "kernal.rom", origin: "uploaded" });
  });

  it("keeps the day a document was made, and the order the library had them in", async () => {
    await adopt(sourceOf(legacy("newest", { metadata: { updatedAt: 9_000 } }), legacy("oldest", { metadata: { updatedAt: 3_000, createdAt: 2_500 } }), legacy("middle", { metadata: { updatedAt: 6_000 } })));

    expect((await library().list()).map((entry) => entry.id)).toEqual(["newest", "middle", "oldest"]);
    expect((await library().load("oldest"))?.metadata.createdAt).toBe(2_500);
  });

  it("gives two documents of one name files of their own, and loses neither", async () => {
    await adopt(sourceOf(legacy("a", { name: "rom", metadata: { updatedAt: 1 } }), legacy("b", { name: "rom", data: new Uint8Array([9]), metadata: { updatedAt: 2 } })));

    expect(fs.list(BINARY_DOCUMENTS_FOLDER).nodes.map((node) => node.name)).toEqual(["rom (2).bin", "rom.bin"]);
    expect((await library().load("a"))?.name).toBe("rom");
    expect(Array.from((await library().load("b"))!.data)).toEqual([9]);
  });

  it("adopts once: the next run reads nothing, and a document deleted since stays deleted", async () => {
    const source = sourceOf(legacy("kept"), legacy("deleted"));
    await adopt(source);
    await library().remove("deleted");
    const read = jest.spyOn(source, "read");

    expect(await adopt(source)).toEqual({ adopted: 0, failed: 0 });

    expect(read).not.toHaveBeenCalled();
    expect(fs.statById("deleted")).toBeNull();
    expect(fs.statById("kept")).not.toBeNull();
  });

  it("goes on from where a run stopped: what came across is left alone, what did not is tried again", async () => {
    const first = legacy("first", { metadata: { updatedAt: 1 } });
    const second = legacy("second", { metadata: { updatedAt: 2 } });
    const loads: string[] = [];
    let interrupted = true;
    const source: LegacyDocumentSource = {
      read: async () => [
        { id: "first", updatedAt: 1, load: async () => (loads.push("first"), first) },
        {
          id: "second",
          updatedAt: 2,
          load: async () => {
            loads.push("second");
            if (interrupted) throw new Error("the read was cut short");
            return second;
          },
        },
      ],
    };

    expect(await adopt(source)).toEqual({ adopted: 1, failed: 1 });
    expect(fs.statById("second")).toBeNull();

    // The user changes the one that came across; the next run must not put the old bytes back.
    await library().save({ ...(await library().load("first"))!, data: new Uint8Array([7]) });
    interrupted = false;
    expect(await adopt(source)).toEqual({ adopted: 1, failed: 0 });

    expect(Array.from((await library().load("first"))!.data)).toEqual([7]);
    expect(fs.statById("second")).not.toBeNull();
    expect(loads).toEqual(["first", "second", "second"]);
  });

  it("leaves a document that is a file already as it is, when the record of the adoption is lost", async () => {
    const source = sourceOf(legacy("doc-1"));
    await adopt(source);
    await library().save({ ...(await library().load("doc-1"))!, data: new Uint8Array([7, 7]) });
    kv.removeItem(BINARY_EDITOR_STORAGE_KEY_VFS_ADOPTION);

    expect(await adopt(source)).toEqual({ adopted: 0, failed: 0 });

    expect(Array.from((await library().load("doc-1"))!.data)).toEqual([7, 7]);
    expect(fs.list(BINARY_DOCUMENTS_FOLDER).total).toBe(1);
  });

  it("does not bring across a document whose stored bytes are damaged, and does not read it again", async () => {
    const good = legacy("good");
    const source: LegacyDocumentSource = {
      read: jest.fn(async () => [
        { id: "damaged", updatedAt: 1, load: async () => Promise.reject(new Error(DAMAGED_DOCUMENT)) },
        { id: "good", updatedAt: 2, load: async () => good },
      ]),
    };

    expect(await adopt(source)).toEqual({ adopted: 1, failed: 0 });
    expect(fs.statById("damaged")).toBeNull();

    // Nothing is left to retry, so the old store is not read on every visit for its sake.
    await adopt(source);
    expect(source.read).toHaveBeenCalledTimes(1);
  });

  it("adopts nothing when the old store cannot be read, and tries again on the next visit", async () => {
    const read = jest.fn<Promise<LegacyDocument[]>, []>().mockRejectedValueOnce(new Error("blocked")).mockResolvedValue(await sourceOf(legacy("doc-1")).read());

    expect(await adopt({ read })).toEqual({ adopted: 0, failed: 1 });
    expect(await adopt({ read })).toEqual({ adopted: 1, failed: 0 });
  });

  it("runs one at a time, so two pages opening together bring each document across once", async () => {
    const source = sourceOf(legacy("doc-1"), legacy("doc-2"));

    const reports = await Promise.all([adopt(source), adopt(source)]);

    expect(reports.map((report) => report.adopted).sort()).toEqual([0, 2]);
    expect(source.loads.sort()).toEqual(["doc-1", "doc-2"]);
  });
});

describe("what an earlier release left in the browser", () => {
  const STORE = BINARY_EDITOR_STORES.main;

  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
  });

  async function fresh() {
    jest.resetModules();
    const { openSharedDatabase } = await import("@/core/lib/storage/database");
    const adoption = await import("../legacyAdoption");
    const { LocalStorageBinaryDocumentStorage } = await import("../localStorageBinaryDocumentStorage");
    const { db } = await openSharedDatabase();
    if (!db) throw new Error("The shared database did not open.");
    const put = (record: unknown) =>
      new Promise<void>((resolve, reject) => {
        const transaction = db.transaction([STORE], "readwrite");
        transaction.objectStore(STORE).put(record);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    const stored = () =>
      new Promise<unknown[]>((resolve, reject) => {
        const request = db.transaction([STORE], "readonly").objectStore(STORE).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    return { ...adoption, LocalStorageBinaryDocumentStorage, put, stored };
  }

  it("reads the shared database's documents, older records' ISO dates as numbers", async () => {
    const { browserLegacySource: source, put } = await fresh();
    await put({
      id: "idb-1",
      name: "basic",
      data: "AQID",
      metadata: { id: "idb-1", name: "basic", fileName: "basic.rom", fileSize: 3, origin: "uploaded", createdAt: "2025-03-01T10:00:00.000Z", updatedAt: "2025-03-02T10:00:00.000Z" },
      regions: [],
      bookmarks: [{ id: "b", offset: 1, name: "One", createdAt: 1 }],
    });

    const [entry] = await source().read();
    const document = await entry.load();

    expect(entry).toMatchObject({ id: "idb-1", updatedAt: Date.parse("2025-03-02T10:00:00.000Z") });
    expect(Array.from(document.data)).toEqual([1, 2, 3]);
    expect(document).toMatchObject({ id: "idb-1", name: "basic", bookmarks: [{ id: "b", offset: 1, name: "One", createdAt: 1 }] });
    expect(document.metadata).toMatchObject({ createdAt: Date.parse("2025-03-01T10:00:00.000Z"), fileName: "basic.rom" });
  });

  it("refuses a record whose bytes will not decode when it is loaded, and not before", async () => {
    const { browserLegacySource: source, put } = await fresh();
    await put({ id: "bad", name: "bad", data: "%%%not base64%%%", metadata: { id: "bad", name: "bad", fileName: "bad.bin", fileSize: 0, origin: "uploaded" } });

    const [entry] = await source().read();

    await expect(entry.load()).rejects.toThrow(DAMAGED_DOCUMENT);
  });

  it("reads the documents a browser without a database kept in localStorage, and a document in both places once", async () => {
    const { browserLegacySource: source, put, LocalStorageBinaryDocumentStorage } = await fresh();
    const local = new LocalStorageBinaryDocumentStorage();
    await local.save(legacy("local-only", { data: new Uint8Array([4, 5]) }));
    await local.save(legacy("both", { data: new Uint8Array([0]) }));
    await put({ id: "both", name: "both", data: "CQk=", metadata: { id: "both", name: "both", fileName: "both.bin", fileSize: 2, origin: "uploaded", createdAt: 1, updatedAt: 2 } });

    const entries = await source().read();

    expect(entries.map((entry) => entry.id).sort()).toEqual(["both", "local-only"]);
    // The database's copy is the one that was being written while there was a database.
    expect(Array.from((await entries.find((entry) => entry.id === "both")!.load()).data)).toEqual([9, 9]);
    expect(Array.from((await entries.find((entry) => entry.id === "local-only")!.load()).data)).toEqual([4, 5]);
  });

  it("leaves the old records where they are", async () => {
    const { browserLegacySource: source, adoptLegacyBinaryDocuments: run, put, stored } = await fresh();
    await put({ id: "idb-1", name: "basic", data: "AQID", metadata: { id: "idb-1", name: "basic", fileName: "basic.bin", fileSize: 3, origin: "uploaded", createdAt: 1, updatedAt: 2 } });

    expect(await run({ fs, source: source(), kvStorage: kv })).toEqual({ adopted: 1, failed: 0 });

    expect(await stored()).toHaveLength(1);
    expect(fs.statById("idb-1")).not.toBeNull();
  });
});
