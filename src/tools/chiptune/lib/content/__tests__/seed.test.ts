/**
 * Seeding the built-in songs.
 *
 * The rules are surprising enough to be worth stating outright: a built-in the
 * user deleted comes back on a version bump, but a song of their own that has
 * taken a built-in's id is never touched, and pinning survives re-seeding
 * because it is the user's own choice.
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

  it("marks the version it seeded, and does nothing on the next visit", async () => {
    const storage = createStorageDouble();
    const kv = createKv();

    await seedBuiltinSongs(storage, kv);
    storage.songs.clear();
    const second = await seedBuiltinSongs(storage, kv);

    expect(kv.getItem(CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION)).toBe(String(BUILTIN_SONGS_VERSION));
    expect(second).toEqual({ written: 0, skipped: true });
    // A library someone has emptied on purpose stays empty.
    expect(storage.songs.size).toBe(0);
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
