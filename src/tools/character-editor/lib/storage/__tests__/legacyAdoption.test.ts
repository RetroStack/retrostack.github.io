/**
 * Character sets saved before they became files.
 *
 * The deployed build keeps sets in the `character-editor-sets` object store
 * (or, where IndexedDB would not open, under a localStorage key). The library
 * now reads the filesystem, so without adoption a returning user's sets are
 * simply gone. These tests build the database the way that build left it and
 * open it with today's code.
 */

import { IDBFactory } from "fake-indexeddb";
import { createMemoryStorage, type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { SHARED_DB_CONFIG } from "@/core/lib/storage/keyGenerator";
import { createDefaultConfig, type SerializedCharacterSet } from "@/core/lib/rom/types";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import {
  CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
  CHARACTER_EDITOR_STORAGE_KEY_FALLBACK,
  CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION,
} from "../keys";
import { bytesToBase64 } from "../vfsMapping";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";

/**
 * Seeding the hundred-odd bundled sets has its own tests and costs seconds a
 * run, so it is switched off here except where the order of the two matters.
 */
type Seed = (fs: FileSystem) => Promise<unknown>;
const mockNoSeed: Seed = async () => ({ written: 0, updated: 0, unchanged: 0, blocked: [] });
let mockSeed: Seed = mockNoSeed;
jest.mock("../seedCharacterSets", () => ({
  ...jest.requireActual("../seedCharacterSets"),
  seedCharacterSets: (fs: FileSystem) => mockSeed(fs),
}));

// Every test loads the storage modules afresh against its own database, which
// is slow enough under a full parallel run to need more than the default.
jest.setTimeout(20_000);

const SETS_STORE = "character-editor-sets";
const SNAPSHOTS_STORE = "character-editor-snapshots";

function legacySet(id: string, name: string, overrides: Record<string, unknown> = {}): SerializedCharacterSet {
  return {
    metadata: {
      id,
      name,
      description: "",
      source: "yourself",
      manufacturer: "",
      system: "",
      chip: "",
      locale: "",
      createdAt: 1,
      updatedAt: 2,
      isBuiltIn: false,
      ...overrides,
    },
    config: { ...createDefaultConfig(), width: 8, height: 8 },
    binaryData: bytesToBase64(new Uint8Array(16).fill(id.length)),
  } as SerializedCharacterSet;
}

const snapshot = (id: string, characterSetId: string) => ({
  id,
  characterSetId,
  name: `Snapshot ${id}`,
  createdAt: 10,
  binaryData: "AAAA",
  config: createDefaultConfig(),
  characterCount: 2,
});

/** Build the shared database as an earlier release left it, then close it. */
async function seedLegacyDatabase(
  version: number,
  sets: SerializedCharacterSet[],
  snapshots: ReturnType<typeof snapshot>[] = [],
): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(SHARED_DB_CONFIG.name, version);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(SETS_STORE, { keyPath: "metadata.id" });
      store.createIndex("by-name", "metadata.name", { unique: false });
      const snaps = request.result.createObjectStore(SNAPSHOTS_STORE, { keyPath: "id" });
      snaps.createIndex("by-character-set", "characterSetId", { unique: false });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([SETS_STORE, SNAPSHOTS_STORE], "readwrite");
    for (const set of sets) transaction.objectStore(SETS_STORE).put(set);
    for (const entry of snapshots) transaction.objectStore(SNAPSHOTS_STORE).put(entry);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

/** Today's code against whatever the test seeded: fresh modules, one filesystem, one localStorage. */
async function openLibrary(kvStorage: IKeyValueStorage, fs?: FileSystem) {
  jest.resetModules();
  const { VfsCharacterSetStorage } = await import("../vfsCharacterSetStorage");
  const { browserLegacySource } = await import("../legacyAdoption");
  const snapshots = await import("../snapshots");
  const filesystem =
    fs ?? (await createMemoryFileSystem());
  const storage = new VfsCharacterSetStorage(filesystem, { source: browserLegacySource(kvStorage), kvStorage });
  return { storage, fs: filesystem, snapshots };
}

/** The user's own sets, whether or not a test seeded the bundled ones beside them. */
const names = async (storage: { getAll(): Promise<SerializedCharacterSet[]> }) =>
  (await storage.getAll())
    .filter((set) => !set.metadata.isBuiltIn)
    .map((set) => set.metadata.name)
    .sort();

describe("adopting character sets saved by an earlier release", () => {
  let kvStorage: IKeyValueStorage;
  let warn: jest.SpyInstance;
  let error: jest.SpyInstance;

  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    mockSeed = mockNoSeed;
    kvStorage = createMemoryStorage();
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    error = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
    error.mockRestore();
  });

  it.each([6, 9])("lists a set saved under database version %i, with its pin, tags and notes", async (version) => {
    await seedLegacyDatabase(version, [
      legacySet("old-1", "My PET", {
        isPinned: true,
        tags: ["wip"],
        notes: [{ id: "n1", text: "row 3 is off", createdAt: 3, updatedAt: 3 }],
        manufacturer: "Commodore",
      }),
      legacySet("builtin-c64", "C64", { isBuiltIn: true }),
    ]);

    const { storage } = await openLibrary(kvStorage);
    await storage.seedProvidedContent();

    const sets = await storage.getAll();
    const mine = sets.find((set) => set.metadata.name === "My PET");
    expect(mine?.metadata).toMatchObject({ isPinned: true, tags: ["wip"], manufacturer: "Commodore", isBuiltIn: false });
    expect(mine?.binaryData).toBe(legacySet("old-1", "My PET").binaryData);
    expect((await storage.getNotes(mine!.metadata.id)).map((note) => note.text)).toEqual(["row 3 is off"]);
    // The old build's copy of a bundled set is not the user's: bundled sets are seeded, not adopted.
    expect(sets.filter((set) => set.metadata.name === "C64" && !set.metadata.isBuiltIn)).toEqual([]);
  });

  it("still opens an adopted set by the id the earlier release gave it", async () => {
    // Bookmarks, links in notes and the binary editor's "open in character
    // editor" all carry that id. The set is a file with a new one now.
    await seedLegacyDatabase(9, [legacySet("old-1", "My PET")]);
    const { storage } = await openLibrary(kvStorage);
    await storage.seedProvidedContent();
    const adopted = (await storage.getAll()).find((entry) => entry.metadata.name === "My PET")!;

    const opened = await storage.getById("old-1");

    expect(opened?.metadata.name).toBe("My PET");
    expect(opened?.metadata.id).toBe(adopted.metadata.id);
    expect(opened?.metadata.id).not.toBe("old-1");
    // An id that was never anyone's still names nothing.
    expect(await storage.getById("old-2")).toBeNull();
  });

  it("does not answer for an adopted set the user has since deleted", async () => {
    await seedLegacyDatabase(9, [legacySet("old-1", "My PET")]);
    const { storage } = await openLibrary(kvStorage);
    await storage.seedProvidedContent();
    const adopted = (await storage.getAll()).find((entry) => entry.metadata.name === "My PET")!;
    await storage.delete(adopted.metadata.id);

    expect(await storage.getById("old-1")).toBeNull();
  });

  it("brings the set's snapshots and its unsaved autosave along, under the new id", async () => {
    await seedLegacyDatabase(9, [legacySet("old-1", "My PET")], [snapshot("s1", "old-1"), snapshot("s2", "old-1"), snapshot("s3", "other")]);
    kvStorage.setItem(
      CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
      JSON.stringify({ characterSetId: "old-1", binaryData: "AAAA", config: createDefaultConfig(), selectedIndex: 0, timestamp: 5, isDirty: true }),
    );

    const { storage, snapshots } = await openLibrary(kvStorage);
    await storage.seedProvidedContent();

    const mine = (await storage.getAll()).find((set) => set.metadata.name === "My PET");
    const newId = mine!.metadata.id;
    expect(newId).not.toBe("old-1");
    expect((await snapshots.getSnapshotsForCharacterSet(newId)).map((entry) => entry.id).sort()).toEqual(["s1", "s2"]);
    expect(await snapshots.getSnapshotsForCharacterSet("other")).toHaveLength(1);
    expect(JSON.parse(kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE)!)).toMatchObject({
      characterSetId: newId,
      entityId: newId,
      isDirty: true,
    });
  });

  it("adopts sets the old build kept in localStorage because IndexedDB would not open", async () => {
    kvStorage.setItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK, JSON.stringify([legacySet("ls-1", "From localStorage")]));

    const { storage } = await openLibrary(kvStorage);
    await storage.seedProvidedContent();

    expect(await names(storage)).toEqual(["From localStorage"]);
  });

  /*
   * A browser with no IndexedDB has a file store for the visit. The old build
   * kept its sets in localStorage in such a browser, so these are exactly the
   * sets that are adopted into it, and the copies are gone when the tab closes.
   * A record of the adoption left in localStorage would say they had been
   * brought across for good: the next visit would skip them, and the user's
   * sets would never be shown again.
   */
  describe("into a store that lasts only the visit", () => {
    const stored = [legacySet("ls-1", "From localStorage"), legacySet("ls-2", "Another")];
    const visit = async () => openLibrary(kvStorage, await createMemoryFileSystem({ persistent: false }));

    beforeEach(() => {
      kvStorage.setItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK, JSON.stringify(stored));
      kvStorage.setItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE, JSON.stringify({ characterSetId: "ls-1", entityId: "ls-1", isDirty: true }));
    });

    it("brings the sets across on every visit, and records nowhere that it did", async () => {
      const first = await visit();
      await first.storage.seedProvidedContent();
      expect(await names(first.storage)).toEqual(["Another", "From localStorage"]);
      expect(kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION)).toBeNull();

      const second = await visit();
      await second.storage.seedProvidedContent();
      expect(await names(second.storage)).toEqual(["Another", "From localStorage"]);
    });

    it("brings them across once in a visit, however often the library loads", async () => {
      const { storage } = await visit();

      await storage.seedProvidedContent();
      await storage.seedProvidedContent();

      expect(await names(storage)).toEqual(["Another", "From localStorage"]);
    });

    it("does not bring back within the visit a set the user deleted in it", async () => {
      const { storage } = await visit();
      await storage.seedProvidedContent();
      const gone = (await storage.getAll()).find((set) => set.metadata.name === "Another")!;

      await storage.delete(gone.metadata.id);
      await storage.seedProvidedContent();

      expect(await names(storage)).toEqual(["From localStorage"]);
    });

    it("still opens a set by the id the earlier release gave it", async () => {
      const { storage } = await visit();
      await storage.seedProvidedContent();

      expect((await storage.getById("ls-1"))?.metadata.name).toBe("From localStorage");
    });

    // The id a set is given here is this visit's alone. Pointed at it, the unsaved session would be lost
    // to every later visit; left as it is, it is still there on the day the database is.
    it("leaves an unsaved session keyed as the earlier release left it", async () => {
      const { storage } = await visit();

      await storage.seedProvidedContent();

      expect(JSON.parse(kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE)!)).toEqual({ characterSetId: "ls-1", entityId: "ls-1", isDirty: true });
    });

    it("adopts them for good on the visit that has the database", async () => {
      const first = await visit();
      await first.storage.seedProvidedContent();

      const lasting = await openLibrary(kvStorage);
      await lasting.storage.seedProvidedContent();

      expect(await names(lasting.storage)).toEqual(["Another", "From localStorage"]);
      expect(JSON.parse(kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION)!)).toMatchObject({ complete: true });
    });
  });

  it("leaves the old records where they were", async () => {
    await seedLegacyDatabase(9, [legacySet("old-1", "My PET")]);
    kvStorage.setItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK, JSON.stringify([legacySet("ls-1", "From localStorage")]));

    const { storage } = await openLibrary(kvStorage);
    await storage.seedProvidedContent();

    const { browserLegacySource } = await import("../legacyAdoption");
    const still = (await browserLegacySource(kvStorage).readSets()) as SerializedCharacterSet[];
    expect(still.map((set) => set.metadata.id).sort()).toEqual(["ls-1", "old-1"]);
  });

  it("adopts nothing the second time, and does not bring back a set the user then deleted", async () => {
    await seedLegacyDatabase(9, [legacySet("old-1", "My PET"), legacySet("old-2", "My C64")]);
    const first = await openLibrary(kvStorage);
    await first.storage.seedProvidedContent();
    const pet = (await first.storage.getAll()).find((set) => set.metadata.name === "My PET")!;
    await first.storage.delete(pet.metadata.id);

    const second = await openLibrary(kvStorage, first.fs);
    await second.storage.seedProvidedContent();

    expect(await names(second.storage)).toEqual(["My C64"]);
  });

  it("gives an adopted set a free name when the library already has that name", async () => {
    await seedLegacyDatabase(9, [legacySet("old-1", "PET")]);
    const { storage } = await openLibrary(kvStorage);
    await storage.save(legacySet("", "pet"));

    await storage.seedProvidedContent();

    expect(await names(storage)).toEqual(["PET (2)", "pet"]);
  });

  it("never takes a bundled set's name: the bundled sets are seeded first, and the adopted one gets the counter", async () => {
    const actual = jest.requireActual("../seedCharacterSets") as { seedCharacterSets: Seed };
    mockSeed = (fs) => actual.seedCharacterSets(fs);
    const probe = await openLibrary(kvStorage);
    await probe.storage.seedProvidedContent();
    const bundled = (await probe.storage.getAll()).find((set) => set.metadata.isBuiltIn)!.metadata.name;

    globalThis.indexedDB = new IDBFactory();
    await seedLegacyDatabase(9, [legacySet("old-1", bundled)]);
    const { storage } = await openLibrary(createMemoryStorage());
    await storage.seedProvidedContent();

    const sameName = (await storage.getAll()).filter((set) => set.metadata.name.startsWith(bundled));
    expect(sameName.find((set) => set.metadata.name === bundled)?.metadata.isBuiltIn).toBe(true);
    expect(await names(storage)).toEqual([`${bundled} (2)`]);
  }, 60_000);

  it("finishes an interrupted run without adopting anything twice", async () => {
    await seedLegacyDatabase(9, [legacySet("old-1", "A"), legacySet("old-2", "B"), legacySet("old-3", "C")]);
    const first = await openLibrary(kvStorage);
    const realSave = first.storage.save.bind(first.storage);
    let calls = 0;
    first.storage.save = async (entity) => {
      calls += 1;
      if (calls === 2) throw new Error("The browser's storage is full.");
      return realSave(entity);
    };

    await first.storage.seedProvidedContent();
    expect(await names(first.storage)).toEqual(["A", "C"]);
    expect(JSON.parse(kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION)!).complete).toBe(false);

    const second = await openLibrary(kvStorage, first.fs);
    await second.storage.seedProvidedContent();

    expect(await names(second.storage)).toEqual(["A", "B", "C"]);
    expect(JSON.parse(kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION)!).complete).toBe(true);
  });

  it("adopts each set once when two tabs open at the same moment", async () => {
    await seedLegacyDatabase(9, [legacySet("old-1", "A"), legacySet("old-2", "B")]);
    const tabA = await openLibrary(kvStorage);
    const { VfsCharacterSetStorage } = await import("../vfsCharacterSetStorage");
    const { browserLegacySource } = await import("../legacyAdoption");
    const tabB = new VfsCharacterSetStorage(tabA.fs, { source: browserLegacySource(kvStorage), kvStorage });

    await Promise.all([tabA.storage.seedProvidedContent(), tabB.seedProvidedContent()]);

    expect(await names(tabA.storage)).toEqual(["A", "B"]);
  });

  it("adopts nothing when it cannot record what it adopted, rather than adopting again on every load", async () => {
    await seedLegacyDatabase(9, [legacySet("old-1", "A")]);
    const readOnly: IKeyValueStorage = {
      getItem: (key) => kvStorage.getItem(key),
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {},
    };

    const { storage } = await openLibrary(readOnly);
    await storage.seedProvidedContent();

    expect(await names(storage)).toEqual([]);
    expect(warn).toHaveBeenCalled();
  });

  it("skips a record it cannot read as a character set, and still adopts the rest", async () => {
    await seedLegacyDatabase(9, [legacySet("old-1", "Good"), { metadata: { id: "bad" } } as unknown as SerializedCharacterSet]);

    const { storage } = await openLibrary(kvStorage);
    await storage.seedProvidedContent();

    expect(await names(storage)).toEqual(["Good"]);
    expect(JSON.parse(kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION)!).complete).toBe(true);
  });
});
