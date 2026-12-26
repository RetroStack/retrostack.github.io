/**
 * The library hook, driven against an in-memory storage double.
 *
 * jsdom has no IndexedDB worth relying on here, and the point of the injection
 * seam is that the hook's behaviour — refresh after every mutation, the blocked
 * database message, the projection into list items — is testable without one.
 */

import { act, renderHook, waitFor } from "@testing-library/react";

import { useChiptuneLibrary } from "@/tools/chiptune/hooks/useChiptuneLibrary";
import { createSong } from "@/tools/chiptune/lib/model/defaults";
import { addTrack } from "@/tools/chiptune/lib/model/reducers";
import { toSerializedSong, type IChiptuneStorage, type ISongSnapshotStorage, type SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { createMemorySnapshotStorage, createSongSnapshot } from "@/tools/chiptune/lib/storage/snapshots";
import { StorageInitError } from "@/core/lib/storage/database";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";

function makeSerialized(name: string, chips: Array<"ay" | "sid"> = ["ay"]): SerializedSong {
  let song = createSong(name);
  for (const chip of chips) song = addTrack(song, chip).song;
  return toSerializedSong(song);
}

/** The minimum of `IChiptuneStorage` the hook actually calls, backed by a Map. */
function memoryStorage(seed: SerializedSong[] = []): IChiptuneStorage & { records: Map<string, SerializedSong> } {
  const records = new Map(seed.map((song) => [song.metadata.id, song]));

  const storage: IChiptuneStorage & { records: Map<string, SerializedSong> } = {
    records,
    backend: "indexeddb",
    initialize: async () => {},
    getAll: async () => [...records.values()],
    getById: async (id) => records.get(id) ?? null,
    save: async (song) => {
      records.set(song.metadata.id, song);
      return song.metadata.id;
    },
    saveAs: async (song, newName) => {
      const id = `${song.metadata.id}-copy`;
      records.set(id, { ...song, metadata: { ...song.metadata, id, name: newName } });
      return id;
    },
    delete: async (id) => {
      records.delete(id);
    },
    clear: async () => records.clear(),
    togglePinned: async (id) => {
      const song = records.get(id);
      if (!song) return false;
      const isPinned = !song.metadata.isPinned;
      records.set(id, { ...song, metadata: { ...song.metadata, isPinned } });
      return isPinned;
    },
    nameExists: async (name) => [...records.values()].some((song) => song.metadata.name === name),
    count: async () => records.size,
    isEmpty: async () => records.size === 0,
    search: async (query) =>
      [...records.values()].filter((song) => song.metadata.name.toLowerCase().includes(query.toLowerCase())),
    getAvailableChipKeys: async () => [...new Set([...records.values()].map((song) => song.chipsKey))],
  };

  return storage;
}

/** Seeding is off by default here; the tests that care about it turn it on. */
async function renderLibrary(storage: IChiptuneStorage, options: { seedBuiltins?: boolean; snapshotStorage?: ISongSnapshotStorage } = {}) {
  const kv = memoryKv();
  const snapshotStorage = options.snapshotStorage ?? createMemorySnapshotStorage();
  const view = renderHook(() =>
    useChiptuneLibrary({ storage, kvStorage: kv, seedBuiltins: options.seedBuiltins ?? false, snapshotStorage }),
  );
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return view;
}

function memoryKv(): IKeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe("useChiptuneLibrary", () => {
  it("projects stored songs into list items", async () => {
    const { result } = await renderLibrary(memoryStorage([makeSerialized("Neon Arcade", ["ay", "sid"])]));

    expect(result.current.songs).toHaveLength(1);
    expect(result.current.songs[0].name).toBe("Neon Arcade");
    expect(result.current.songs[0].chipsKey).toBe("ay+sid");
    expect(result.current.error).toBeNull();
    expect(result.current.storageBackend).toBe("indexeddb");
  });

  it("reports the backend that actually served the session", async () => {
    const storage = memoryStorage();
    const { result } = await renderLibrary({ ...storage, backend: "localstorage" });

    expect(result.current.storageBackend).toBe("localstorage");
  });

  it("shows the list again after a save without a manual refresh", async () => {
    const storage = memoryStorage();
    const { result } = await renderLibrary(storage);

    await act(async () => {
      await result.current.save(createSong("Blip Test"));
    });

    expect(result.current.songs.map((song) => song.name)).toEqual(["Blip Test"]);
  });

  it("duplicates under a new name and leaves the original alone", async () => {
    const original = makeSerialized("SID Lullaby", ["sid"]);
    const storage = memoryStorage([original]);
    const { result } = await renderLibrary(storage);

    let newId = "";
    await act(async () => {
      newId = await result.current.saveAs(original, "SID Lullaby (Copy)");
    });

    expect(newId).not.toBe(original.metadata.id);
    expect(result.current.songs.map((song) => song.name).sort()).toEqual(["SID Lullaby", "SID Lullaby (Copy)"]);
  });

  it("removes a deleted song from the list", async () => {
    const song = makeSerialized("Blip Test");
    const { result } = await renderLibrary(memoryStorage([song]));

    await act(async () => {
      await result.current.deleteSong(song.metadata.id);
    });

    expect(result.current.songs).toEqual([]);
  });

  /*
   * A song's snapshots are whole copies of it, kept under its id. Deleting the
   * song left them in the browser for good, with nothing that could list them.
   */
  describe("a deleted song's snapshots", () => {
    async function withSnapshots(names: string[]) {
      const songs = names.map((name) => makeSerialized(name));
      const snapshotStorage = createMemorySnapshotStorage();
      for (const song of songs) {
        await snapshotStorage.save(createSongSnapshot(song.metadata.id, "First take", createSong(song.metadata.name)));
        await snapshotStorage.save(createSongSnapshot(song.metadata.id, "Second take", createSong(song.metadata.name)));
      }
      const storage = memoryStorage(songs);
      const { result } = await renderLibrary(storage, { snapshotStorage });
      const kept = async () => Promise.all(songs.map(async (song) => (await snapshotStorage.getForSong(song.metadata.id)).length));
      return { songs, snapshotStorage, storage, result, kept };
    }

    it("go with it, and another song's stay", async () => {
      const { songs, result, kept } = await withSnapshots(["A", "B"]);

      await act(async () => {
        await result.current.deleteSong(songs[0].metadata.id);
      });

      expect(await kept()).toEqual([0, 2]);
    });

    it("go with each of several songs deleted in one pass", async () => {
      const { songs, result, kept } = await withSnapshots(["A", "B", "C"]);

      await act(async () => {
        await result.current.deleteMany([songs[0].metadata.id, songs[2].metadata.id]);
      });

      expect(await kept()).toEqual([0, 2, 0]);
    });

    it("stay where the song could not be deleted", async () => {
      const { songs, storage, result, kept } = await withSnapshots(["A"]);
      jest.spyOn(storage, "delete").mockRejectedValue(new Error("The disk is full."));

      await act(async () => {
        await result.current.deleteSong(songs[0].metadata.id).catch(() => undefined);
      });

      expect(await kept()).toEqual([2]);
    });

    it("do not keep the song from being deleted when they cannot be cleared: it is logged, and the song goes", async () => {
      const { songs, snapshotStorage, result } = await withSnapshots(["A"]);
      jest.spyOn(snapshotStorage, "deleteAllForSong").mockRejectedValue(new Error("The store is closed."));
      const warned = jest.spyOn(console, "warn").mockImplementation(() => undefined);

      await act(async () => {
        await result.current.deleteSong(songs[0].metadata.id);
      });

      expect(result.current.songs).toEqual([]);
      expect(warned.mock.calls.flat().join(" ")).toMatch(/snapshots of the deleted song/);
      warned.mockRestore();
    });
  });

  it("deletes several songs in one pass", async () => {
    const a = makeSerialized("A");
    const b = makeSerialized("B");
    const c = makeSerialized("C");
    const { result } = await renderLibrary(memoryStorage([a, b, c]));

    await act(async () => {
      await result.current.deleteMany([a.metadata.id, c.metadata.id]);
    });

    expect(result.current.songs.map((song) => song.name)).toEqual(["B"]);
  });

  it("reads the library once after deleting several, not once for each", async () => {
    const storage = memoryStorage([makeSerialized("A"), makeSerialized("B"), makeSerialized("C")]);
    const { result } = await renderLibrary(storage);
    const reads = jest.spyOn(storage, "getAll");

    await act(async () => {
      await result.current.deleteMany(result.current.songs.map((song) => song.id));
    });

    expect(result.current.songs).toEqual([]);
    expect(reads).toHaveBeenCalledTimes(1);
  });

  /*
   * A delete that fails partway left the list as it was before any of it: the
   * songs already deleted were still shown, and opening one of them failed.
   */
  it("shows what is left when a delete fails partway through several", async () => {
    const a = makeSerialized("A");
    const b = makeSerialized("B");
    const c = makeSerialized("C");
    const storage = memoryStorage([a, b, c]);
    const { result } = await renderLibrary(storage);
    const remove = storage.delete.bind(storage);
    storage.delete = async (id) => {
      if (id === b.metadata.id) throw new Error("The song could not be deleted.");
      await remove(id);
    };

    let failure: unknown;
    await act(async () => {
      failure = await result.current.deleteMany([a.metadata.id, b.metadata.id, c.metadata.id]).catch((error: unknown) => error);
    });

    // The caller still hears of it, and the deleting stops where it failed.
    expect(failure).toEqual(new Error("The song could not be deleted."));
    expect(result.current.songs.map((song) => song.name).sort()).toEqual(["B", "C"]);
  });

  it("renames without touching anything else in the metadata", async () => {
    const song = makeSerialized("Working Title");
    const storage = memoryStorage([song]);
    const { result } = await renderLibrary(storage);

    await act(async () => {
      await result.current.rename(song.metadata.id, "Neon Arcade");
    });

    const stored = storage.records.get(song.metadata.id);
    expect(stored?.metadata.name).toBe("Neon Arcade");
    expect(stored?.metadata.id).toBe(song.metadata.id);
    expect(stored?.metadata.createdAt).toBe(song.metadata.createdAt);
  });

  it("stamps updatedAt when metadata changes, so 'Date Modified' means something", async () => {
    const song = makeSerialized("Neon Arcade");
    song.metadata.updatedAt = 0;
    const storage = memoryStorage([song]);
    const { result } = await renderLibrary(storage);

    await act(async () => {
      await result.current.updateMetadata(song.metadata.id, { author: "Marcel" });
    });

    const stored = storage.records.get(song.metadata.id);
    expect(stored?.metadata.author).toBe("Marcel");
    expect(stored?.metadata.updatedAt).toBeGreaterThan(0);
  });

  it("ignores a metadata update for a song that is no longer there", async () => {
    const storage = memoryStorage();
    const { result } = await renderLibrary(storage);

    await act(async () => {
      await result.current.updateMetadata("missing", { author: "Nobody" });
    });

    expect(storage.records.size).toBe(0);
  });

  it("toggles pinning through to storage", async () => {
    const song = makeSerialized("Blip Test");
    const storage = memoryStorage([song]);
    const { result } = await renderLibrary(storage);

    await act(async () => {
      await result.current.togglePinned(song.metadata.id);
    });

    expect(result.current.songs[0].isPinned).toBe(true);
  });

  it("explains a blocked database instead of showing a raw error", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const blocked = new StorageInitError("blocked", "blocked by another connection");
    const storage = memoryStorage();
    storage.initialize = async () => {
      throw blocked;
    };

    const { result } = await renderLibrary(storage);

    expect(result.current.error).toBe(
      "Another tab is using an older version of the database. Close it and try again.",
    );
    expect(result.current.songs).toEqual([]);
    // The page's sentence leaves the store's own words out; the console keeps them.
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith("[chiptune] the library could not be loaded:", blocked);
    consoleError.mockRestore();
  });

  it("surfaces any other failure's own message", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const quota = new Error("quota exceeded");
    const storage = memoryStorage();
    storage.getAll = async () => {
      throw quota;
    };

    const { result } = await renderLibrary(storage);

    expect(result.current.error).toBe("quota exceeded");
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith("[chiptune] the library could not be loaded:", quota);
    consoleError.mockRestore();
  });

  it("clears a previous error once a refresh succeeds", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const storage = memoryStorage([makeSerialized("Blip Test")]);
    let fail = true;
    const realGetAll = storage.getAll.bind(storage);
    storage.getAll = async () => {
      if (fail) throw new Error("transient");
      return realGetAll();
    };

    const { result } = await renderLibrary(storage);
    expect(result.current.error).toBe("transient");

    fail = false;
    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.songs).toHaveLength(1);
    consoleError.mockRestore();
  });
});

