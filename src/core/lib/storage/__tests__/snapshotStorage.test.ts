/**
 * The snapshot store factories: the contract, and what a store does where
 * there is no database, no store in it, or no index on the store.
 */
import { describeSnapshotStorage } from "./snapshotConformance";
import { createIndexedDBSnapshotStorage, createMemorySnapshotStorage } from "../snapshotStorage";
import type { SnapshotBase } from "../snapshotInterfaces";

interface NoteSnapshot extends SnapshotBase {
  noteId: string;
  text: string;
}

let nextId = 0;
const make = (noteId: string, name: string, createdAt: number): NoteSnapshot => ({ id: `snapshot-${nextId++}`, noteId, name, createdAt, text: "…" });
const config = { getEntityId: (snapshot: NoteSnapshot) => snapshot.noteId, entityNoun: "note" };

/** A database of its own, with the store and, unless told otherwise, the index. */
function database(name: string, shape: { store?: boolean; index?: boolean } = {}): () => Promise<IDBDatabase> {
  let opened: Promise<IDBDatabase> | null = null;
  return () =>
    (opened ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        if (shape.store === false) return;
        const store = request.result.createObjectStore("snapshots", { keyPath: "id" });
        if (shape.index !== false) store.createIndex("by-note", "noteId");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));
}

const indexedDb = (openDatabase: () => Promise<IDBDatabase | null>) =>
  createIndexedDBSnapshotStorage<NoteSnapshot>({ ...config, storeName: "snapshots", indexName: "by-note", openDatabase });

describeSnapshotStorage("a snapshot store in IndexedDB", { storage: indexedDb(database("snapshot-factory")), make, entityNoun: "note" });

describeSnapshotStorage("a snapshot store in memory", { storage: createMemorySnapshotStorage<NoteSnapshot>(config), make, entityNoun: "note" });

describe("a snapshot store with its own limit", () => {
  it("refuses the snapshot after its limit, in memory and in the database", async () => {
    for (const storage of [
      createMemorySnapshotStorage<NoteSnapshot>({ ...config, maxSnapshots: 2 }),
      createIndexedDBSnapshotStorage<NoteSnapshot>({ ...config, maxSnapshots: 2, storeName: "snapshots", indexName: "by-note", openDatabase: database("snapshot-factory-limit") }),
    ]) {
      expect(storage.getMaxSnapshots()).toBe(2);
      await storage.save(make("n", "One", 1));
      await storage.save(make("n", "Two", 2));

      await expect(storage.save(make("n", "Three", 3))).rejects.toThrow("Maximum of 2 snapshots per note. Delete an existing snapshot first.");
    }
  });
});

/*
 * A tool whose documents go to another store where the browser has no
 * database keeps its snapshots beside them: with nowhere else to go a save
 * was refused with "Please refresh the page", which a refresh cannot fix.
 */
describe("a snapshot store with somewhere else to go", () => {
  const elsewhere = createMemorySnapshotStorage<NoteSnapshot>(config);
  const routed = (fallback: () => Promise<typeof elsewhere | null>) =>
    createIndexedDBSnapshotStorage<NoteSnapshot>({ ...config, storeName: "snapshots", indexName: "by-note", openDatabase: async () => null, fallback });

  describeSnapshotStorage("holds to the contract through the other store", { storage: routed(async () => elsewhere), make, entityNoun: "note" });

  it("keeps everything in the other store, and nothing in a database it does not have", async () => {
    const storage = routed(async () => elsewhere);
    const snapshot = make("routed", "Kept elsewhere", 1);

    await storage.save(snapshot);

    expect(await elsewhere.getById(snapshot.id)).toEqual(snapshot);
    expect(await storage.getForEntity("routed")).toEqual([snapshot]);
    expect(await storage.getCount("routed")).toBe(1);
  });

  it("stays with the database where the other store is not offered", async () => {
    const storage = createIndexedDBSnapshotStorage<NoteSnapshot>({
      ...config,
      storeName: "snapshots",
      indexName: "by-note",
      openDatabase: database("snapshot-factory-no-fallback"),
      fallback: async () => null,
    });
    const snapshot = make("stays", "In the database", 1);

    await storage.save(snapshot);

    expect(await storage.getById(snapshot.id)).toEqual(snapshot);
    expect(await elsewhere.getById(snapshot.id)).toBeNull();
  });
});

describe("a snapshot store without a database", () => {
  const storage = indexedDb(async () => null);

  it("reads as empty, so the editor opens without its snapshots", async () => {
    expect(await storage.getForEntity("n")).toEqual([]);
    expect(await storage.getById("x")).toBeNull();
    expect(await storage.getCount("n")).toBe(0);
    expect(await storage.isAtCapacity("n")).toBe(false);
    await expect(storage.deleteAllForEntity("n")).resolves.toBeUndefined();
  });

  it("says so on every write, where one store used to do nothing and report success", async () => {
    const unavailable = "Snapshots not available. Please refresh the page.";

    await expect(storage.save(make("n", "One", 1))).rejects.toThrow(unavailable);
    await expect(storage.delete("x")).rejects.toThrow(unavailable);
    await expect(storage.rename("x", "New")).rejects.toThrow(unavailable);
  });
});

describe("a snapshot store whose database has no such store", () => {
  const storage = indexedDb(database("snapshot-factory-no-store", { store: false }));

  it("reads as empty, and says the store is missing on a write", async () => {
    const missing = "Snapshots store not available. Please refresh the page.";

    expect(await storage.getForEntity("n")).toEqual([]);
    expect(await storage.getById("x")).toBeNull();
    await expect(storage.save(make("n", "One", 1))).rejects.toThrow(missing);
    await expect(storage.delete("x")).rejects.toThrow(missing);
    await expect(storage.rename("x", "New")).rejects.toThrow(missing);
  });
});

describe("a snapshot store left without its index by an older schema", () => {
  it("still lists an entity's snapshots, by looking through all of them", async () => {
    const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
    const storage = indexedDb(database("snapshot-factory-no-index", { index: false }));
    await storage.save(make("mine", "Old", 1));
    await storage.save(make("mine", "New", 2));
    await storage.save(make("theirs", "Other", 3));

    expect((await storage.getForEntity("mine")).map((snapshot) => snapshot.name)).toEqual(["New", "Old"]);
    expect((await storage.getForEntity("theirs")).map((snapshot) => snapshot.name)).toEqual(["Other"]);

    // Said once: every card in a library asks, and each used to say it again.
    expect(warned).toHaveBeenCalledTimes(1);
    expect(warned).toHaveBeenCalledWith("[storage] the snapshots store has no 'by-note' index; listing by reading every snapshot");
    warned.mockRestore();
  });
});
