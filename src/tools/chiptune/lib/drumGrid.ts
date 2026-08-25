/**
 * The step sequencer.
 *
 * Drums on a piano roll is the single most confusing thing a beginner meets in
 * a music tool: a kick is not a pitch, and putting it on a keyboard axis asks
 * someone to know that a kick "is" C-1 before they can place one. A pattern
 * flagged `editorMode: "drums"` is drawn instead as a grid — one row per drum,
 * one column per step, click to toggle — which is how every drum machine since
 * 1980 has worked and needs no explanation at all.
 *
 * Underneath it is still notes: a drum lane is a fixed pitch, so the same
 * pattern can be opened either way and the renderer never learns a second
 * format. Pure, so the mapping is testable without a DOM.
 *
 * @module tools/chiptune/lib/drumGrid
 */

import type { InstrumentId, Note, Pattern } from "@/tools/chiptune/lib/types";

export interface DrumLane {
  id: string;
  /** What it is called on screen. */
  name: string;
  /**
   * The pitch its notes carry.
   *
   * Arbitrary but fixed, and spaced far enough apart that a lane's notes are
   * still legible if the pattern is opened as a piano roll. Chosen to match the
   * General MIDI percussion map, so a MIDI export lands on the right sounds.
   */
  pitch: number;
  /** Preset id per chip, so a lane sounds right on whichever track holds it. */
  presets: { ay: InstrumentId; sid: InstrumentId };
}

/**
 * The four lanes, top to bottom.
 *
 * Four rather than eight: both chips have three voices, so a fifth simultaneous
 * drum could not sound anyway, and a grid you can take in at a glance is worth
 * more than one that covers a kit nobody can play.
 */
export const DRUM_LANES: readonly DrumLane[] = [
  { id: "hat-open", name: "Open Hat", pitch: 46, presets: { ay: "ay-hat-open", sid: "sid-hat" } },
  { id: "hat", name: "Hi-Hat", pitch: 42, presets: { ay: "ay-hat-closed", sid: "sid-hat" } },
  { id: "snare", name: "Snare", pitch: 38, presets: { ay: "ay-snare", sid: "sid-snare" } },
  { id: "kick", name: "Kick", pitch: 36, presets: { ay: "ay-kick", sid: "sid-kick" } },
];

/** How long a drum hit is. One row: a drum is a hit, not a held note. */
export const DRUM_NOTE_ROWS = 1;

export function laneOfPitch(pitch: number): DrumLane | null {
  return DRUM_LANES.find((lane) => lane.pitch === pitch) ?? null;
}

export function laneById(id: string): DrumLane | null {
  return DRUM_LANES.find((lane) => lane.id === id) ?? null;
}

/**
 * How many steps a pattern shows, and how many rows each covers.
 *
 * A step is a sixteenth note — the grid every drum machine uses — so at the
 * default four rows per beat one step is one row. A pattern written at a finer
 * resolution keeps its rows; the grid just spans more of them per step.
 */
export function stepRows(rowsPerBeat: number): number {
  return Math.max(1, Math.round(rowsPerBeat / 4));
}

export function stepCount(pattern: Pattern, rowsPerBeat: number): number {
  return Math.max(1, Math.ceil(pattern.lengthRows / stepRows(rowsPerBeat)));
}

export function stepToRow(step: number, rowsPerBeat: number): number {
  return step * stepRows(rowsPerBeat);
}

export function rowToStep(row: number, rowsPerBeat: number): number {
  return Math.floor(row / stepRows(rowsPerBeat));
}

/**
 * Which cells of the grid are filled.
 *
 * Keyed `laneId:step`. A note that is not on a drum pitch simply does not
 * appear — the grid shows what it can show rather than inventing a lane, and
 * the Issues panel is where a stranded note gets reported.
 */
export function drumGridCells(pattern: Pattern, rowsPerBeat: number): Map<string, Note> {
  const cells = new Map<string, Note>();

  for (const note of pattern.notes) {
    const lane = laneOfPitch(note.pitch);
    if (!lane) continue;
    cells.set(cellKey(lane.id, rowToStep(note.startRow, rowsPerBeat)), note);
  }

  return cells;
}

export function cellKey(laneId: string, step: number): string {
  return `${laneId}:${step}`;
}

/**
 * Notes in the pattern that the drum grid cannot show.
 *
 * Opening a melodic pattern in drums mode should say so rather than appear
 * empty, which would read as "my notes are gone".
 */
export function notesOutsideGrid(pattern: Pattern): Note[] {
  return pattern.notes.filter((note) => laneOfPitch(note.pitch) === null);
}

/** Every fourth step starts a beat, which is where the grid draws its accent. */
export function isBeatStep(step: number): boolean {
  return step % 4 === 0;
}

/** Every sixteenth step starts a bar at the usual four-four subdivision. */
export function isBarStep(step: number, beatsPerBar: number): boolean {
  return step % Math.max(1, beatsPerBar * 4) === 0;
}
