"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { Song, SongMetadata } from "@/tools/chiptune/lib/types";
import type { IChiptuneStorage, ISongSnapshotStorage, SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { songSnapshotStorage } from "@/tools/chiptune/lib/storage/snapshots";
import { toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { StorageInitError } from "@/core/lib/storage/database";
import { chiptuneStorage } from "@/tools/chiptune/lib/storage/storage";
import { toSongListItem, type SongListItem } from "@/tools/chiptune/lib/library/listItem";
import { seedBuiltinSongs } from "@/tools/chiptune/lib/content/seed";
import { createLocalStorageWrapper, type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { errorMessage } from "@/core/lib/errors";
import { createLogger } from "@/core/lib/log";

const log = createLogger("chiptune");

export interface UseChiptuneLibraryOptions {
  /** Injected for tests; defaults to the shared IndexedDB store. */
  storage?: IChiptuneStorage;
  /** Where the built-in seed version is remembered. */
  kvStorage?: IKeyValueStorage;
  /** Turn off seeding, for tests that want an empty library. */
  seedBuiltins?: boolean;
  /** Where songs' snapshots are kept, which a deleted song's leave. Injected for tests. */
  snapshotStorage?: ISongSnapshotStorage;
}

export interface UseChiptuneLibraryResult {
  songs: SongListItem[];
  loading: boolean;
  error: string | null;
  /** Which backend actually served this session, for the fallback banner. */
  storageBackend: "indexeddb" | "localstorage" | null;
  refresh: () => Promise<void>;
  getById: (id: string) => Promise<SerializedSong | null>;
  save: (song: Song) => Promise<string>;
  saveAs: (song: SerializedSong, name: string) => Promise<string>;
  deleteSong: (id: string) => Promise<void>;
  deleteMany: (ids: string[]) => Promise<void>;
  rename: (id: string, name: string) => Promise<void>;
  updateMetadata: (id: string, metadata: Partial<SongMetadata>) => Promise<void>;
  togglePinned: (id: string) => Promise<void>;
}

/**
 * The song library.
 *
 * Storage is injected rather than imported directly so tests can drive the whole
 * hook against an in-memory double — the repo's rule for any hook with an
 * external dependency.
 */
export function useChiptuneLibrary(options: UseChiptuneLibraryOptions = {}): UseChiptuneLibraryResult {
  const storage = useMemo(() => options.storage ?? chiptuneStorage, [options.storage]);
  const snapshotStorage = useMemo(() => options.snapshotStorage ?? songSnapshotStorage, [options.snapshotStorage]);
  const kvStorage = useMemo(() => options.kvStorage ?? createLocalStorageWrapper(), [options.kvStorage]);
  const seedBuiltins = options.seedBuiltins !== false;

  const [songs, setSongs] = useState<SongListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [storageBackend, setStorageBackend] = useState<"indexeddb" | "localstorage" | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await storage.initialize();
      setStorageBackend(storage.backend ?? "indexeddb");
      // Seeding happens before the read, so a first visit shows the examples
      // rather than an empty library that fills in a moment later.
      if (seedBuiltins) await seedBuiltinSongs(storage, kvStorage);
      const all = await storage.getAll();
      setSongs(all.map(toSongListItem));
    } catch (caught) {
      log.error("the library could not be loaded:", caught);
      // A blocked open is worth naming separately: it clears on its own once the
      // other tab closes, so "try again" is real advice rather than a shrug.
      const message =
        caught instanceof StorageInitError && caught.reason === "blocked"
          ? "Another tab is using an older version of the database. Close it and try again."
          : errorMessage(caught, "Could not load your songs.");
      setError(message);
      setSongs([]);
    } finally {
      setLoading(false);
    }
  }, [storage, kvStorage, seedBuiltins]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const getById = useCallback((id: string) => storage.getById(id), [storage]);

  const save = useCallback(
    async (song: Song) => {
      const id = await storage.save(toSerializedSong(song));
      await refresh();
      return id;
    },
    [storage, refresh],
  );

  const saveAs = useCallback(
    async (song: SerializedSong, name: string) => {
      const id = await storage.saveAs(song, name);
      await refresh();
      return id;
    },
    [storage, refresh],
  );

  /**
   * Delete a song, and the snapshots kept of it: whole copies under its id,
   * which nothing could list once it was gone. A song whose snapshots cannot
   * be cleared is deleted all the same.
   */
  const deleteWithSnapshots = useCallback(
    async (id: string) => {
      await storage.delete(id);
      try {
        await snapshotStorage.deleteAllForSong(id);
      } catch (caught) {
        log.warn(`could not clear the snapshots of the deleted song "${id}":`, caught);
      }
    },
    [storage, snapshotStorage],
  );

  const deleteSong = useCallback(
    async (id: string) => {
      await deleteWithSnapshots(id);
      await refresh();
    },
    [deleteWithSnapshots, refresh],
  );

  const deleteMany = useCallback(
    async (ids: string[]) => {
      try {
        for (const id of ids) await deleteWithSnapshots(id);
      } finally {
        // Also when one of them fails: the ones before it are gone, and the list has to say so.
        await refresh();
      }
    },
    [deleteWithSnapshots, refresh],
  );

  const updateMetadata = useCallback(
    async (id: string, metadata: Partial<SongMetadata>) => {
      const song = await storage.getById(id);
      if (!song) return;
      await storage.save({ ...song, metadata: { ...song.metadata, ...metadata, updatedAt: Date.now() } });
      await refresh();
    },
    [storage, refresh],
  );

  const rename = useCallback(
    (id: string, name: string) => updateMetadata(id, { name }),
    [updateMetadata],
  );

  const togglePinned = useCallback(
    async (id: string) => {
      await storage.togglePinned(id);
      await refresh();
    },
    [storage, refresh],
  );

  return {
    songs,
    loading,
    error,
    storageBackend,
    refresh,
    getById,
    save,
    saveAs,
    deleteSong,
    deleteMany,
    rename,
    updateMetadata,
    togglePinned,
  };
}
