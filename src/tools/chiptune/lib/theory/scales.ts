/**
 * Scales, and snapping notes into them.
 *
 * Scale lock is the single largest "can't sound wrong" lever for someone who
 * does not read music: pick a key, and the piano roll dims every row outside it
 * while new notes land on the nearest note that belongs.
 *
 * This is strictly an editing aid. Nothing here is consulted while rendering —
 * a song whose key is later changed still sounds exactly as it did.
 */

import type { ScaleId, SongKey } from "@/tools/chiptune/lib/types";
import { pitchClass, SEMITONES_PER_OCTAVE } from "@/tools/chiptune/lib/theory/pitch";

/** Semitone offsets from the root, ascending, one octave. */
export const SCALE_INTERVALS: Record<ScaleId, readonly number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  pentatonicMajor: [0, 2, 4, 7, 9],
  pentatonicMinor: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

/** Human-facing names, ordered roughly by how approachable they are. */
export const SCALE_LABELS: Record<ScaleId, string> = {
  major: "Major (happy)",
  naturalMinor: "Minor (sad)",
  harmonicMinor: "Harmonic Minor (dramatic)",
  dorian: "Dorian (jazzy minor)",
  phrygian: "Phrygian (Spanish)",
  mixolydian: "Mixolydian (bluesy major)",
  pentatonicMajor: "Pentatonic Major (safe)",
  pentatonicMinor: "Pentatonic Minor (safe)",
  blues: "Blues",
  chromatic: "Chromatic (no restriction)",
};

/** Scale ids in the order the picker should show them. */
export const SCALE_ORDER: readonly ScaleId[] = [
  "major",
  "naturalMinor",
  "pentatonicMajor",
  "pentatonicMinor",
  "blues",
  "dorian",
  "mixolydian",
  "phrygian",
  "harmonicMinor",
  "chromatic",
];

/** Pitch classes belonging to a key, as a lookup set. */
export function scalePitchClasses(key: SongKey): Set<number> {
  const classes = new Set<number>();
  for (const interval of SCALE_INTERVALS[key.scale]) {
    classes.add(pitchClass(key.root + interval));
  }
  return classes;
}

/** Whether a MIDI note belongs to a key, ignoring octave. */
export function isInScale(midi: number, key: SongKey): boolean {
  return scalePitchClasses(key).has(pitchClass(midi));
}

/**
 * Nearest note in the key.
 *
 * Searches outward from the original pitch. Ties resolve upward, which keeps a
 * drawn melody from sagging when several notes land between scale degrees.
 * Returns the input unchanged when the scale is chromatic or already contains it.
 */
export function snapToScale(midi: number, key: SongKey): number {
  const classes = scalePitchClasses(key);
  if (classes.has(pitchClass(midi))) return midi;

  for (let distance = 1; distance <= SEMITONES_PER_OCTAVE; distance++) {
    if (classes.has(pitchClass(midi + distance))) return midi + distance;
    if (classes.has(pitchClass(midi - distance))) return midi - distance;
  }
  // Unreachable for any non-empty scale, but a scale table could be edited badly.
  return midi;
}

/**
 * Scale degree of a note within a key, 1-based, or `null` if it is outside.
 *
 * Shown next to note names for anyone learning why a note fits.
 */
export function scaleDegree(midi: number, key: SongKey): number | null {
  const offset = pitchClass(midi - key.root);
  const index = SCALE_INTERVALS[key.scale].indexOf(offset);
  return index === -1 ? null : index + 1;
}
