import { createLocalStorageWrapper, createMemoryStorage } from "@/core/lib/storage/interfaces";
import { closeSharedDatabase, openSharedDatabase, resetSharedDatabase } from "@/core/lib/storage/database";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import { VfsError } from "@/core/vfs/lib/errors";
import type { LegacySongSource } from "../legacyAdoption";
import { createSong, DEFAULT_MASTER } from "@/tools/chiptune/lib/model/defaults";
import { addTrack } from "@/tools/chiptune/lib/model/reducers";
import { ChiptuneStorage, resetDatabase } from "../storage";
import { chipsKeyFor, fromSerializedSong, toSerializedSong, type SerializedSong } from "../interfaces";
import { createMemorySnapshotStorage, createSongSnapshot, restoreSongSnapshot } from "../snapshots";
import {
  CHIPTUNE_SNAPSHOTS_STORE,
  CHIPTUNE_STORAGE_KEY_AUTOSAVE,
  CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION,
  CHIPTUNE_STORAGE_KEY_FALLBACK,
  CHIPTUNE_STORAGE_KEY_VFS_ADOPTION,
  CHIPTUNE_STORE_NAME,
} from "../keys";
import { corruptKeyFor } from "@/core/lib/storage/storedJson";
import { seedBuiltinSongs } from "@/tools/chiptune/lib/content/seed";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";

function song(name: string, chips: Array<"ay" | "sid"> = ["ay"]): SerializedSong {
  let value = createSong(name);
  for (const chip of chips) value = addTrack(value, chip).song;
  return toSerializedSong(value);
}

/** No songs of an earlier release: each test's library is what the test saved. */
const NOTHING_SAVED_BEFORE: LegacySongSource = { read: async () => [] };

/** A library of its own, in a file store of its own. */
async function freshStorage(): Promise<ChiptuneStorage> {
  const fs = await createMemoryFileSystem();
  const storage = new ChiptuneStorage(createMemoryStorage(), { fileSystem: async () => fs, legacySource: NOTHING_SAVED_BEFORE });
  await storage.initialize();
  return storage;
}

afterEach(() => {
  closeSharedDatabase();
});

describe("keys", () => {
  it("derives store names from the single schema authority", () => {
    expect(CHIPTUNE_STORE_NAME).toBe("chiptune-songs");
    expect(CHIPTUNE_SNAPSHOTS_STORE).toBe("chiptune-snapshots");
  });

  it("follows the retrostack-<tool>-<setting> naming convention", () => {
    expect(CHIPTUNE_STORAGE_KEY_AUTOSAVE).toBe("retrostack-chiptune-autosave");
  });
});

describe("chipsKeyFor", () => {
  it("names the single chip a song uses", () => {
    expect(chipsKeyFor(song("A", ["ay"]))).toBe("ay");
    expect(chipsKeyFor(song("B", ["sid"]))).toBe("sid");
  });

  it("joins and sorts multiple chips so the key is stable", () => {
    expect(chipsKeyFor(song("C", ["sid", "ay"]))).toBe("ay+sid");
    expect(chipsKeyFor(song("D", ["ay", "sid"]))).toBe("ay+sid");
  });

  it("deduplicates repeated chips", () => {
    expect(chipsKeyFor(song("E", ["ay", "ay", "ay"]))).toBe("ay");
  });

  it("is empty for a song with no tracks", () => {
    expect(chipsKeyFor(createSong("Empty"))).toBe("");
  });
});

