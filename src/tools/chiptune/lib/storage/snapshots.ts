/**
 * Song snapshots — named points in a song's editing history.
 *
 * Distinct from undo: undo is a linear stack that ends when the editor closes,
 * while a snapshot is a named save you can return to days later. That matters
 * most for someone learning, who wants to try something without fear.
 *
 * Songs are small enough to store whole rather than as a diff, so restoring is
 * exact and needs no replay.
 */

import type { ISnapshotStorageBase } from "@/core/lib/storage/snapshotInterfaces";
import { createIndexedDBSnapshotStorage, createMemorySnapshotStorage as createSharedMemorySnapshotStorage } from "@/core/lib/storage/snapshotStorage";
import { generateSnapshotId } from "@/core/lib/storage/snapshotUtils";
import type { Song } from "@/tools/chiptune/lib/types";
import type { ISongSnapshotStorage, SongSnapshot } from "@/tools/chiptune/lib/storage/interfaces";
import { CHIPTUNE_SNAPSHOTS_STORE } from "@/tools/chiptune/lib/storage/keys";

/** Build a snapshot record from a song. */
export function createSongSnapshot(songId: string, name: string, song: Song): SongSnapshot {
  return {
    id: generateSnapshotId(),
    name,
    createdAt: Date.now(),
    songId,
    song,
    trackCount: song.tracks.length,
    noteCount: Object.values(song.patterns).reduce((total, pattern) => total + pattern.notes.length, 0),
  };
}

/** Take the song back out of a snapshot. */
export function restoreSongSnapshot(snapshot: SongSnapshot): Song {
  return snapshot.song;
}

const config = {
  getEntityId: (snapshot: SongSnapshot) => snapshot.songId,
  entityNoun: "song",
};

/** The shared store's methods, with the two names Chiptune Studio has for listing and clearing by song. */
const bySong = (store: ISnapshotStorageBase<SongSnapshot>): ISongSnapshotStorage => ({
  ...store,
  getForSong: store.getForEntity,
  deleteAllForSong: store.deleteAllForEntity,
});

export const songSnapshotStorage: ISongSnapshotStorage = bySong(
  createIndexedDBSnapshotStorage<SongSnapshot>({ ...config, storeName: CHIPTUNE_SNAPSHOTS_STORE, indexName: "by-song" }),
);

/**
 * An in-memory snapshot store, for tests and for the localStorage fallback path
 * where snapshots are not persisted at all.
 */
export function createMemorySnapshotStorage(): ISongSnapshotStorage {
  return bySong(createSharedMemorySnapshotStorage<SongSnapshot>(config));
}
