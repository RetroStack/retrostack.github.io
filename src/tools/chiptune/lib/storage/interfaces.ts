/**
 * Storage contracts for Chiptune Studio.
 *
 * The song shape stored on disk is the domain `Song` plus one derived index
 * field. Keeping the derived value in the record rather than computing it on
 * read is what lets the library filter by chip without deserialising every song.
 */

import type { IEntityStorageExtended } from "@/core/lib/storage/entityStorageInterface";
import type { ISnapshotStorageBase, SnapshotBase } from "@/core/lib/storage/snapshotInterfaces";
import type { ChipKind, Song } from "@/tools/chiptune/lib/types";

/** A song as stored, with its index fields. */
export interface SerializedSong extends Song {
  /**
   * Which chips the song uses, sorted and joined — `"ay"`, `"sid"` or
   * `"ay+sid"`. Indexed, so the library's chip filter is a range query rather
   * than a full scan.
   */
  chipsKey: string;
}

/** Derive the indexed chip key from a song's tracks. */
export function chipsKeyFor(song: Song): string {
  const chips = new Set<ChipKind>(song.tracks.map((track) => track.chip));
  return [...chips].sort().join("+");
}

/** Add the derived index fields to a song. */
export function toSerializedSong(song: Song): SerializedSong {
  return { ...song, chipsKey: chipsKeyFor(song) };
}

export interface IChiptuneStorage extends IEntityStorageExtended<SerializedSong> {
  /** Which backend actually served this session, for the storage warning banner. */
  readonly backend?: "indexeddb" | "localstorage";
  search(query: string): Promise<SerializedSong[]>;
  getAvailableChipKeys(): Promise<string[]>;
}

/** A saved point in a song's editing history. */
export interface SongSnapshot extends SnapshotBase {
  songId: string;
  /** The full song at that moment; songs are small enough to store whole. */
  song: Song;
  /** Shown in the snapshot list without deserialising the song. */
  trackCount: number;
  noteCount: number;
}

export interface ISongSnapshotStorage extends ISnapshotStorageBase<SongSnapshot> {
  /** Tool-vocabulary alias for `getForEntity`. */
  getForSong(songId: string): Promise<SongSnapshot[]>;
  deleteAllForSong(songId: string): Promise<void>;
}