describe("fromSerializedSong — records older than the fields they lack", () => {
  /**
   * A song stored before a field existed comes back without it. This is not
   * hypothetical: the built-ins seeded at `BUILTIN_SONGS_VERSION` 2 predate the
   * chord track, and the seeder had no reason to replace them, so `chords` was
   * `undefined` on every library that had opened the tool before that release.
   * Spreading it threw during render and the error boundary swallowed the
   * editor.
   */
  function stored(missing: string[]): SerializedSong {
    const value = toSerializedSong(createSong("Old")) as unknown as Record<string, unknown>;
    for (const field of missing) delete value[field];
    return value as unknown as SerializedSong;
  }

  it("gives an absent chord track an empty list rather than undefined", () => {
    const loaded = fromSerializedSong(stored(["chords"]));

    expect(loaded.chords).toEqual([]);
    // The operation that used to throw.
    expect(() => [...loaded.chords]).not.toThrow();
  });

  it("defaults every collection a caller iterates", () => {
    const loaded = fromSerializedSong(stored(["chords", "sections", "tracks", "patterns", "instruments"]));

    expect(loaded.sections).toEqual([]);
    expect(loaded.tracks).toEqual([]);
    expect(loaded.patterns).toEqual({});
    expect(loaded.instruments).toEqual({});
  });

  it("gives the renderer a master bus to read a volume off", () => {
    expect(fromSerializedSong(stored(["master"])).master).toEqual(DEFAULT_MASTER);
  });

  it("reads an absent key as no key rather than inventing one", () => {
    expect(fromSerializedSong(stored(["key"])).key).toBeNull();
  });

  it("keeps a deliberate null key null", () => {
    const value = toSerializedSong(createSong("No key"));
    value.key = null;

    expect(fromSerializedSong(value).key).toBeNull();
  });

  it("leaves a complete song exactly as stored", () => {
    const value = toSerializedSong(addTrack(createSong("Whole"), "ay").song);

    expect(fromSerializedSong(value)).toEqual({
      schemaVersion: value.schemaVersion,
      metadata: value.metadata,
      tempo: value.tempo,
      lengthBars: value.lengthBars,
      key: value.key,
      chords: value.chords,
      sections: value.sections,
      tracks: value.tracks,
      patterns: value.patterns,
      instruments: value.instruments,
      master: value.master,
    });
  });
});

/*
 * Songs are files. The library reads and writes the file store, where Files
 * shows a song and a song file put there is in the library. What an earlier
 * release kept in the shared database's own store is brought across on the
 * first read, and that store is not written any more.
 */
describe("ChiptuneStorage — songs are files", () => {
  const stores = async () => {
    const { db } = await openSharedDatabase();
    return {
      put: (record: unknown) =>
        new Promise<void>((resolve, reject) => {
          const transaction = db!.transaction([CHIPTUNE_STORE_NAME], "readwrite");
          transaction.objectStore(CHIPTUNE_STORE_NAME).put(record);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
        }),
      all: () =>
        new Promise<SerializedSong[]>((resolve, reject) => {
          const request = db!.transaction([CHIPTUNE_STORE_NAME], "readonly").objectStore(CHIPTUNE_STORE_NAME).getAll();
          request.onsuccess = () => resolve(request.result as SerializedSong[]);
          request.onerror = () => reject(request.error);
        }),
    };
  };

  beforeEach(async () => {
    await resetSharedDatabase();
  });
  afterEach(async () => {
    closeSharedDatabase();
    await resetSharedDatabase();
  });

  it("saves a song as a file in the Songs folder, under the song's id, and writes the old store no more", async () => {
    const fs = await createMemoryFileSystem();
    const storage = new ChiptuneStorage(createMemoryStorage(), { fileSystem: async () => fs });
    const saved = song("Neon Arcade");

    const id = await storage.save(saved);

    expect(storage.backend).toBe("indexeddb");
    expect(fs.stat("/Songs/Neon Arcade.rsong.json")).toMatchObject({ id, typeId: "song", toolId: "chiptune" });
    expect(await (await stores()).all()).toEqual([]);
  });

  it("lists a song file that was put into Files", async () => {
    const fs = await createMemoryFileSystem();
    const storage = new ChiptuneStorage(createMemoryStorage(), { fileSystem: async () => fs });
    const uploaded = await fs.writeFile("/Songs/from a friend.rsong.json", { encoding: "json", data: JSON.parse(JSON.stringify(fromSerializedSong(song("Inner")))) }, { createParents: true, typeId: "song" });

    const listed = await storage.getAll();

    expect(listed.map((entry) => [entry.metadata.id, entry.metadata.name])).toEqual([[uploaded.id, "from a friend"]]);
    expect((await storage.getById(uploaded.id))?.tracks).toHaveLength(1);
  });

  it("has a returning user's songs in the library the first time it is listed, under the ids they had", async () => {
    const { put, all } = await stores();
    const old = song("Three months of work", ["ay", "sid"]);
    await put({ ...old, metadata: { ...old.metadata, isPinned: true } });
    const fs = await createMemoryFileSystem();
    const kv = createMemoryStorage();

    const listed = await new ChiptuneStorage(kv, { fileSystem: async () => fs }).getAll();

    expect(listed.map((entry) => [entry.metadata.id, entry.metadata.name, entry.metadata.isPinned, entry.chipsKey])).toEqual([[old.metadata.id, "Three months of work", true, "ay+sid"]]);
    expect(fs.statById(old.metadata.id)).toMatchObject({ kind: "file", typeId: "song" });
    // The old record is where it was.
    expect(await all()).toHaveLength(1);
  });

  it("brings them across once: a song deleted since stays deleted on the next visit", async () => {
    const { put } = await stores();
    const old = song("Deleted later");
    await put(old);
    const fs = await createMemoryFileSystem();
    const kv = createMemoryStorage();
    const first = new ChiptuneStorage(kv, { fileSystem: async () => fs });
    expect(await first.count()).toBe(1);

    await first.delete(old.metadata.id);

    expect(await new ChiptuneStorage(kv, { fileSystem: async () => fs }).getAll()).toEqual([]);
  });

  it("pins the song's file, where Files shows it, and says which it is now", async () => {
    const fs = await createMemoryFileSystem();
    const storage = new ChiptuneStorage(createMemoryStorage(), { fileSystem: async () => fs, legacySource: NOTHING_SAVED_BEFORE });
    const id = await storage.save(song("Pinned"));

    expect(await storage.togglePinned(id)).toBe(true);
    expect(fs.statById(id)!.isPinned).toBe(true);
    expect(await storage.togglePinned(id)).toBe(false);
    expect(fs.statById(id)!.isPinned).toBe(false);
  });

  it("reports a file store another tab holds at an older version as the blocked open the library names", async () => {
    const storage = new ChiptuneStorage(createMemoryStorage(), {
      fileSystem: async () => {
        throw new VfsError("BLOCKED", "Another tab is using an older version of the file store.");
      },
    });

    await expect(storage.initialize()).rejects.toMatchObject({ name: "StorageInitError", reason: "blocked" });
    // And a failed open is not kept: the next try opens again.
    await expect(storage.initialize()).rejects.toMatchObject({ reason: "blocked" });
  });
});

