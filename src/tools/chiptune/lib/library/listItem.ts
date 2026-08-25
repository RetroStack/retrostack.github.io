/**
 * The shape the library grid works with.
 *
 * The shared card and grid components expect `LibraryItemBase` — id and name at
 * the top level — while a stored song keeps those under `metadata`. Rather than
 * reshape the domain model to suit the UI, songs are projected into a small view
 * model here, with the counts the card shows precomputed so rendering a page of
 * cards does not walk every pattern.
 */

import type { LibraryItemBase } from "@/core/library/lib/types";
import type { SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { resolveSongEndRow, rowsPerBar } from "@/tools/chiptune/lib/model/arrangement";

export interface SongListItem extends LibraryItemBase {
  song: SerializedSong;
  trackCount: number;
  patternCount: number;
  noteCount: number;
  /** `"ay"`, `"sid"` or `"ay+sid"`; empty for a song with no tracks. */
  chipsKey: string;
  bpm: number;
  /** Length in bars, derived when the song does not state one. */
  bars: number;
  /** Playing time in seconds, for the card's duration badge. */
  durationSeconds: number;
  author?: string;
}

/** Human-readable chip list, e.g. "AY + SID". */
export function formatChips(chipsKey: string): string {
  if (!chipsKey) return "No tracks";
  return chipsKey
    .split("+")
    .map((chip) => (chip === "ay" ? "AY" : "SID"))
    .join(" + ");
}

/** `m:ss`, the form every music player uses. */
export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, "0")}`;
}

/** Project a stored song into the library's view model. */
export function toSongListItem(song: SerializedSong): SongListItem {
  const patterns = Object.values(song.patterns);
  const endRow = resolveSongEndRow(song);
  const perBar = rowsPerBar(song);
  const rowsPerSecond = (song.tempo.bpm * song.tempo.rowsPerBeat) / 60;

  return {
    id: song.metadata.id,
    name: song.metadata.name,
    isPinned: song.metadata.isPinned,
    isBuiltIn: song.metadata.isBuiltIn,
    createdAt: song.metadata.createdAt,
    updatedAt: song.metadata.updatedAt,
    description: song.metadata.description,
    tags: song.metadata.tags,
    song,
    trackCount: song.tracks.length,
    patternCount: patterns.length,
    noteCount: patterns.reduce((total, pattern) => total + pattern.notes.length, 0),
    chipsKey: song.chipsKey,
    bpm: song.tempo.bpm,
    bars: perBar > 0 ? Math.ceil(endRow / perBar) : 0,
    durationSeconds: rowsPerSecond > 0 ? endRow / rowsPerSecond : 0,
    author: song.metadata.author,
  };
}
