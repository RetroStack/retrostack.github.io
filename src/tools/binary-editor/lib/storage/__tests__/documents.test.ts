/**
 * Tests for the binary editor's storage layer against fake-indexeddb.
 *
 * Covers the connection it shares with the character editor (it must never
 * close the handle the opener caches), the legacy-database probe (it must not
 * create what it is looking for), and a reset that touches only its own stores.
 */

import { IDBFactory } from "fake-indexeddb";
import { SHARED_DB_CONFIG, BINARY_EDITOR_STORES, CHARACTER_EDITOR_STORES } from "@/core/lib/storage/keyGenerator";
import { createDocumentFromFile } from "@/tools/binary-editor/lib/types";
import { holdPreviousVersion, openRaw } from "@/core/lib/storage/__tests__/idbTestUtils";

const LEGACY_DB_NAME = "retrostack-binary-editor";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** Reload the storage module (and the opener it shares) against the current origin. */
async function freshStorage() {
  jest.resetModules();
  const storage = await import("@/tools/binary-editor/lib/storage/documents");
  const opening = await import("@/tools/binary-editor/lib/storage/database");
  const database = await import("@/core/lib/storage/database");
  // The legacy migration runs at module load. It is waited for, not given a
  // fixed 50 ms: on a loaded machine that was not enough, and a read that got
  // to the database first found it without its stores.
  await opening.legacyMigration;
  return { ...storage, ...opening, database };
}

async function databaseNames(): Promise<string[]> {
  return (await indexedDB.databases()).map((entry) => entry.name ?? "");
}

/**
 * The shared database, opened the way the app opens it: through the opener,
 * which creates the stores. A bare `indexedDB.open` at the current version
 * creates a database with none, if it is the first to get there.
 */
async function sharedDatabase(): Promise<IDBDatabase> {
  const { openSharedDatabase } = await import("@/core/lib/storage/database");
  const { db } = await openSharedDatabase();
  if (!db) throw new Error("The shared database could not be opened.");
  return db;
}