describe("ChiptuneStorage — round trip", () => {
  it("is the durable store when IndexedDB is available", async () => {
    const storage = await freshStorage();

    expect(storage.backend).toBe("indexeddb");
  });

  it("saves and reads a song back", async () => {
    const storage = await freshStorage();
    const saved = song("Neon Arcade", ["ay", "sid"]);

    const id = await storage.save(saved);
    const loaded = await storage.getById(id);

    expect(loaded?.metadata.name).toBe("Neon Arcade");
    expect(loaded?.tracks).toHaveLength(2);
  });

  it("returns null for an unknown id", async () => {
    const storage = await freshStorage();

    expect(await storage.getById("nope")).toBeNull();
  });

  it("recomputes the chip index on save, rather than trusting the record", async () => {
    const storage = await freshStorage();
    const stale = { ...song("Stale", ["sid"]), chipsKey: "wrong" };

    const id = await storage.save(stale);

    expect((await storage.getById(id))?.chipsKey).toBe("sid");
  });

  it("overwrites an existing song rather than duplicating it", async () => {
    const storage = await freshStorage();
    const original = song("Draft");
    await storage.save(original);

    await storage.save({ ...original, metadata: { ...original.metadata, name: "Final" } });

    expect(await storage.count()).toBe(1);
    expect((await storage.getAll())[0].metadata.name).toBe("Final");
  });

  it("deletes a song", async () => {
    const storage = await freshStorage();
    const id = await storage.save(song("Doomed"));

    await storage.delete(id);

    expect(await storage.getById(id)).toBeNull();
    expect(await storage.isEmpty()).toBe(true);
  });

  it("clears every song", async () => {
    const storage = await freshStorage();
    await storage.save(song("One"));
    await storage.save(song("Two"));

    await storage.clear();

    expect(await storage.count()).toBe(0);
  });
});

