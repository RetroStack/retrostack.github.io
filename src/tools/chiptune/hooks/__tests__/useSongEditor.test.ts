/**
 * The song editor's state.
 *
 * What matters here is that every edit is labelled for the history slider, that
 * the dirty flag follows undo and redo rather than only edits, and that a
 * built-in cannot be written over.
 */

import { act, renderHook, waitFor } from "@testing-library/react";

import { useSongEditor, MAX_HISTORY } from "@/tools/chiptune/hooks/useSongEditor";
import { addTrack, setTempo } from "@/tools/chiptune/lib/model/reducers";
import { createSong } from "@/tools/chiptune/lib/model/defaults";
import { toSerializedSong, type IChiptuneStorage, type SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { CHIPTUNE_STORAGE_KEY_AUTOSAVE } from "@/tools/chiptune/lib/storage/keys";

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

function memoryStorage(seed: SerializedSong[] = []) {
  const records = new Map(seed.map((song) => [song.metadata.id, song]));
  const storage = {
    records,
    initialize: async () => {},
    getAll: async () => [...records.values()],
    getById: async (id: string) => records.get(id) ?? null,
    save: async (song: SerializedSong) => {
      records.set(song.metadata.id, song);
      return song.metadata.id;
    },
    saveAs: async (song: SerializedSong, name: string) => {
      const id = `${song.metadata.id}-copy`;
      records.set(id, { ...song, metadata: { ...song.metadata, id, name, isBuiltIn: false, isPinned: false } });
      return id;
    },
    delete: async (id: string) => {
      records.delete(id);
    },
    clear: async () => records.clear(),
    togglePinned: async () => false,
    nameExists: async () => false,
    count: async () => records.size,
    isEmpty: async () => records.size === 0,
    search: async () => [],
    getAvailableChipKeys: async () => [],
  };
  return storage as IChiptuneStorage & { records: Map<string, SerializedSong> };
}

/**
 * Injected dependencies have to be stable across renders, the same contract the
 * storage already had: the load effect keys on them, so a fresh object per
 * render would reload the song for ever. Built once, outside the render callback.
 */
async function openEditor(seedSong = toSerializedSong(createSong("Neon Arcade"))) {
  const storage = memoryStorage([seedSong]);
  const kvStorage = memoryKv();
  const view = renderHook(() => useSongEditor({ songId: seedSong.metadata.id, storage, kvStorage }));
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return { ...view, storage, seedSong };
}


// The editor had no Duplicate: a built-in said "duplicate the song to change it", which meant leaving for the library.
describe("useSongEditor - duplicate", () => {
  it("saves the song as the editor holds it, changes not yet saved included, and gives the copy's id", async () => {
    const { result, storage, seedSong } = await openEditor();
    const storedTempo = seedSong.tempo.bpm;
    act(() => result.current.edit((song) => setTempo(song, 173)));

    let id: string | null = null;
    await act(async () => {
      id = await result.current.duplicate();
    });

    expect(id).toBe(`${seedSong.metadata.id}-copy`);
    expect(storage.records.get(id!)).toMatchObject({ metadata: { name: "Neon Arcade (Copy)" }, tempo: { bpm: 173 } });
    // The open song is not saved by it: its change is still unsaved, and the stored song is as it was.
    expect(storage.records.get(seedSong.metadata.id)?.tempo.bpm).toBe(storedTempo);
    expect(result.current.isDirty).toBe(true);
  });

  it("takes a name for the copy", async () => {
    const { result, storage, seedSong } = await openEditor();

    await act(async () => {
      await result.current.duplicate("Neon Remix");
    });

    expect(storage.records.get(`${seedSong.metadata.id}-copy`)?.metadata.name).toBe("Neon Remix");
  });

  it("copies a built-in song, which Save refuses", async () => {
    const builtIn = toSerializedSong(createSong("Factory Tune"));
    builtIn.metadata.isBuiltIn = true;
    const { result, storage } = await openEditor(builtIn);
    expect(result.current.isReadOnly).toBe(true);

    await act(async () => {
      await result.current.duplicate();
    });

    expect(storage.records.get(`${builtIn.metadata.id}-copy`)?.metadata.name).toBe("Factory Tune (Copy)");
  });
});

describe("useSongEditor - edits made faster than renders", () => {
  it("applies two edits made in one tick in order, the second building on the first", async () => {
    const { result } = await openEditor();
    const before = result.current.song?.tracks.length ?? 0;
    act(() => {
      result.current.edit((song) => addTrack(song, "ay"));
      result.current.edit((song) => addTrack(song, "sid"));
    });
    const tracks = result.current.song?.tracks ?? [];
    expect(tracks).toHaveLength(before + 2);
    expect(tracks.slice(-2).map((track) => track.chip)).toEqual(["ay", "sid"]);
  });

  it("builds an edit after undo on the song undo restored", async () => {
    const { result } = await openEditor();
    act(() => result.current.edit((song) => setTempo(song, 90)));
    act(() => {
      result.current.undo();
    });
    act(() => result.current.edit((song) => addTrack(song, "ay")));
    expect(result.current.song?.tempo.bpm).not.toBe(90);
    expect(result.current.song?.tracks.at(-1)?.chip).toBe("ay");
  });
});

describe("loading", () => {
  it("opens the stored song without its storage index", async () => {
    const { result } = await openEditor();

    expect(result.current.song?.metadata.name).toBe("Neon Arcade");
    expect(result.current.song).not.toHaveProperty("chipsKey");
    expect(result.current.isDirty).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("logs a song the store could not read, once, with its id and what was thrown, and shows the message", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const refusal = new Error("The file store is closed.");
    const storage = memoryStorage();
    storage.getById = () => Promise.reject(refusal);
    const kvStorage = memoryKv();

    const { result } = renderHook(() => useSongEditor({ songId: "song-7", storage, kvStorage }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe("The file store is closed.");
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith('[chiptune] song "song-7" could not be opened:', refusal);
    consoleError.mockRestore();
  });

  it("says so when the song has been deleted from another tab", async () => {
    const storage = memoryStorage();
    const kvStorage = memoryKv();
    const { result } = renderHook(() => useSongEditor({ songId: "gone", storage, kvStorage }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe("That song is no longer in your library.");
    expect(result.current.song).toBeNull();
  });

  it("seeds the built-ins when opened straight on one, without the library", async () => {
    // A bookmark, a shared link, or a reload of the edit page. Seeding is the
    // library hook's job, so on a profile that has never been there the editor
    // has to do it for itself or every such address is a dead end.
    const storage = memoryStorage();
    const kvStorage = memoryKv();
    const { result } = renderHook(() =>
      useSongEditor({ songId: "builtin-blip-test", storage, kvStorage }),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBeNull();
    expect(result.current.song?.metadata.name).toBe("Blip Test");
    expect(result.current.isReadOnly).toBe(true);
  });

  it("marks a built-in read-only", async () => {
    const builtIn = toSerializedSong(createSong("Blip Test"));
    builtIn.metadata.isBuiltIn = true;
    const { result } = await openEditor(builtIn);

    expect(result.current.isReadOnly).toBe(true);
  });

  /*
   * The controls of a built-in are disabled one by one, and three were missed:
   * the tempo, the pattern's length and the clip's pattern. Each marked the
   * song changed, Save then refused it, and leaving asked about unsaved work
   * that could not be saved.
   */
  it("takes no edit of a built-in, whatever asks for one", async () => {
    const builtIn = toSerializedSong(createSong("Blip Test"));
    builtIn.metadata.isBuiltIn = true;
    const { result } = await openEditor(builtIn);
    const tempo = result.current.song!.tempo.bpm;

    act(() => result.current.edit((current) => ({ song: { ...current, tempo: { ...current.tempo, bpm: tempo + 30 } }, label: "Changed tempo" })));

    expect(result.current.song!.tempo.bpm).toBe(tempo);
    expect(result.current.isDirty).toBe(false);
    expect(result.current.canUndo).toBe(false);
  });

  it("waits for no song at all when opened without an id", async () => {
    const storage = memoryStorage();
    const kvStorage = memoryKv();
    const { result } = renderHook(() => useSongEditor({ songId: null, storage, kvStorage }));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.song).toBeNull();
  });
});

describe("editing", () => {
  it("records the reducer's label so the history slider reads as events", async () => {
    const { result } = await openEditor();

    act(() => result.current.edit((song) => addTrack(song, "ay")));

    expect(result.current.history[result.current.historyIndex].label).toContain("track");
    expect(result.current.song?.tracks).toHaveLength(1);
    expect(result.current.isDirty).toBe(true);
  });

  it("undoes and redoes an edit", async () => {
    const { result } = await openEditor();

    act(() => result.current.edit((song) => setTempo(song, 90)));
    expect(result.current.song?.tempo.bpm).toBe(90);

    act(() => result.current.undo());
    expect(result.current.song?.tempo.bpm).toBe(120);
    expect(result.current.canRedo).toBe(true);

    act(() => result.current.redo());
    expect(result.current.song?.tempo.bpm).toBe(90);
  });

  it("clears the dirty flag when undo lands back on the saved song", async () => {
    const { result } = await openEditor();

    act(() => result.current.edit((song) => setTempo(song, 90)));
    await waitFor(() => expect(result.current.isDirty).toBe(true));

    act(() => result.current.undo());
    await waitFor(() => expect(result.current.isDirty).toBe(false));
  });

  it("groups a drag into one undo step", async () => {
    const { result } = await openEditor();
    const before = result.current.historyIndex;

    act(() => {
      result.current.startBatch();
      result.current.edit((song) => setTempo(song, 100));
    });
    act(() => {
      result.current.edit((song) => setTempo(song, 110));
      result.current.endBatch("Dragged tempo");
    });

    expect(result.current.song?.tempo.bpm).toBe(110);
    expect(result.current.historyIndex).toBe(before + 1);
  });

  it("does nothing when asked to edit before a song has loaded", () => {
    const storage = memoryStorage();
    const kvStorage = memoryKv();
    const { result } = renderHook(() => useSongEditor({ songId: null, storage, kvStorage }));

    expect(() => act(() => result.current.edit((song) => setTempo(song, 90)))).not.toThrow();
  });

  it("caps the undo stack, since each entry is a whole song", () => {
    expect(MAX_HISTORY).toBe(100);
  });
});

describe("saving", () => {
  describe("with an edit made while the write is still running", () => {
    /** An editor whose next save finishes when the test says so. */
    async function openWithSlowSave() {
      const seedSong = toSerializedSong(createSong("Neon Arcade"));
      const storage = memoryStorage([seedSong]);
      const kvStorage = memoryKv();
      let finish!: () => void;
      const save = storage.save;
      storage.save = (song: SerializedSong) =>
        new Promise<string>((resolve) => {
          finish = () => resolve(save(song));
        });
      const view = renderHook(() => useSongEditor({ songId: seedSong.metadata.id, storage, kvStorage }));
      await waitFor(() => expect(view.result.current.loading).toBe(false));
      return { ...view, storage, kvStorage, seedSong, finish: () => finish() };
    }

    it("stays unsaved, and keeps the crash copy that holds the edit", async () => {
      // The save cleared the recovery copy when it finished, whatever had
      // been typed meanwhile. The newest edit was then in no store at all:
      // not in the saved song, and no longer in the copy a crash would
      // have offered back.
      const { result, storage, kvStorage, seedSong, finish } = await openWithSlowSave();
      act(() => result.current.edit((song) => setTempo(song, 90)));

      let saving!: Promise<void>;
      act(() => {
        saving = result.current.save();
      });
      act(() => result.current.edit((song) => setTempo(song, 120)));
      // The crash copy as auto-save would have written it by now.
      act(() => {
        result.current.autoSave.saveNow();
      });
      const copy = kvStorage.getItem(CHIPTUNE_STORAGE_KEY_AUTOSAVE);
      expect(copy).toContain('"bpm":120');

      await act(async () => {
        finish();
        await saving;
      });

      expect(storage.records.get(seedSong.metadata.id)?.tempo.bpm).toBe(90);
      expect(result.current.isDirty).toBe(true);
      expect(kvStorage.getItem(CHIPTUNE_STORAGE_KEY_AUTOSAVE)).toBe(copy);
    });

    it("clears the crash copy when nothing was edited meanwhile", async () => {
      const { result, kvStorage, finish } = await openWithSlowSave();
      act(() => result.current.edit((song) => setTempo(song, 90)));
      act(() => {
        result.current.autoSave.saveNow();
      });
      expect(kvStorage.getItem(CHIPTUNE_STORAGE_KEY_AUTOSAVE)).not.toBeNull();

      let saving!: Promise<void>;
      act(() => {
        saving = result.current.save();
      });
      await act(async () => {
        finish();
        await saving;
      });

      expect(result.current.isDirty).toBe(false);
      expect(kvStorage.getItem(CHIPTUNE_STORAGE_KEY_AUTOSAVE)).toBeNull();
    });
  });

  it("writes the song back and stamps it modified", async () => {
    const { result, storage, seedSong } = await openEditor();
    const before = seedSong.metadata.updatedAt;

    act(() => result.current.edit((song) => setTempo(song, 90)));
    await act(async () => {
      await result.current.save();
    });

    const stored = storage.records.get(seedSong.metadata.id);
    expect(stored?.tempo.bpm).toBe(90);
    expect(stored?.metadata.updatedAt).toBeGreaterThanOrEqual(before);
    expect(result.current.isDirty).toBe(false);
  });

  /**
   * Saving is not an edit.
   *
   * `save` used to end with `setState(stamped, "Saved")`, whose comment claimed
   * to "replace the present entry rather than adding one" — something
   * `useHistoryBase.setState` cannot do, since it unconditionally pushes the
   * previous present onto the past. So a save burned an undo step, and the
   * user's first Undo after saving undid the save instead of their last edit.
   */
  it("does not put the save itself on the undo stack", async () => {
    const { result } = await openEditor();

    act(() => result.current.edit((song) => setTempo(song, 90)));
    const depthBeforeSave = result.current.history.length;

    await act(async () => {
      await result.current.save();
    });

    expect(result.current.history.length).toBe(depthBeforeSave);
  });

  it("undoes the last edit, not the save", async () => {
    const { result, seedSong } = await openEditor();
    const original = seedSong.tempo.bpm;

    act(() => result.current.edit((song) => setTempo(song, 90)));
    await act(async () => {
      await result.current.save();
    });

    act(() => result.current.undo());

    expect(result.current.song?.tempo.bpm).toBe(original);
  });

  it("marks the song unsaved after an undo because it really differs from disk", async () => {
    // The visible complaint was the badge flipping to "Unsaved" straight after
    // a save. It was telling the truth about the wrong thing: the undo had gone
    // back to the extra entry the save itself pushed, whose contents were
    // identical to what had just been written. So the badge said "Unsaved"
    // about a song that matched the file exactly.
    const { result, storage, seedSong } = await openEditor();

    act(() => result.current.edit((song) => setTempo(song, 90)));
    await act(async () => {
      await result.current.save();
    });
    act(() => result.current.undo());

    const stored = storage.records.get(seedSong.metadata.id);
    expect(stored?.tempo.bpm).toBe(90);
    expect(result.current.song?.tempo.bpm).not.toBe(stored?.tempo.bpm);
  });

  it("re-derives the chip index on save, so the library filter stays true", async () => {
    const { result, storage, seedSong } = await openEditor();

    act(() => result.current.edit((song) => addTrack(song, "sid")));
    await act(async () => {
      await result.current.save();
    });

    expect(storage.records.get(seedSong.metadata.id)?.chipsKey).toBe("sid");
  });

  it("refuses to overwrite a built-in", async () => {
    const builtIn = toSerializedSong(createSong("Blip Test"));
    builtIn.metadata.isBuiltIn = true;
    const { result, storage } = await openEditor(builtIn);

    act(() => result.current.edit((song) => setTempo(song, 90)));
    await act(async () => {
      await result.current.save();
    });

    expect(storage.records.get(builtIn.metadata.id)?.tempo.bpm).toBe(120);
  });

  it("renames through the same labelled path as any other edit", async () => {
    const { result } = await openEditor();

    act(() => result.current.rename("SID Lullaby"));

    expect(result.current.song?.metadata.name).toBe("SID Lullaby");
    expect(result.current.isDirty).toBe(true);
  });
});

describe("recovery", () => {
  it("adopts a recovered song and treats it as unsaved work", async () => {
    const { result } = await openEditor();
    const recovered = setTempo(createSong("Neon Arcade"), 200).song;

    act(() => result.current.recoverSong(recovered));

    expect(result.current.song?.tempo.bpm).toBe(200);
    expect(result.current.isDirty).toBe(true);
    // Recovery is a fresh start, not a step to undo past.
    expect(result.current.canUndo).toBe(false);
  });
});
