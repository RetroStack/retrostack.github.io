/**
 * Chords, and the diatonic set for a key.
 *
 * The chord palette stamps three notes at once, which is exactly the voice count
 * of both chips — a chord that fits the palette also fits the hardware.
 *
 * Like scales, this is an editing aid only. The chord track steers snapping and
 * the stamp buttons; it is never consulted while rendering.
 */

import type { ChordQuality, SongKey } from "@/tools/chiptune/lib/types";
import { NOTE_NAMES, pitchClass, SEMITONES_PER_OCTAVE } from "@/tools/chiptune/lib/theory/pitch";
import { SCALE_INTERVALS } from "@/tools/chiptune/lib/theory/scales";

/** Semitone offsets from the chord root. */
export const CHORD_INTERVALS: Record<ChordQuality, readonly number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
  major7: [0, 4, 7, 11],
  minor7: [0, 3, 7, 10],
  dominant7: [0, 4, 7, 10],
  sus4: [0, 5, 7],
};

/** Suffix shown after the root, e.g. the `m` in `Am`. */
export const CHORD_SUFFIXES: Record<ChordQuality, string> = {
  major: "",
  minor: "m",
  diminished: "dim",
  augmented: "aug",
  major7: "maj7",
  minor7: "m7",
  dominant7: "7",
  sus4: "sus4",
};

/** Qualities the palette offers, simplest first. */
export const CHORD_ORDER: readonly ChordQuality[] = [
  "major",
  "minor",
  "dominant7",
  "minor7",
  "major7",
  "sus4",
  "diminished",
  "augmented",
];

/** Display name, e.g. `C`, `Am`, `G7`. */
export function chordLabel(root: number, quality: ChordQuality): string {
  return `${NOTE_NAMES[pitchClass(root)]}${CHORD_SUFFIXES[quality]}`;
}

/**
 * MIDI notes for a chord, voiced upward from `rootMidi`.
 *
 * `maxNotes` caps the result at the chip's voice count, dropping from the top —
 * a seventh chord on a three-voice chip loses its seventh, not its root.
 */
export function chordPitches(rootMidi: number, quality: ChordQuality, maxNotes = 3): number[] {
  return CHORD_INTERVALS[quality].slice(0, Math.max(1, maxNotes)).map((interval) => rootMidi + interval);
}

/** One entry of a key's diatonic chord set. */
export interface DiatonicChord {
  /** Roman numeral, upper case for major, lower for minor, with a degree sign for diminished. */
  numeral: string;
  /** Pitch class 0..11. */
  root: number;
  quality: ChordQuality;
  label: string;
}

const MAJOR_NUMERALS = ["I", "ii", "iii", "IV", "V", "vi", "vii°"];
const MINOR_NUMERALS = ["i", "ii°", "III", "iv", "v", "VI", "VII"];

/**
 * Triads built on each degree of a key.
 *
 * Only seven-note scales have a conventional diatonic set; pentatonic, blues and
 * chromatic keys fall back to the parent major or minor so the palette still has
 * something sensible to offer.
 */
export function diatonicChords(key: SongKey): DiatonicChord[] {
  const isMinorish = key.scale === "naturalMinor" || key.scale === "harmonicMinor" || key.scale === "pentatonicMinor";
  const parentScale = SCALE_INTERVALS[key.scale].length === 7 ? key.scale : isMinorish ? "naturalMinor" : "major";
  const intervals = SCALE_INTERVALS[parentScale];
  const numerals = isMinorish ? MINOR_NUMERALS : MAJOR_NUMERALS;

  return intervals.map((interval, degree) => {
    // Build the triad by stacking scale degrees, then read back its actual shape.
    const third = intervals[(degree + 2) % 7] - interval;
    const fifth = intervals[(degree + 4) % 7] - interval;
    const thirdSemitones = pitchClass(third);
    const fifthSemitones = pitchClass(fifth);

    let quality: ChordQuality = "major";
    if (thirdSemitones === 3 && fifthSemitones === 6) quality = "diminished";
    else if (thirdSemitones === 3) quality = "minor";
    else if (fifthSemitones === 8) quality = "augmented";

    const root = pitchClass(key.root + interval);
    return {
      numeral: numerals[degree] ?? String(degree + 1),
      root,
      quality,
      label: chordLabel(root, quality),
    };
  });
}

/**
 * The four chords most pop songs are built from: I, IV, V and vi (or i, iv, v
 * and VI in a minor key).
 *
 * This is what the beginner-facing palette shows by default.
 */
export function commonChords(key: SongKey): DiatonicChord[] {
  const all = diatonicChords(key);
  return [all[0], all[3], all[4], all[5]].filter(Boolean);
}

/** Whether a note belongs to a chord, ignoring octave. */
export function isChordTone(midi: number, root: number, quality: ChordQuality): boolean {
  const offset = pitchClass(midi - root);
  return CHORD_INTERVALS[quality].some((interval) => pitchClass(interval) === offset);
}

/**
 * Nearest chord tone to a note, ties resolving upward.
 *
 * Used when the chord track is driving snapping, which is stricter than scale
 * lock and correspondingly harder to sound wrong with.
 */
export function snapToChord(midi: number, root: number, quality: ChordQuality): number {
  if (isChordTone(midi, root, quality)) return midi;

  for (let distance = 1; distance <= SEMITONES_PER_OCTAVE; distance++) {
    if (isChordTone(midi + distance, root, quality)) return midi + distance;
    if (isChordTone(midi - distance, root, quality)) return midi - distance;
  }
  return midi;
}