describe("ChiptuneStorage — ordering and pinning", () => {
  it("lists pinned songs first, then most recently updated", async () => {
    const storage = await freshStorage();
    const old = song("Old");
    old.metadata.updatedAt = 1000;
    const recent = song("Recent");
    recent.metadata.updatedAt = 2000;
    const pinned = song("Pinned");
    pinned.metadata.updatedAt = 500;
    pinned.metadata.isPinned = true;

    await storage.save(old);
    await storage.save(recent);
    await storage.save(pinned);

    expect((await storage.getAll()).map((entry) => entry.metadata.name)).toEqual(["Pinned", "Recent", "Old"]);
  });

  it("toggles pinning and reports the new state", async () => {
    const storage = await freshStorage();
    const id = await storage.save(song("Toggle"));

    expect(await storage.togglePinned(id)).toBe(true);
    expect((await storage.getById(id))?.metadata.isPinned).toBe(true);
    expect(await storage.togglePinned(id)).toBe(false);
  });

  it("returns false when pinning an unknown song", async () => {
    const storage = await freshStorage();

    expect(await storage.togglePinned("nope")).toBe(false);
  });
});

describe("ChiptuneStorage — saveAs", () => {
  it("copies a song under a new id and name", async () => {
    const storage = await freshStorage();
    const original = song("Original", ["sid"]);
    await storage.save(original);

    const copyId = await storage.saveAs(original, "Copy");
    const copy = await storage.getById(copyId);

    expect(copyId).not.toBe(original.metadata.id);
    expect(copy?.metadata.name).toBe("Copy");
    expect(copy?.tracks).toHaveLength(1);
    expect(await storage.count()).toBe(2);
  });

  it("makes a copy of a built-in editable and unpinned", async () => {
    const storage = await freshStorage();
    const builtIn = song("Demo");
    builtIn.metadata.isBuiltIn = true;
    builtIn.metadata.isPinned = true;

    const copy = await storage.getById(await storage.saveAs(builtIn, "My Demo"));

    expect(copy?.metadata.isBuiltIn).toBe(false);
    // Not pinned: the file's own flag, which a song that is not pinned does not carry.
    expect(copy?.metadata.isPinned ?? false).toBe(false);
  });
});

describe("ChiptuneStorage — queries", () => {
  it("detects duplicate names case-insensitively, excluding one id", async () => {
    const storage = await freshStorage();
    const existing = song("Neon Arcade");
    await storage.save(existing);

    expect(await storage.nameExists("neon arcade")).toBe(true);
    expect(await storage.nameExists("  NEON ARCADE  ")).toBe(true);
    expect(await storage.nameExists("Neon Arcade", existing.metadata.id)).toBe(false);
    expect(await storage.nameExists("Something Else")).toBe(false);
  });

  it("searches name, description, author and tags", async () => {
    const storage = await freshStorage();
    const tagged = song("First");
    tagged.metadata.description = "a moody bassline";
    tagged.metadata.author = "Marcel";
    tagged.metadata.tags = ["chiptune", "demo"];
    await storage.save(tagged);
    await storage.save(song("Second"));

    expect(await storage.search("moody")).toHaveLength(1);
    expect(await storage.search("marcel")).toHaveLength(1);
    expect(await storage.search("demo")).toHaveLength(1);
    expect(await storage.search("first")).toHaveLength(1);
    expect(await storage.search("nothing")).toHaveLength(0);
  });

  it("returns everything for an empty search", async () => {
    const storage = await freshStorage();
    await storage.save(song("One"));
    await storage.save(song("Two"));

    expect(await storage.search("   ")).toHaveLength(2);
  });

  it("lists the distinct chip combinations in the library", async () => {
    const storage = await freshStorage();
    await storage.save(song("A", ["ay"]));
    await storage.save(song("B", ["sid"]));
    await storage.save(song("C", ["ay", "sid"]));

    expect(await storage.getAvailableChipKeys()).toEqual(["ay", "ay+sid", "sid"]);
  });
});

