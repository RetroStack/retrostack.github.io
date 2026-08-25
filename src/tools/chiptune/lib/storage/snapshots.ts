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

import { openSharedDatabase } from "@/core/lib/storage/database";
import { promisifyRequest, promisifyTransaction } from "@/core/lib/storage/idb";
import { DEFAULT_MAX_SNAPSHOTS, generateSnapshotId } from "@/core/lib/storage/snapshotUtils";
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

class IndexedDbSongSnapshotStorage implements ISongSnapshotStorage {
  private async store(mode: IDBTransactionMode): Promise<{ db: IDBDatabase; store: IDBObjectStore } | null> {
    const { db, success } = await openSharedDatabase();
    if (!success || !db) return null;
    const transaction = db.transaction([CHIPTUNE_SNAPSHOTS_STORE], mode);
    return { db, store: transaction.objectStore(CHIPTUNE_SNAPSHOTS_STORE) };
  }

  async save(snapshot: SongSnapshot): Promise<void> {
    const handle = await this.store("readwrite");
    if (!handle) return;
    handle.store.put(snapshot);
    await promisifyTransaction(handle.store.transaction, "Save snapshot");
  }

  async getForEntity(entityId: string): Promise<SongSnapshot[]> {
    const handle = await this.store("readonly");
    if (!handle) return [];
    const snapshots = await promisifyRequest<SongSnapshot[]>(
      handle.store.index("by-song").getAll(entityId),
    );
    // Newest first, which is the order the snapshot list shows.
    return snapshots.sort((a, b) => b.createdAt - a.createdAt);
  }

  async getForSong(songId: string): Promise<SongSnapshot[]> {
    return this.getForEntity(songId);
  }

  async getById(id: string): Promise<SongSnapshot | null> {
    const handle = await this.store("readonly");
    if (!handle) return null;
    return (await promisifyRequest<SongSnapshot | undefined>(handle.store.get(id))) ?? null;
  }

  async delete(id: string): Promise<void> {
    const handle = await this.store("readwrite");
    if (!handle) return;
    handle.store.delete(id);
    await promisifyTransaction(handle.store.transaction, "Delete snapshot");
  }

  async deleteAllForEntity(entityId: string): Promise<void> {
    const snapshots = await this.getForEntity(entityId);
    const handle = await this.store("readwrite");
    if (!handle) return;
    for (const snapshot of snapshots) handle.store.delete(snapshot.id);
    await promisifyTransaction(handle.store.transaction, "Delete snapshots");
  }

  async deleteAllForSong(songId: string): Promise<void> {
    return this.deleteAllForEntity(songId);
  }

  async rename(id: string, newName: string): Promise<void> {
    const snapshot = await this.getById(id);
    if (!snapshot) return;
    await this.save({ ...snapshot, name: newName });
  }

  async getCount(entityId: string): Promise<number> {
    return (await this.getForEntity(entityId)).length;
  }

  async isAtCapacity(entityId: string): Promise<boolean> {
    return (await this.getCount(entityId)) >= DEFAULT_MAX_SNAPSHOTS;
  }

  getMaxSnapshots(): number {
    return DEFAULT_MAX_SNAPSHOTS;
  }
}

export const songSnapshotStorage: ISongSnapshotStorage = new IndexedDbSongSnapshotStorage();

/**
 * An in-memory snapshot store, for tests and for the localStorage fallback path
 * where snapshots are not persisted at all.
 */
export function createMemorySnapshotStorage(): ISongSnapshotStorage {
  let snapshots: SongSnapshot[] = [];

  const forSong = (songId: string) =>
    snapshots.filter((snapshot) => snapshot.songId === songId).sort((a, b) => b.createdAt - a.createdAt);

  return {
    async save(snapshot) {
      snapshots = [...snapshots.filter((entry) => entry.id !== snapshot.id), snapshot];
    },
    async getForEntity(entityId) {
      return forSong(entityId);
    },
    async getForSong(songId) {
      return forSong(songId);
    },
    async getById(id) {
      return snapshots.find((snapshot) => snapshot.id === id) ?? null;
    },
    async delete(id) {
      snapshots = snapshots.filter((snapshot) => snapshot.id !== id);
    },
    async deleteAllForEntity(entityId) {
      snapshots = snapshots.filter((snapshot) => snapshot.songId !== entityId);
    },
    async deleteAllForSong(songId) {
      snapshots = snapshots.filter((snapshot) => snapshot.songId !== songId);
    },
    async rename(id, newName) {
      snapshots = snapshots.map((snapshot) => (snapshot.id === id ? { ...snapshot, name: newName } : snapshot));
    },
    async getCount(entityId) {
      return forSong(entityId).length;
    },
    async isAtCapacity(entityId) {
      return forSong(entityId).length >= DEFAULT_MAX_SNAPSHOTS;
    },
    getMaxSnapshots() {
      return DEFAULT_MAX_SNAPSHOTS;
    },
  };
}
