/**
 * Pitch conversions.
 *
 * MIDI note numbers are the single pitch representation in the model: integers,
 * exact, and what MIDI export needs anyway. Frequencies are derived at the last
 * moment, inside the chip drivers, because each chip turns a frequency into
 * register values using its own clock.
 *
 * Note names use the tracker convention — `C-4`, `A#3` — where the dash is a
 * placeholder keeping every name three characters wide so columns line up.
 * Middle C is `C-4` (MIDI 60), matching scientific pitch notation.
 */

/** MIDI note number of A440, the tuning reference. */
export const A4_MIDI = 69;

/** Concert pitch in Hz. */
export const A4_FREQUENCY = 440;

/** Lowest and highest MIDI note numbers the model accepts. */
export const MIN_MIDI = 0;
export const MAX_MIDI = 127;

export const SEMITONES_PER_OCTAVE = 12;

/** Sharp spellings, indexed by pitch class. */
export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

/** Clamp a note number into the representable range. */
export function clampMidi(midi: number): number {
  const rounded = Math.round(midi);
  if (rounded < MIN_MIDI) return MIN_MIDI;
  if (rounded > MAX_MIDI) return MAX_MIDI;
  return rounded;
}

/** Pitch class 0..11, where 0 is C. */
export function pitchClass(midi: number): number {
  return ((midi % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
}

/** Octave number, where MIDI 60 is octave 4. */
export function octaveOf(midi: number): number {
  return Math.floor(midi / SEMITONES_PER_OCTAVE) - 1;
}

/** Equal-tempered frequency of a MIDI note. Accepts fractional notes for glides. */
export function midiToFrequency(midi: number): number {
  return A4_FREQUENCY * 2 ** ((midi - A4_MIDI) / SEMITONES_PER_OCTAVE);
}

/** Inverse of {@link midiToFrequency}. Returns a fractional note number. */
export function frequencyToMidi(frequency: number): number {
  if (frequency <= 0) return MIN_MIDI;
  return A4_MIDI + SEMITONES_PER_OCTAVE * Math.log2(frequency / A4_FREQUENCY);
}

/** Tracker-style name, e.g. `C-4` or `A#3`. */
export function midiToName(midi: number): string {
  const name = NOTE_NAMES[pitchClass(midi)];
  const octave = octaveOf(midi);
  // Pad naturals with a dash so every name is three characters wide.
  return `${name.length === 1 ? `${name}-` : name}${octave}`;
}

/**
 * Parse a tracker-style or plain note name back to a MIDI number.
 *
 * Accepts `C-4`, `C4`, `c#4` and `Db4`; returns `null` for anything else so
 * callers can report a parse failure rather than silently getting note 0.
 *
 * A single dash is the tracker padding, so `C-2` is C in octave 2 — a negative
 * octave carries its own sign, as in `C--1` for MIDI 0.
 */
export function nameToMidi(name: string): number | null {
  const match = /^([A-Ga-g])([#b-]?)(-?\d+)$/.exec(name.trim());
  if (!match) return null;

  const [, letter, accidental, octaveText] = match;
  const naturals: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const base = naturals[letter.toUpperCase()];
  const offset = accidental === "#" ? 1 : accidental === "b" ? -1 : 0;
  const octave = Number.parseInt(octaveText, 10);

  const midi = (octave + 1) * SEMITONES_PER_OCTAVE + base + offset;
  if (midi < MIN_MIDI || midi > MAX_MIDI) return null;
  return midi;
}

/** Shift a note, clamped to the representable range rather than wrapping. */
export function transpose(midi: number, semitones: number): number {
  return clampMidi(midi + semitones);
}

/** Frequency ratio for a detune in cents. 100 cents is one semitone. */
export function centsToRatio(cents: number): number {
  return 2 ** (cents / (SEMITONES_PER_OCTAVE * 100));
}

/** Apply a cents offset to a note number, staying fractional for glides. */
export function applyCents(midi: number, cents: number): number {
  return midi + cents / 100;
}
