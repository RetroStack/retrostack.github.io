"use client";

import { useCallback, useMemo } from "react";

import { useSnapshotsBase } from "@/core/hooks/useSnapshotsBase";
import type { ISongSnapshotStorage, SongSnapshot } from "@/tools/chiptune/lib/storage/interfaces";
import { createSongSnapshot, restoreSongSnapshot, songSnapshotStorage } from "@/tools/chiptune/lib/storage/snapshots";
import type { Song } from "@/tools/chiptune/lib/types";

export interface UseSongSnapshotsOptions {
  /** Injected for tests; defaults to the shared IndexedDB store. */
  storage?: ISongSnapshotStorage;
}

export interface UseSongSnapshotsResult {
  /** The song's snapshots, newest first. */
  snapshots: SongSnapshot[];
  loading: boolean;
  /** Why the list could not be read. */
  loadError: string | null;
  /** Why the last action on a snapshot failed; the list stands. */
  actionError: string | null;
  /** `actionError` as it is now, for a toast raised where the action was awaited. */
  lastActionError: () => string | null;
  count: number;
  maxSnapshots: number;
  isAtCapacity: boolean;
  refresh: () => Promise<void>;
  /** Save the song under a name. False, with the reason in `actionError`, where it was not saved. */
  createSnapshot: (name: string, song: Song) => Promise<boolean>;
  /** The song as a snapshot holds it, or null where the snapshot is not there or cannot be read. */
  restoreSnapshot: (snapshotId: string) => Promise<Song | null>;
  deleteSnapshot: (snapshotId: string) => Promise<boolean>;
  renameSnapshot: (snapshotId: string, name: string) => Promise<boolean>;
  deleteAllSnapshots: () => Promise<boolean>;
}

/**
 * A song's snapshots: named saves it can be taken back to, days later.
 *
 * The shared snapshot hook around this tool's store, with the song as what is
 * saved and given back. With no song id it lists nothing and saves nothing:
 * a built-in song, which is not edited, has none.
 */
export function useSongSnapshots(songId: string | null, options: UseSongSnapshotsOptions = {}): UseSongSnapshotsResult {
  const storage = useMemo(() => options.storage ?? songSnapshotStorage, [options.storage]);
  const base = useSnapshotsBase<SongSnapshot, Song>({ entityId: songId, storage });
  const { saveNewSnapshot, restore } = base;

  const createSnapshot = useCallback(
    (name: string, song: Song) => (songId ? saveNewSnapshot(name, () => createSongSnapshot(songId, name, song)) : Promise.resolve(false)),
    [songId, saveNewSnapshot],
  );

  const restoreSnapshot = useCallback((snapshotId: string) => restore(snapshotId, restoreSongSnapshot), [restore]);

  return {
    snapshots: base.snapshots,
    loading: base.loading,
    loadError: base.loadError,
    actionError: base.actionError,
    lastActionError: base.lastActionError,
    count: base.count,
    maxSnapshots: base.maxSnapshots,
    isAtCapacity: base.isAtCapacity,
    refresh: base.refresh,
    createSnapshot,
    restoreSnapshot,
    deleteSnapshot: base.remove,
    renameSnapshot: base.rename,
    deleteAllSnapshots: base.removeAll,
  };
}
