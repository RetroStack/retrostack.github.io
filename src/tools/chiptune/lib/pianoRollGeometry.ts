/**
 * Where notes sit in the piano roll.
 *
 * Pure arithmetic with no canvas, so the layout, hit-testing and drag rules are
 * unit-testable — a canvas is opaque to every test that is not a screenshot,
 * and the parts most likely to be wrong here are exactly the parts a screenshot
 * cannot explain.
 *
 * Rows run left to right, pitch runs bottom to top, which is how every piano
 * roll since the player piano has been drawn.
 */

import { pitchClass } from "@/tools/chiptune/lib/theory/pitch";
import type { Note } from "@/tools/chiptune/lib/types";

export interface PianoRollScale {
  /** Horizontal pixels per row. */
  pixelsPerRow: number;
  /** Vertical pixels per semitone. */
  keyHeight: number;
  /** MIDI pitch drawn at the very top of the view. */
  topPitch: number;
  /** How many semitones are visible. */
  visiblePitches: number;
}

/** Semitones in an octave that are black keys — the ones drawn darker. */
const BLACK_KEYS = new Set([1, 3, 6, 8, 10]);

export function isBlackKey(pitch: number): boolean {
  return BLACK_KEYS.has(pitchClass(pitch));
}

/** Vertical stops, in pixels per semitone. */
export const KEY_HEIGHTS = [6, 8, 10, 12, 16, 20, 24] as const;
export const DEFAULT_KEY_HEIGHT_INDEX = 2;

/** How much of the keyboard a fresh view shows: five octaves from C2. */
export const DEFAULT_TOP_PITCH = 96;
export const DEFAULT_VISIBLE_PITCHES = 60;

export const LOWEST_PITCH = 0;
export const HIGHEST_PITCH = 127;

export function pitchToY(pitch: number, scale: PianoRollScale): number {
  return (scale.topPitch - pitch) * scale.keyHeight;
}

/** Which pitch a y coordinate falls on. Clamped to the MIDI range. */
export function yToPitch(y: number, scale: PianoRollScale): number {
  if (scale.keyHeight <= 0) return scale.topPitch;
  const pitch = scale.topPitch - Math.floor(y / scale.keyHeight);
  return Math.max(LOWEST_PITCH, Math.min(HIGHEST_PITCH, pitch));
}

export function rowToX(row: number, scale: PianoRollScale): number {
  return row * scale.pixelsPerRow;
}

export function xToRow(x: number, scale: PianoRollScale): number {
  return scale.pixelsPerRow > 0 ? x / scale.pixelsPerRow : 0;
}

export function rollWidth(lengthRows: number, scale: PianoRollScale): number {
  return rowToX(lengthRows, scale);
}

export function rollHeight(scale: PianoRollScale): number {
  return scale.visiblePitches * scale.keyHeight;
}

/** The lowest pitch still on screen, for drawing only the rows that show. */
export function bottomPitch(scale: PianoRollScale): number {
  return scale.topPitch - scale.visiblePitches + 1;
}

/**
 * Where to scroll the roll so a pattern's notes are the part you can see.
 *
 * The roll draws `visiblePitches` keys — five octaves, 600px at the default key
 * height — into a pane about half that tall, and a scroll container starts at
 * the top. So opening a clip showed the two highest octaves, which is where
 * almost nothing is ever written, and the notes sat below the fold. Centring
 * their own span is what makes a clip open on its music.
 *
 * Returns null when there is nothing to aim at, so the caller can leave the
 * scroll position alone rather than jumping to the top.
 */
export function rollScrollTop(
  pitches: readonly number[],
  scale: PianoRollScale,
  viewportHeight: number,
): number | null {
  if (pitches.length === 0 || viewportHeight <= 0 || scale.keyHeight <= 0) return null;

  let lowest = pitches[0];
  let highest = pitches[0];
  for (const pitch of pitches) {
    if (pitch < lowest) lowest = pitch;
    if (pitch > highest) highest = pitch;
  }

  // `pitchToY` gives a key's top edge and higher pitches sit higher, so the span
  // runs from the highest note's top to the lowest note's bottom.
  const middle = (pitchToY(highest, scale) + pitchToY(lowest, scale) + scale.keyHeight) / 2;
  const furthest = Math.max(0, rollHeight(scale) - viewportHeight);
  return Math.max(0, Math.min(furthest, Math.round(middle - viewportHeight / 2)));
}

export interface NoteRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A note's rectangle, with a floor so a one-row note is still visible and hittable. */
/** The alpha of the faintest note, at no velocity, and of a note at full velocity. */
const FAINTEST_ALPHA = 0x4d;
const FULL_ALPHA = 0xcc;

/**
 * How solid a note is filled, as the two hex digits after its colour: a note
 * at full velocity as every note was, a softer one fainter, and none so faint
 * that it is not seen.
 */
export function velocityAlpha(velocity: number): string {
  const held = Math.max(0, Math.min(1, velocity));
  return Math.round(FAINTEST_ALPHA + (FULL_ALPHA - FAINTEST_ALPHA) * held).toString(16).padStart(2, "0");
}

export function noteRect(note: Note, scale: PianoRollScale): NoteRect {
  return {
    x: rowToX(note.startRow, scale),
    y: pitchToY(note.pitch, scale),
    width: Math.max(3, rowToX(Math.max(1, note.lengthRows), scale)),
    height: scale.keyHeight,
  };
}

/**
 * The note under a point, latest first.
 *
 * Later notes are drawn on top, so a click on overlapping notes should reach the
 * one the user can actually see.
 */
export function noteAt(notes: readonly Note[], row: number, pitch: number): Note | null {
  for (let index = notes.length - 1; index >= 0; index--) {
    const note = notes[index];
    if (note.pitch !== pitch) continue;
    if (row >= note.startRow && row < note.startRow + Math.max(1, note.lengthRows)) return note;
  }
  return null;
}

/** How wide, in rows, the grab handle at a note's right edge is. */
export const RESIZE_HANDLE_ROWS = 0.35;

/** Whether a point is in a note's resize handle rather than its body. */
export function isOnResizeHandle(note: Note, row: number, scale: PianoRollScale): boolean {
  const end = note.startRow + Math.max(1, note.lengthRows);
  // In pixels the handle must stay grabbable at any zoom, so it is the larger of
  // a fixed row fraction and six pixels' worth of rows.
  const handleRows = Math.max(RESIZE_HANDLE_ROWS, scale.pixelsPerRow > 0 ? 6 / scale.pixelsPerRow : 0);
  return row >= end - Math.min(handleRows, Math.max(1, note.lengthRows)) && row < end;
}

/**
 * Keep a note inside its pattern.
 *
 * A note running past the pattern's last row would be cut at the boundary and
 * retriggered on the next pass, which is never what someone drawing it meant.
 * Clamping here means the renderer never sees the invalid state.
 */
export function clampNoteToPattern(
  startRow: number,
  lengthRows: number,
  patternLengthRows: number,
): { startRow: number; lengthRows: number } {
  const limit = Math.max(1, patternLengthRows);
  const start = Math.max(0, Math.min(Math.round(startRow), limit - 1));
  const length = Math.max(1, Math.min(Math.round(lengthRows), limit - start));
  return { startRow: start, lengthRows: length };
}