describe("song snapshots", () => {
  it("captures a song with counts the list can show without deserialising", () => {
    let value = createSong("Snap");
    value = addTrack(value, "ay").song;
    const snapshot = createSongSnapshot(value.metadata.id, "Before the bridge", value);

    expect(snapshot.name).toBe("Before the bridge");
    expect(snapshot.songId).toBe(value.metadata.id);
    expect(snapshot.trackCount).toBe(1);
    expect(snapshot.noteCount).toBe(0);
  });

  it("restores the exact song it captured", () => {
    const value = createSong("Exact");
    const snapshot = createSongSnapshot(value.metadata.id, "Point", value);

    expect(restoreSongSnapshot(snapshot)).toEqual(value);
  });

  it("stores, lists newest first, renames and deletes", async () => {
    const storage = createMemorySnapshotStorage();
    const value = createSong("Song");
    const first = { ...createSongSnapshot(value.metadata.id, "First", value), createdAt: 1000 };
    const second = { ...createSongSnapshot(value.metadata.id, "Second", value), createdAt: 2000 };

    await storage.save(first);
    await storage.save(second);

    expect((await storage.getForSong(value.metadata.id)).map((entry) => entry.name)).toEqual([
      "Second",
      "First",
    ]);

    await storage.rename(first.id, "Renamed");
    expect((await storage.getById(first.id))?.name).toBe("Renamed");

    await storage.delete(second.id);
    expect(await storage.getCount(value.metadata.id)).toBe(1);
  });

  it("keeps snapshots of different songs apart", async () => {
    const storage = createMemorySnapshotStorage();
    const a = createSong("A");
    const b = createSong("B");
    await storage.save(createSongSnapshot(a.metadata.id, "A1", a));
    await storage.save(createSongSnapshot(b.metadata.id, "B1", b));

    expect(await storage.getCount(a.metadata.id)).toBe(1);

    await storage.deleteAllForSong(a.metadata.id);
    expect(await storage.getCount(a.metadata.id)).toBe(0);
    expect(await storage.getCount(b.metadata.id)).toBe(1);
  });

  it("reports capacity against the shared maximum", async () => {
    const storage = createMemorySnapshotStorage();
    const value = createSong("Full");

    expect(await storage.isAtCapacity(value.metadata.id)).toBe(false);
    for (let index = 0; index < storage.getMaxSnapshots(); index++) {
      await storage.save(createSongSnapshot(value.metadata.id, `S${index}`, value));
    }
    expect(await storage.isAtCapacity(value.metadata.id)).toBe(true);
  });

  it("says so when asked to rename a snapshot that does not exist", async () => {
    // It used to resolve as though the rename had happened, where the other
    // editors' stores have always said the snapshot is not there.
    const storage = createMemorySnapshotStorage();

    await expect(storage.rename("nope", "New")).rejects.toThrow("Snapshot not found");
  });
});

describe("shared database", () => {
  it("still has the chiptune stores: the snapshots', and the one an earlier release's songs are read from", async () => {
    await resetSharedDatabase();

    const { db } = await openSharedDatabase();

    expect(db!.objectStoreNames.contains(CHIPTUNE_SNAPSHOTS_STORE)).toBe(true);
    expect(db!.objectStoreNames.contains(CHIPTUNE_STORE_NAME)).toBe(true);
  });
});

describe("ChiptuneStorage — without IndexedDB", () => {
  const original = globalThis.indexedDB;
  beforeEach(() => {
    (globalThis as { indexedDB?: IDBFactory }).indexedDB = undefined;
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    globalThis.indexedDB = original;
    jest.restoreAllMocks();
  });

  async function fallbackStorage(kv = createMemoryStorage()) {
    const storage = new ChiptuneStorage(kv);
    await storage.initialize();
    return { storage, kv };
  }

  it("keeps songs in localStorage", async () => {
    const { storage, kv } = await fallbackStorage();

    await storage.save(song("Neon Arcade"));

    expect(storage.backend).toBe("localstorage");
    expect(JSON.parse(kv.getItem(CHIPTUNE_STORAGE_KEY_FALLBACK)!)).toHaveLength(1);
  });

  it("keeps a library it cannot read instead of saving the next song over it", async () => {
    // The read failed, the library looked empty, and the first save wrote a
    // one-song list over every song there had been.
    const kv = createMemoryStorage();
    const unreadable = '[{"metadata":{"id":"a","name":"Three months of work"},"tracks":[';
    kv.setItem(CHIPTUNE_STORAGE_KEY_FALLBACK, unreadable);
    const { storage } = await fallbackStorage(kv);

    expect(await storage.getAll()).toEqual([]);
    await storage.save(song("Started over"));

    expect(kv.getItem(corruptKeyFor(CHIPTUNE_STORAGE_KEY_FALLBACK))).toBe(unreadable);
    expect((await storage.getAll()).map((entry) => entry.metadata.name)).toEqual(["Started over"]);
  });
});

