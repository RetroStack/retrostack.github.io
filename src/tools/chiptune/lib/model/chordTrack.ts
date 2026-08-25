/**
 * The chord track.
 *
 * A global key stops you playing a note that is not in the key. It does not
 * stop you playing a note that is in the key but wrong over the chord you are
 * on — which is most of the ways a beginner's melody goes sour, and the reason
 * "scale lock" alone is a weaker promise than it sounds.
 *
 * A chord track fixes that by making "in key" mean "correct right here". The
 * chord under a row decides which notes the roll offers, what the stamp
 * palette produces, and what snapping rounds to.
 *
 * Pure lookups over `Song.chords`, kept apart from the reducers so the roll can
 * ask "what is playing at this row?" without importing the whole edit layer.
 *
 * @module tools/chiptune/lib/model/chordTrack
 */

import { chordLabel, chordPitches, isChordTone, snapToChord } from "@/tools/chiptune/lib/theory/chords";
import { isInScale, snapToScale } from "@/tools/chiptune/lib/theory/scales";
import type { ChordEvent, Song, SongKey } from "@/tools/chiptune/lib/types";

/** Chords in playing order. Stored order is not guaranteed by the schema. */
export function sortedChords(song: Song): ChordEvent[] {
  return [...song.chords].sort((a, b) => a.startRow - b.startRow);
}

/**
 * The chord sounding at a row, or null.
 *
 * A chord runs for its own length and no further: a gap between chords is a
 * real state — the part of the song with no harmony written for it — and
 * pretending the previous chord continues would put scale lock in charge of
 * bars nobody has decided about yet.
 */
export function chordAt(song: Song, row: number): ChordEvent | null {
  for (const chord of sortedChords(song)) {
    if (row < chord.startRow) break;
    if (row < chord.startRow + chord.lengthRows) return chord;
  }
  return null;
}

/** Whether a chord would overlap one already on the track. */
export function chordOverlaps(song: Song, startRow: number, lengthRows: number, ignoreId?: string): boolean {
  return song.chords.some(
    (chord) =>
      chord.id !== ignoreId && startRow < chord.startRow + chord.lengthRows && chord.startRow < startRow + lengthRows,
  );
}

/**
 * The pitch classes a note may use at this row.
 *
 * The chord if there is one, the key if there is not, and everything if there
 * is neither — the roll dims what is left out rather than refusing it, so this
 * is guidance and never a lock.
 */
export function allowedPitchClasses(song: Song, row: number): Set<number> | null {
  const chord = chordAt(song, row);
  if (chord) {
    return new Set(chordPitches(chord.root + 60, chord.quality, 4).map((pitch) => pitch % 12));
  }
  if (song.key) {
    const classes = new Set<number>();
    for (let pitch = 0; pitch < 12; pitch += 1) if (isInScale(pitch, song.key)) classes.add(pitch);
    return classes;
  }
  return null;
}

/** Whether a pitch is one the harmony at this row suggests. */
export function fitsHarmony(song: Song, row: number, pitch: number): boolean {
  const chord = chordAt(song, row);
  if (chord) return isChordTone(pitch, chord.root, chord.quality);
  return song.key ? isInScale(pitch, song.key) : true;
}

/**
 * The nearest pitch the harmony suggests.
 *
 * Chord first, then key, then the pitch unchanged. This is what "snap to key"
 * calls, and it is the whole reason a chord track is worth more than a global
 * scale: over a progression, the right answer moves.
 */
export function snapToHarmony(song: Song, row: number, pitch: number): number {
  const chord = chordAt(song, row);
  if (chord) return snapToChord(pitch, chord.root, chord.quality);
  return song.key ? snapToScale(pitch, song.key) : pitch;
}

/** The chord's name, for the lane and for a tooltip. */
export function labelOf(chord: ChordEvent): string {
  return chordLabel(chord.root, chord.quality);
}

/**
 * The pitches a chord stamp lays down.
 *
 * Three, because that is exactly what one chip holds: a four-note voicing would
 * have its fourth note dropped by the voice allocator and reported as an issue,
 * which is a strange thing for the tool's own button to produce.
 */
export function stampPitches(chord: ChordEvent, octave: number): number[] {
  return chordPitches(chord.root + octave * 12, chord.quality, 3);
}

/**
 * Where the next chord should go and how long it should be.
 *
 * One bar, starting at the end of the last chord — the shape a progression
 * almost always has, so adding one is a single click rather than a form.
 */
export function nextChordSlot(song: Song, rowsPerBar: number): { startRow: number; lengthRows: number } {
  const chords = sortedChords(song);
  const last = chords[chords.length - 1];
  return { startRow: last ? last.startRow + last.lengthRows : 0, lengthRows: rowsPerBar };
}

/** Whether the key's own scale is what a row falls back to, for the roll's dimming. */
export function harmonySource(song: Song, row: number): "chord" | "key" | "none" {
  if (chordAt(song, row)) return "chord";
  return song.key ? "key" : "none";
}

export interface HarmonySpan {
  /** Pattern-local rows, so the roll can draw them without converting. */
  startRow: number;
  /** Exclusive. */
  endRow: number;
  /** Pitch classes to highlight, or null to highlight nothing. */
  classes: Set<number> | null;
  label: string | null;
}

/**
 * The harmony across a pattern, as spans the roll can paint.
 *
 * A pattern is edited in the context of one clip, so its local row zero sits at
 * that clip's start on the song timeline — which is what makes "the chord under
 * this column" answerable at all. Adjacent spans with the same pitch classes
 * are merged, so a roll under a single chord costs one fill rather than one per
 * row.
 */
export function harmonySpans(song: Song, clipStartRow: number, lengthRows: number): HarmonySpan[] {
  const spans: HarmonySpan[] = [];

  for (let localRow = 0; localRow < lengthRows; localRow += 1) {
    const chord = chordAt(song, clipStartRow + localRow);
    const classes = allowedPitchClasses(song, clipStartRow + localRow);
    const label = chord ? labelOf(chord) : null;
    const previous = spans[spans.length - 1];

    if (previous && previous.label === label && sameClasses(previous.classes, classes)) {
      previous.endRow = localRow + 1;
      continue;
    }
    spans.push({ startRow: localRow, endRow: localRow + 1, classes, label });
  }

  return spans;
}

function sameClasses(a: Set<number> | null, b: Set<number> | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.size !== b.size) return false;
  for (const value of a) if (!b.has(value)) return false;
  return true;
}

export type { SongKey };