describe("built-in seeding", () => {
  it("fills an empty library with the examples, so play has something to press", async () => {
    const storage = memoryStorage();
    const { result } = await renderLibrary(storage, { seedBuiltins: true });

    expect(result.current.songs.map((song) => song.name)).toEqual(
      expect.arrayContaining(builtinSongs().map((song) => song.metadata.name)),
    );
    expect(result.current.songs.every((song) => song.isBuiltIn)).toBe(true);
  });

  it("leaves the user's own songs alone", async () => {
    const mine = makeSerialized("My Song");
    const storage = memoryStorage([mine]);
    const { result } = await renderLibrary(storage, { seedBuiltins: true });

    expect(result.current.songs.map((song) => song.name)).toContain("My Song");
    expect(storage.records.get(mine.metadata.id)).toEqual(mine);
  });

  it("does not seed twice for the same version", async () => {
    const storage = memoryStorage();
    const kv = memoryKv();

    const first = await seedTwice(storage, kv);
    expect(first.second.skipped).toBe(true);
    expect(first.first.written).toBeGreaterThan(0);
  });
});

async function seedTwice(storage: IChiptuneStorage, kv: IKeyValueStorage) {
  const { seedBuiltinSongs } = await import("@/tools/chiptune/lib/content/seed");
  const first = await seedBuiltinSongs(storage, kv);
  const second = await seedBuiltinSongs(storage, kv);
  return { first, second };
}
