/**
 * Storage contracts for Chiptune Studio.
 *
 * The song shape stored on disk is the domain `Song` plus one derived index
 * field. Keeping the derived value in the record rather than computing it on
 * read is what lets the library filter by chip without deserialising every song.
 */

import type { IEntityStorageExtended } from "@/core/lib/storage/entityStorageInterface";
import type { ISnapshotStorageBase, SnapshotBase } from "@/core/lib/storage/snapshotInterfaces";
import { DEFAULT_LENGTH_BARS, DEFAULT_MASTER, DEFAULT_TEMPO } from "@/tools/chiptune/lib/model/defaults";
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

/**
 * Strip the derived index fields, leaving the domain model.
 *
 * Written out field by field rather than by rest-destructuring the index away,
 * so adding something to `Song` forces a decision here instead of silently
 * riding along.
 *
 * Every field is defaulted rather than trusted, because a record can outlive the
 * release that added the field it is missing: `seedBuiltinSongs` only rewrites
 * the built-ins when `BUILTIN_SONGS_VERSION` changes, so a library seeded before
 * the chord track landed kept songs with no `chords` — and spreading that
 * `undefined` threw during render and took the whole editor down behind the
 * error boundary. Defaulting here covers both readers of stored songs, the
 * editor and the export page.
 */
export function fromSerializedSong(stored: SerializedSong): Song {
  return {
    schemaVersion: stored.schemaVersion ?? 1,
    metadata: stored.metadata,
    tempo: stored.tempo ?? { ...DEFAULT_TEMPO },
    lengthBars: stored.lengthBars ?? DEFAULT_LENGTH_BARS,
    // `null` is a real value here — "no key set" — so only an absent field falls
    // back, and it falls back to no key rather than inventing C major.
    key: stored.key === undefined ? null : stored.key,
    chords: stored.chords ?? [],
    sections: stored.sections ?? [],
    tracks: stored.tracks ?? [],
    patterns: stored.patterns ?? {},
    instruments: stored.instruments ?? {},
    master: stored.master ?? { ...DEFAULT_MASTER },
  };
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
