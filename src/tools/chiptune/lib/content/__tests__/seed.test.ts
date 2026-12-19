/**
 * Seeding the built-in songs.
 *
 * The rules are surprising enough to be worth stating outright: a built-in that
 * has gone missing comes back on the next visit, but a song of the user's own
 * that has taken a built-in's id is never touched, and pinning survives
 * re-seeding because it is the user's own choice.
 */
import { seedBuiltinSongs } from "../seed";
import { BUILTIN_SONGS_VERSION, builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION } from "@/tools/chiptune/lib/storage/keys";
import { toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { createStorageDouble } from "@/tools/chiptune/views/__tests__/storageDouble";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";

/** An in-memory key-value store, standing in for localStorage. */
function createKv(initial: Record<string, string> = {}): IKeyValueStorage {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

describe("seedBuiltinSongs", () => {
  it("writes every built-in on a first visit", async () => {
    const storage = createStorageDouble();

    const result = await seedBuiltinSongs(storage, createKv());

    expect(result).toMatchObject({ skipped: false });
    expect(result.written).toBe(builtinSongs().length);
    expect(storage.songs.size).toBe(builtinSongs().length);
  });

  it("marks the version it seeded, and writes nothing on the next visit", async () => {
    const storage = createStorageDouble();
    const kv = createKv();

    await seedBuiltinSongs(storage, kv);
    const before = new Map(storage.songs);
    const second = await seedBuiltinSongs(storage, kv);

    expect(kv.getItem(CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION)).toBe(String(BUILTIN_SONGS_VERSION));
    expect(second).toEqual({ written: 0, skipped: true });
    // Not rewritten: an unchanged record keeps its place in "recently updated".
    for (const [id, song] of before) expect(storage.songs.get(id)).toBe(song);
  });

  it("brings back built-ins that have gone missing, without waiting for a version bump", async () => {
    // What a reset leaves when it was another tool's, or a browser that
    // cleared the database and kept localStorage: no songs, and a marker that
    // says they are all there. Nothing in the tool can delete a built-in, so a
    // missing one was never the user's choice.
    const storage = createStorageDouble();
    const kv = createKv();
    await seedBuiltinSongs(storage, kv);
    const [first, ...rest] = builtinSongs();
    storage.songs.delete(first.metadata.id);
    const kept = rest.map((song) => storage.songs.get(song.metadata.id));

    const result = await seedBuiltinSongs(storage, kv);

    expect(result).toEqual({ written: 1, skipped: false });
    expect(storage.songs.get(first.metadata.id)?.metadata.isBuiltIn).toBe(true);
    rest.forEach((song, index) => expect(storage.songs.get(song.metadata.id)).toBe(kept[index]));
  });

  it("does not count a song of the user's own under a built-in's id as missing", async () => {
    const storage = createStorageDouble();
    const kv = createKv();
    await seedBuiltinSongs(storage, kv);
    const [first] = builtinSongs();
    const own = toSerializedSong({ ...first, metadata: { ...first.metadata, name: "My own work", isBuiltIn: undefined } });
    storage.songs.set(first.metadata.id, own);

    const result = await seedBuiltinSongs(storage, kv);

    expect(result).toEqual({ written: 0, skipped: true });
    expect(storage.songs.get(first.metadata.id)).toBe(own);
  });

  it("brings a deleted built-in back on a version bump", async () => {
    const storage = createStorageDouble();
    await seedBuiltinSongs(storage, createKv());
    const [first] = builtinSongs();
    storage.songs.delete(first.metadata.id);

    // An older marker is what a version bump looks like from here.
    await seedBuiltinSongs(storage, createKv({ [CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION]: "0" }));

    expect(storage.songs.has(first.metadata.id)).toBe(true);
  });

  it("leaves a song of the user's own that has taken a built-in's id", async () => {
    const [first] = builtinSongs();
    const storage = createStorageDouble([
      toSerializedSong({
        ...first,
        metadata: { ...first.metadata, name: "My own work", isBuiltIn: undefined },
      }),
    ]);

    await seedBuiltinSongs(storage, createKv());

    // Overwriting here would destroy work with no way back.
    expect(storage.songs.get(first.metadata.id)?.metadata.name).toBe("My own work");
  });

  it("keeps a built-in's pin and its original creation date across a re-seed", async () => {
    const [first] = builtinSongs();
    const storage = createStorageDouble([
      toSerializedSong({
        ...first,
        metadata: { ...first.metadata, isBuiltIn: true, isPinned: true, createdAt: 1234 },
      }),
    ]);

    await seedBuiltinSongs(storage, createKv());

    const seeded = storage.songs.get(first.metadata.id)!;
    expect(seeded.metadata.isPinned).toBe(true);
    expect(seeded.metadata.createdAt).toBe(1234);
    // The content itself is refreshed, which is the point of the bump.
    expect(seeded.metadata.updatedAt).toBeGreaterThan(1234);
  });
});
