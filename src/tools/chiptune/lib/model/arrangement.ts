/**
 * Resolving a track's clips into a concrete timeline.
 *
 * This is the rule the whole arrangement view exists to express: a clip either
 * plays a fixed number of times and stops, or repeats until the next clip on its
 * track begins — or, if there is no next clip, until the song ends.
 *
 * A clip therefore stores only where it starts and how it loops. Its end is
 * computed here, every time. Storing an end row would go stale the moment the
 * next clip moved, and that staleness is invisible until playback sounds wrong.
 *
 * Pure and deterministic: this module ships inside the render worker.
 */

import type { Pattern, PatternId, Song, Track } from "@/tools/chiptune/lib/types";

/** What determined a clip's end row. */
export type ClipEndCause = "natural" | "next-clip" | "song-end";

/** A clip resolved against its neighbours and the song length. */
export interface ScheduledClip {
  clipId: string;
  patternId: PatternId;
  pattern: Pattern;
  startRow: number;
  /** Exclusive. Equal to `startRow` for a clip with nothing to play. */
  endRow: number;
  /** Whole passes of the pattern that fit. */
  fullRepeats: number;
  /** Rows of a cut-short final pass. Zero when the clip tiles cleanly. */
  partialRows: number;
  endedBy: ClipEndCause;
  /** True when a `once` clip wanted to run longer than it was allowed to. */
  truncated: boolean;
  transposeSemitones: number;
}

/** Rows in one bar, from the song's time signature. */
export function rowsPerBar(song: Song): number {
  return song.tempo.rowsPerBeat * song.tempo.beatsPerBar;
}

/**
 * Natural extent of a clip — how far it would reach with nothing in its way.
 *
 * An `untilNext` clip has no natural end, but it still counts for at least one
 * pass when sizing the song; otherwise a song made only of looping clips would
 * compute a zero length and play nothing.
 */
function naturalSpan(clip: { loopMode: string; repeats: number }, patternLength: number): number {
  if (patternLength <= 0) return 0;
  if (clip.loopMode === "once") return patternLength * Math.max(1, clip.repeats);
  return patternLength;
}

/**
 * Where the song ends, in rows.
 *
 * The larger of the explicit `lengthBars` and the furthest any track's content
 * naturally reaches, so "repeat until the song is completed" means the end of
 * the *longest* track rather than the end of this one.
 *
 * `lengthBars: 0` means "derive entirely from content".
 */
export function resolveSongEndRow(song: Song): number {
  const explicit = Math.max(0, song.lengthBars) * rowsPerBar(song);

  let contentEnd = 0;
  for (const track of song.tracks) {
    for (const clip of track.clips) {
      const pattern = song.patterns[clip.patternId];
      if (!pattern) continue;
      contentEnd = Math.max(contentEnd, clip.startRow + naturalSpan(clip, pattern.lengthRows));
    }
  }

  return Math.max(explicit, contentEnd);
}

/**
 * Resolve one track's clips into scheduled spans.
 *
 * Clips are sorted by start row first. Two clips sharing a start row is invalid
 * — the reducers prevent it and the validator rejects it on import — but if one
 * arrives anyway the later of the pair collapses to a zero-length span rather
 * than throwing, so a bad import is inspectable instead of fatal.
 *
 * Clips whose pattern is missing are skipped entirely.
 */
export function resolveTrackTimeline(
  track: Track,
  patterns: Record<PatternId, Pattern>,
  songEndRow: number,
): ScheduledClip[] {
  const ordered = [...track.clips].sort((a, b) => a.startRow - b.startRow || a.id.localeCompare(b.id));

  const scheduled: ScheduledClip[] = [];
  for (let i = 0; i < ordered.length; i++) {
    const clip = ordered[i];
    const pattern = patterns[clip.patternId];
    if (!pattern) continue;

    const nextClipStart = ordered[i + 1]?.startRow;
    // The clip runs until whichever comes first: the next clip, or the song end.
    const boundary = Math.min(nextClipStart ?? Number.POSITIVE_INFINITY, songEndRow);

    // A pattern with no rows has nothing to tile, so the clip collapses instead
    // of stretching to its boundary and silently occupying the track.
    const hasContent = pattern.lengthRows > 0;
    const span = naturalSpan(clip, pattern.lengthRows);
    const naturalEnd = !hasContent
      ? clip.startRow
      : clip.loopMode === "once"
        ? clip.startRow + span
        : Number.POSITIVE_INFINITY;

    const endRow = Math.max(clip.startRow, Math.min(naturalEnd, boundary));

    let endedBy: ClipEndCause;
    if (Number.isFinite(naturalEnd) && endRow === naturalEnd) {
      endedBy = "natural";
    } else if (nextClipStart !== undefined && endRow === nextClipStart) {
      endedBy = "next-clip";
    } else {
      endedBy = "song-end";
    }

    const playedRows = endRow - clip.startRow;
    const length = pattern.lengthRows;
    const fullRepeats = length > 0 ? Math.floor(playedRows / length) : 0;
    const partialRows = length > 0 ? playedRows % length : 0;

    scheduled.push({
      clipId: clip.id,
      patternId: clip.patternId,
      pattern,
      startRow: clip.startRow,
      endRow,
      fullRepeats,
      partialRows,
      endedBy,
      // Only a fixed-repeat clip can be cut short; a looping clip has no length
      // of its own to be cut short from.
      truncated: clip.loopMode === "once" && naturalEnd > endRow,
      transposeSemitones: clip.transposeSemitones,
    });
  }

  return scheduled;
}

/** Resolve every track at once, against a single song end row. */
export function resolveSongTimeline(song: Song): Map<string, ScheduledClip[]> {
  const songEndRow = resolveSongEndRow(song);
  const byTrack = new Map<string, ScheduledClip[]>();
  for (const track of song.tracks) {
    byTrack.set(track.id, resolveTrackTimeline(track, song.patterns, songEndRow));
  }
  return byTrack;
}

/**
 * Row inside the pattern that a scheduled clip is playing at an absolute row,
 * or `null` if the clip is not sounding then.
 *
 * This is the modulo that makes a clip tile.
 */
export function patternRowAt(scheduled: ScheduledClip, absoluteRow: number): number | null {
  if (absoluteRow < scheduled.startRow || absoluteRow >= scheduled.endRow) return null;
  const length = scheduled.pattern.lengthRows;
  if (length <= 0) return null;
  return (absoluteRow - scheduled.startRow) % length;
}

/** The scheduled clip sounding at an absolute row, if any. */
export function scheduledClipAt(scheduled: readonly ScheduledClip[], absoluteRow: number): ScheduledClip | null {
  for (const entry of scheduled) {
    if (absoluteRow >= entry.startRow && absoluteRow < entry.endRow) return entry;
  }
  return null;
}

/** A clip that resolved to nothing — drawn as a warning rather than played. */
export function isEmptySpan(scheduled: ScheduledClip): boolean {
  return scheduled.endRow <= scheduled.startRow;
}