async function readAll(store: string): Promise<unknown[]> {
  const db = await sharedDatabase();
  return new Promise<unknown[]>((resolve, reject) => {
    const tx = db.transaction([store], "readonly");
    const request = tx.objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function putRaw(store: string, record: object): Promise<void> {
  const db = await openRaw(SHARED_DB_CONFIG.version);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([store], "readwrite");
      tx.objectStore(store).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

function sampleDocument(name = "rom.bin") {
  const bytes = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);
  return createDocumentFromFile(new File([bytes], name), bytes);
}

describe("shared connection", () => {
  it("leaves the opener's cached connection usable after reporting a missing store", async () => {
    // A database already at the current version but without the binary
    // editor's stores: the opener sees no upgrade to run and hands back a
    // connection this module cannot use.
    const stranded = await openRaw(SHARED_DB_CONFIG.version, (db) => {
      db.createObjectStore(CHARACTER_EDITOR_STORES.main, { keyPath: "metadata.id" });
    });
    stranded.close();
    const { saveDocument, database } = await freshStorage();

    await expect(saveDocument(sampleDocument())).rejects.toThrow(/store not found/i);

    // The character editor still needs that connection. It used to be closed
    // behind the opener's back, so every later transaction on it threw.
    const { db } = await database.openSharedDatabase();
    expect(() => db!.transaction([CHARACTER_EDITOR_STORES.main], "readonly")).not.toThrow();
  });
});

/*
 * A database at the current version without the binary editor's store was
 * reported in three console lines on every call, and the error it threw told
 * the user to clear the browser's IndexedDB: the one database every tool's
 * documents are in.
 */
describe("a database without the binary editor's store", () => {
  async function stranded() {
    const db = await openRaw(SHARED_DB_CONFIG.version, (upgrading) => {
      upgrading.createObjectStore(CHARACTER_EDITOR_STORES.main, { keyPath: "metadata.id" });
    });
    db.close();
    return freshStorage();
  }

  it("says what is missing in one console line for the session, with the version and the stores there are", async () => {
    const { saveDocument, openDatabase } = await stranded();
    const logged = jest.mocked(console.error);
    logged.mockClear();

    await expect(saveDocument(sampleDocument())).rejects.toThrow();
    await expect(openDatabase()).rejects.toThrow();
    await expect(openDatabase()).rejects.toThrow();

    expect(logged).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledWith(
      `[binary-editor] the database (v${SHARED_DB_CONFIG.version}) has no "${BINARY_EDITOR_STORES.main}" store; it has:`,
      [CHARACTER_EDITOR_STORES.main],
    );
  });

  it("does not tell the user to clear the browser's database, which holds every tool's work", async () => {
    const { openDatabase } = await stranded();

    const refusal = await openDatabase().then(
      () => "(opened)",
      (error: Error) => error.message,
    );

    expect(refusal).not.toMatch(/clear/i);
    expect(refusal).toBe(
      `Binary editor store not found (DB v${SHARED_DB_CONFIG.version}, stores: ${CHARACTER_EDITOR_STORES.main}). Reload the page; if this keeps happening, report it.`,
    );
  });
});

describe("legacy database migration", () => {
  it("does not create the legacy database while probing for it", async () => {
    await freshStorage();

    expect(await databaseNames()).not.toContain(LEGACY_DB_NAME);
  });

  it("removes an empty legacy database instead of leaving it behind", async () => {
    const empty = await openRaw(1, undefined, LEGACY_DB_NAME);
    empty.close();

    await freshStorage();

    expect(await databaseNames()).not.toContain(LEGACY_DB_NAME);
  });

  it("copies legacy documents into the shared store and then removes the legacy database", async () => {
    const legacy = await openRaw(
      1,
      (db) => {
        db.createObjectStore(BINARY_EDITOR_STORES.main, { keyPath: "id" });
      },
      LEGACY_DB_NAME,
    );
    await new Promise<void>((resolve, reject) => {
      const tx = legacy.transaction([BINARY_EDITOR_STORES.main], "readwrite");
      tx.objectStore(BINARY_EDITOR_STORES.main).put({ id: "legacy-1", name: "Old ROM", data: "", metadata: { updatedAt: "2025-01-01" } });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    legacy.close();

    await freshStorage();

    expect(await readAll(BINARY_EDITOR_STORES.main)).toEqual([
      expect.objectContaining({ id: "legacy-1", name: "Old ROM" }),
    ]);
    expect(await databaseNames()).not.toContain(LEGACY_DB_NAME);
  });
});

describe("legacy timestamps", () => {
  // Earlier builds stored `updatedAt` as an ISO string while every other writer
  // stored epoch milliseconds, so the store's updatedAt index held both key types.
  const ISO = "2025-03-04T05:06:07.000Z";

  it("reads ISO-string timestamps from older records as epoch milliseconds", async () => {
    const storage = await freshStorage();
    // Open through the module first so the upgrade creates the stores putRaw writes to.
    await storage.database.openSharedDatabase();
    const doc = sampleDocument("old.bin");
    await putRaw(BINARY_EDITOR_STORES.main, {
      id: doc.id,
      name: doc.name,
      data: "",
      regions: [],
      bookmarks: [],
      metadata: { ...doc.metadata, createdAt: ISO, updatedAt: ISO },
    });

    const [meta] = await storage.getAllDocumentMetadata();
    expect(meta.updatedAt).toBe(Date.parse(ISO));
    expect(meta.createdAt).toBe(Date.parse(ISO));
    const [serialized] = await storage.getAllSerializedDocuments();
    expect(serialized.metadata.updatedAt).toBe(Date.parse(ISO));
    const loaded = await storage.loadDocument(doc.id);
    expect(loaded?.metadata.updatedAt).toBe(Date.parse(ISO));
    const [listed] = await storage.listDocuments();
    expect(listed.updatedAt).toBe(Date.parse(ISO));
  });

  /*
   * The three listings each read every record and made a document's details
   * out of it in their own lines. What they have to agree on is below.
   */
  it("reads a record the same way in all three listings", async () => {
    const storage = await freshStorage();
    await storage.database.openSharedDatabase();
    const doc = sampleDocument("old.bin");
    // The record's own id and name are the document's; a stale copy inside its metadata is not.
    // No updatedAt, as a record that was never changed has none; no regions or bookmarks either.
    const { updatedAt: _never, ...details } = doc.metadata;
    void _never;
    await putRaw(BINARY_EDITOR_STORES.main, { id: "rec-1", name: "Record's name", data: "AQID", metadata: { ...details, id: "stale", name: "Stale", createdAt: ISO } });
    await putRaw(BINARY_EDITOR_STORES.main, { id: "rec-2", name: "Newer", data: "", regions: [], bookmarks: [], metadata: { ...details, createdAt: ISO, updatedAt: Date.parse(ISO) + 1000 } });

    const metadata = await storage.getAllDocumentMetadata();
    expect(metadata.map((meta) => [meta.id, meta.name, meta.createdAt])).toEqual([
      ["rec-1", "Record's name", Date.parse(ISO)],
      ["rec-2", "Newer", Date.parse(ISO)],
    ]);
    expect(metadata[1].updatedAt).toBe(Date.parse(ISO) + 1000);

    const serialized = await storage.getAllSerializedDocuments();
    expect(serialized.map((item) => item.metadata)).toEqual(metadata.map((meta) => ({ ...meta, updatedAt: expect.any(Number) })));
    expect(serialized[0]).toMatchObject({ binaryData: "AQID", regions: [], bookmarks: [] });

    // Newest first, and a record never updated is dated by when it was made.
    expect(await storage.listDocuments()).toEqual([
      { id: "rec-2", name: "Newer", size: doc.metadata.fileSize, updatedAt: Date.parse(ISO) + 1000 },
      { id: "rec-1", name: "Record's name", size: doc.metadata.fileSize, updatedAt: Date.parse(ISO) },
    ]);
  });

  it("writes updatedAt as epoch milliseconds, so the index no longer mixes key types", async () => {
    const storage = await freshStorage();
    await storage.saveDocument(sampleDocument("new.bin"));

    const [stored] = (await readAll(BINARY_EDITOR_STORES.main)) as Array<{ metadata: { updatedAt: unknown } }>;
    expect(typeof stored.metadata.updatedAt).toBe("number");
  });
});

describe("resetDatabase", () => {
  it("clears only the binary editor's stores, leaving character sets intact", async () => {
    const { saveDocument, resetDatabase } = await freshStorage();
    await saveDocument(sampleDocument());
    await putRaw(CHARACTER_EDITOR_STORES.main, { metadata: { id: "set-1", name: "Keep me" } });
    const reload = jest.fn();

    await resetDatabase(reload);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(await readAll(BINARY_EDITOR_STORES.main)).toHaveLength(0);
    expect(await readAll(CHARACTER_EDITOR_STORES.main)).toHaveLength(1);
  });
});

describe("a document whose stored bytes are damaged", () => {
  it("is refused, not opened as an empty document", async () => {
    // It opened as zero bytes with nothing logged, and the first edit then
    // auto-saved that over the stored bytes for good.
    const { loadDocument, database } = await freshStorage();
    await database.openSharedDatabase();
    await putRaw(BINARY_EDITOR_STORES.main, {
      id: "rom-1",
      name: "kernel",
      data: "this is not base64 !!!",
      metadata: { id: "rom-1", fileName: "kernel.bin", fileSize: 4, createdAt: 1, updatedAt: 1, origin: "uploaded" },
    });
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(loadDocument("rom-1")).rejects.toThrow("This document's data is damaged and cannot be opened.");

    expect(error.mock.calls.flat().join(" ")).toContain("rom-1");
  });
});

describe("a database that will not open", () => {
  it("says why, so a caller can tell a blocked upgrade from a failure", async () => {
    const storage = await freshStorage();
    // Another tab still on the last release: it holds the old version open.
    const blocker = await holdPreviousVersion();

    try {
      await expect(storage.saveDocument(sampleDocument("blocked.bin"))).rejects.toMatchObject({
        name: "StorageInitError",
        reason: "blocked",
      });
    } finally {
      blocker.close();
    }
  });
});

describe("localStorage fallback", () => {
  /**
   * Remove IndexedDB entirely, the way a restricted context does. This is the
   * only condition that may select the fallback: `openSharedDatabase` reports
   * `reason: "unavailable"`, as opposed to "blocked" or "failed", which must
   * keep surfacing as errors.
   */
  function removeIndexedDB() {
    (globalThis as { indexedDB?: IDBFactory }).indexedDB = undefined;
  }

  // "for this session", it said, of documents that are still there the next day.
  it("says once that documents go to localStorage, without calling that temporary", async () => {
    removeIndexedDB();
    const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
    const storage = await freshStorage();

    await storage.saveDocument(sampleDocument("fallback.bin"));
    await storage.saveDocument(sampleDocument("second.bin"));

    const said = warned.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("kept in localStorage"));
    expect(said).toEqual(["[binary-editor] IndexedDB is unavailable; binary documents are kept in localStorage."]);
  });

  it("round-trips a document through localStorage when IndexedDB is absent", async () => {
    removeIndexedDB();
    const storage = await freshStorage();

    const doc = sampleDocument("fallback.bin");
    await storage.saveDocument(doc);

    const loaded = await storage.loadDocument(doc.id);
    expect(loaded).not.toBeNull();
    expect(loaded?.name).toBe(doc.name);
    expect(Array.from(loaded?.data ?? [])).toEqual([0xde, 0xad, 0xbe, 0xef]);
  });

  it("is emptied by the reset, which promises to delete every stored document", async () => {
    removeIndexedDB();
    const storage = await freshStorage();
    const doc = sampleDocument("fallback.bin");
    await storage.saveDocument(doc);
    localStorage.setItem("retrostack-binary-editor-display", "{}");
    const reload = jest.fn();

    await storage.resetDatabase(reload);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(Object.keys(localStorage).filter((key) => key.includes("-ls-"))).toEqual([]);
    // A setting is not a document.
    expect(localStorage.getItem("retrostack-binary-editor-display")).toBe("{}");
  });

  // The snapshots a browser without IndexedDB keeps in localStorage are the user's data as the documents are.
  it("is emptied of its snapshots by the reset as well, and of any a lost index left behind", async () => {
    removeIndexedDB();
    const storage = await freshStorage();
    const snapshots = await import("@/tools/binary-editor/lib/storage/snapshots");
    const doc = sampleDocument("fallback.bin");
    await storage.saveDocument(doc);
    await snapshots.saveSnapshot(snapshots.createBinarySnapshot(doc.id, "Before the patch", new Uint8Array([1, 2, 3])));
    // One the index no longer lists: a reset that went by the index alone would leave it.
    localStorage.setItem("retrostack-binary-editor-ls-snapshot-orphan", "{}");
    localStorage.setItem("retrostack-binary-editor-display", "{}");
    expect(Object.keys(localStorage).filter((key) => key.includes("-ls-snapshot-")).length).toBeGreaterThanOrEqual(3);

    await storage.resetDatabase(jest.fn());

    expect(Object.keys(localStorage).filter((key) => key.includes("-ls-"))).toEqual([]);
    expect(localStorage.getItem("retrostack-binary-editor-display")).toBe("{}");
  });

  it("refuses a document whose stored bytes are damaged, instead of opening it empty", async () => {
    removeIndexedDB();
    const storage = await freshStorage();
    const doc = sampleDocument("damaged.bin");
    await storage.saveDocument(doc);
    const entityKey = `retrostack-binary-editor-ls-entity-${doc.id}`;
    const stored = JSON.parse(localStorage.getItem(entityKey)!);
    localStorage.setItem(entityKey, JSON.stringify({ ...stored, binaryData: "this is not base64 !!!" }));

    await expect(storage.loadDocument(doc.id)).rejects.toThrow("This document's data is damaged and cannot be opened.");
  });

  it("keeps an index it cannot read instead of saving the next document over it", async () => {
    // Every document is found through the index. Unreadable, it read as empty,
    // and the next save wrote an index of one: the others were still stored
    // and could no longer be listed, opened or deleted.
    removeIndexedDB();
    const indexKey = "retrostack-binary-editor-ls-index";
    const unreadable = '[{"id":"rom-1","name":"kernel.bin"},{"id":"rom-2"';
    localStorage.setItem(indexKey, unreadable);
    const storage = await freshStorage();

    const saved = sampleDocument("new.bin");
    await storage.saveDocument(saved);

    expect(localStorage.getItem(`${indexKey}-corrupt`)).toBe(unreadable);
    expect((await storage.listDocuments()).map((doc) => doc.id)).toEqual([saved.id]);
  });

  it("lists and deletes documents through the fallback", async () => {
    removeIndexedDB();
    const storage = await freshStorage();

    const doc = sampleDocument("listed.bin");
    await storage.saveDocument(doc);

    const listed = await storage.listDocuments();
    expect(listed.map((d) => d.id)).toContain(doc.id);

    const metadata = await storage.getAllDocumentMetadata();
    expect(metadata.map((m) => m.id)).toContain(doc.id);

    await storage.deleteDocument(doc.id);
    expect(await storage.loadDocument(doc.id)).toBeNull();
  });

  it("applies metadata updates that are composed over the fallback primitives", async () => {
    removeIndexedDB();
    const storage = await freshStorage();

    const doc = sampleDocument("rename-me.bin");
    await storage.saveDocument(doc);

    // renameDocument -> updateDocumentMetadata -> loadDocument + saveDocument,
    // so it exercises the fallback without needing its own branch.
    await storage.renameDocument(doc.id, "renamed.bin");
    expect((await storage.loadDocument(doc.id))?.name).toBe("renamed.bin");

    await storage.toggleDocumentPinned(doc.id);
    expect((await storage.loadDocument(doc.id))?.metadata.isPinned).toBe(true);

    expect(await storage.documentNameExists("renamed.bin")).toBe(true);
    expect(await storage.documentNameExists("renamed.bin", doc.id)).toBe(false);
  });

  it("keeps using IndexedDB when it is available", async () => {
    const storage = await freshStorage();

    const doc = sampleDocument("indexeddb.bin");
    await storage.saveDocument(doc);

    expect(await storage.loadDocument(doc.id)).not.toBeNull();
    // Nothing should have been written to the fallback's localStorage keys.
    const wroteToLocalStorage = Object.keys(localStorage).some((k) => k.includes("binary-editor-document"));
    expect(wroteToLocalStorage).toBe(false);
  });
});
