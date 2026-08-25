import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { closeSharedDatabase, resetSharedDatabase } from "@/core/lib/storage/database";
import { createSong } from "@/tools/chiptune/lib/model/defaults";
import { addTrack } from "@/tools/chiptune/lib/model/reducers";
import { ChiptuneStorage } from "../storage";
import { chipsKeyFor, toSerializedSong, type SerializedSong } from "../interfaces";
import { createMemorySnapshotStorage, createSongSnapshot, restoreSongSnapshot } from "../snapshots";
import {
  CHIPTUNE_SNAPSHOTS_STORE,
  CHIPTUNE_STORAGE_KEY_AUTOSAVE,
  CHIPTUNE_STORE_NAME,
  DB_VERSION,
} from "../keys";
import { SHARED_DB_CONFIG } from "@/core/lib/storage/keyGenerator";

function song(name: string, chips: Array<"ay" | "sid"> = ["ay"]): SerializedSong {
  let value = createSong(name);
  for (const chip of chips) value = addTrack(value, chip).song;
  return toSerializedSong(value);
}

async function freshStorage(): Promise<ChiptuneStorage> {
  const storage = new ChiptuneStorage(createMemoryStorage());
  await storage.initialize();
  await storage.clear();
  return storage;
}

afterEach(() => {
  closeSharedDatabase();
});

describe("keys", () => {
  it("derives store names and version from the single schema authority", () => {
    expect(CHIPTUNE_STORE_NAME).toBe("chiptune-songs");
    expect(CHIPTUNE_SNAPSHOTS_STORE).toBe("chiptune-snapshots");
    expect(DB_VERSION).toBe(SHARED_DB_CONFIG.version);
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

describe("ChiptuneStorage — round trip", () => {
  it("uses IndexedDB when it is available", async () => {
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
    expect(copy?.metadata.isPinned).toBe(false);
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

  it("ignores a rename of a snapshot that does not exist", async () => {
    const storage = createMemorySnapshotStorage();

    await expect(storage.rename("nope", "New")).resolves.toBeUndefined();
  });
});

describe("shared database", () => {
  it("creates the chiptune stores at the current version", async () => {
    await resetSharedDatabase();
    const storage = new ChiptuneStorage(createMemoryStorage());
    await storage.initialize();

    // Saving proves both the store and its indexes exist.
    await expect(storage.save(song("Schema Check", ["ay", "sid"]))).resolves.toBeTruthy();
  });
});
