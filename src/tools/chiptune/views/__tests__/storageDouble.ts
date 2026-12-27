/**
 * An in-memory `IChiptuneStorage`, so the view tests drive the real hook.
 *
 * Mocking `useChiptuneLibrary` instead would assert that the page calls the
 * functions it was handed; mocking only the storage means the hook, the
 * filters, the sorting, the pagination and the cards all run for real, and
 * what is asserted is what a user sees.
 */
import { chipsKeyFor, type IChiptuneStorage, type SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import type { Song } from "@/tools/chiptune/lib/types";

export function toStored(song: Song): SerializedSong {
  return { ...song, chipsKey: chipsKeyFor(song) };
}

export function createStorageDouble(initial: SerializedSong[] = []): IChiptuneStorage & { songs: Map<string, SerializedSong> } {
  const songs = new Map(initial.map((song) => [song.metadata.id, song]));

  return {
    songs,
    backend: "indexeddb",
    initialize: async () => {},
    getById: async (id) => songs.get(id) ?? null,
    getAll: async () => [...songs.values()],
    save: async (song) => {
      songs.set(song.metadata.id, song);
      return song.metadata.id;
    },
    delete: async (id) => {
      songs.delete(id);
    },
    clear: async () => {
      songs.clear();
    },
    // As the real store copies: the copy is the user's own, whatever it was copied from.
    saveAs: async (song, newName) => {
      const id = `${song.metadata.id}-copy`;
      songs.set(id, { ...song, metadata: { ...song.metadata, id, name: newName, isBuiltIn: false, isPinned: false } });
      return id;
    },
    togglePinned: async (id) => {
      const song = songs.get(id);
      if (!song) return false;
      const pinned = !song.metadata.isPinned;
      songs.set(id, { ...song, metadata: { ...song.metadata, isPinned: pinned } });
      return pinned;
    },
    nameExists: async (name, excludeId) =>
      [...songs.values()].some((song) => song.metadata.name === name && song.metadata.id !== excludeId),
    count: async () => songs.size,
    isEmpty: async () => songs.size === 0,
    search: async (query) =>
      [...songs.values()].filter((song) => song.metadata.name.toLowerCase().includes(query.toLowerCase())),
    getAvailableChipKeys: async () => [...new Set([...songs.values()].map((song) => song.chipsKey))],
  };
}