describe("resetDatabase", () => {
  afterEach(async () => {
    localStorage.clear();
    // What a test put in the old store is not there for the next one to adopt.
    closeSharedDatabase();
    await resetSharedDatabase();
  });

  /*
   * The songs are files now, in a store that is every tool's. A reset of this
   * tool's part of the shared database takes the snapshots and the recovery
   * copy, and leaves the songs, and what an earlier release kept them in,
   * where they are.
   */
  it("deletes the snapshots and the recovery copy, and leaves the songs and what an earlier release kept", async () => {
    const kv = createLocalStorageWrapper();
    const fs = await createMemoryFileSystem();
    const storage = new ChiptuneStorage(kv, { fileSystem: async () => fs, legacySource: NOTHING_SAVED_BEFORE });
    await storage.initialize();
    await seedBuiltinSongs(storage, kv);
    await storage.save(song("Mine"));
    const { db } = await openSharedDatabase();
    const put = (store: string, record: unknown) =>
      new Promise<void>((resolve, reject) => {
        const transaction = db!.transaction([store], "readwrite");
        transaction.objectStore(store).put(record);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    const count = (store: string) =>
      new Promise<number>((resolve, reject) => {
        const request = db!.transaction([store], "readonly").objectStore(store).count();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    await put(CHIPTUNE_STORE_NAME, song("From an earlier release"));
    await put(CHIPTUNE_SNAPSHOTS_STORE, { id: "snap-1", songId: "x", name: "Before the solo", createdAt: 1 });
    localStorage.setItem(CHIPTUNE_STORAGE_KEY_AUTOSAVE, "{}");
    localStorage.setItem(CHIPTUNE_STORAGE_KEY_FALLBACK, "[]");
    const adoption = localStorage.getItem(CHIPTUNE_STORAGE_KEY_VFS_ADOPTION);
    const reload = jest.fn();

    await resetDatabase(reload);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(CHIPTUNE_STORAGE_KEY_AUTOSAVE)).toBeNull();
    expect(await count(CHIPTUNE_SNAPSHOTS_STORE)).toBe(0);
    // The only copy of a returning user's songs until they are adopted, and kept afterwards.
    expect(await count(CHIPTUNE_STORE_NAME)).toBe(1);
    expect(localStorage.getItem(CHIPTUNE_STORAGE_KEY_FALLBACK)).toBe("[]");
    // Cleared, it would bring back every song deleted since the adoption.
    expect(adoption).not.toBeNull();
    expect(localStorage.getItem(CHIPTUNE_STORAGE_KEY_VFS_ADOPTION)).toBe(adoption);

    const afterReload = new ChiptuneStorage(kv, { fileSystem: async () => fs });
    const names = (await afterReload.getAll()).map((entry) => entry.metadata.name);
    expect(names).toContain("Mine");
    expect(names).toHaveLength(builtinSongs().length + 1);
  });

  it("lets an example song that has gone missing come back by itself", async () => {
    const kv = createLocalStorageWrapper();
    const fs = await createMemoryFileSystem();
    const storage = new ChiptuneStorage(kv, { fileSystem: async () => fs });
    await seedBuiltinSongs(storage, kv);
    const [example] = builtinSongs();
    await storage.delete(example!.metadata.id);
    expect(localStorage.getItem(CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION)).not.toBeNull();

    await resetDatabase(jest.fn());
    const seeded = await seedBuiltinSongs(new ChiptuneStorage(kv, { fileSystem: async () => fs }), kv);

    expect(seeded.written).toBe(1);
    expect((await storage.getById(example!.metadata.id))?.metadata.isBuiltIn).toBe(true);
  });
});
