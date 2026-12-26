/**
 * Editing the piano roll from the keyboard.
 *
 * A canvas is opaque to assistive technology and unreachable without a pointer,
 * so the roll carries a parallel DOM layer and this module decides what each key
 * does. Pure, so the whole interaction is testable without a canvas, a pointer
 * or a DOM.
 *
 * The mapping keeps the vertical axis for navigating between notes — the
 * listbox convention, and what a screen reader user will try first — and gives
 * the horizontal axis to moving the focused note, which is the edit people
 * actually repeat. Shift turns horizontal into resize and vertical into
 * transpose.
 *
 * | Key | Does |
 * |---|---|
 * | ↑ / ↓ | Focus the previous / next note |
 * | Home / End | Focus the first / last note |
 * | ← / → | Move the focused note one snap step earlier / later |
 * | Shift ← / → | Shorten / lengthen it by one snap step |
 * | Shift ↑ / ↓ | Transpose it a semitone up / down |
 * | Enter | Add a note after the focused one, at the same pitch |
 * | Delete / Backspace | Remove the focused note |
 *
 * @module tools/chiptune/lib/rollKeyboard
 */

import { HIGHEST_PITCH, LOWEST_PITCH } from "@/tools/chiptune/lib/pianoRollGeometry";
import { barBeatOf } from "@/tools/chiptune/lib/model/position";
import { formatVelocity } from "@/tools/chiptune/lib/model/velocity";
import { midiToName } from "@/tools/chiptune/lib/theory/pitch";
import type { Note, SongTempo } from "@/tools/chiptune/lib/types";

export type RollKeyAction =
  | { kind: "focus"; noteId: string }
  | { kind: "move"; noteId: string; startRow: number; pitch: number }
  | { kind: "resize"; noteId: string; lengthRows: number }
  | { kind: "add"; startRow: number; pitch: number; lengthRows: number }
  | { kind: "remove"; noteId: string };

export interface RollKeyEvent {
  key: string;
  shiftKey: boolean;
}

export interface RollKeyContext {
  notes: readonly Note[];
  focusedId: string | null;
  /** Rows per snap step — how far one arrow press moves or resizes. */
  snapRows: number;
  /** The pattern's length, which nothing may be moved past. */
  patternRows: number;
  /** Length given to a note added from the keyboard. */
  defaultLengthRows: number;
  readOnly: boolean;
}

/**
 * Notes in the order the keyboard walks them.
 *
 * Time first, then pitch, so pressing down repeatedly reads the pattern the way
 * it plays rather than in whatever order the notes were drawn.
 */
export function navigationOrder(notes: readonly Note[]): Note[] {
  return [...notes].sort((a, b) => a.startRow - b.startRow || b.pitch - a.pitch || a.id.localeCompare(b.id));
}

const clampPitch = (pitch: number) => Math.max(LOWEST_PITCH, Math.min(HIGHEST_PITCH, pitch));

/** What a key press should do, or `null` when the roll does not handle that key. */
export function rollKeyAction(event: RollKeyEvent, context: RollKeyContext): RollKeyAction | null {
  const ordered = navigationOrder(context.notes);
  const index = ordered.findIndex((note) => note.id === context.focusedId);
  const focused = index >= 0 ? ordered[index] : null;
  const step = Math.max(1, Math.round(context.snapRows));

  // Navigation works on a read-only pattern; nothing below it does.
  switch (event.key) {
    case "ArrowDown":
      if (!event.shiftKey) return focusAt(ordered, index + 1);
      break;
    case "ArrowUp":
      if (!event.shiftKey) return focusAt(ordered, index <= 0 ? ordered.length - 1 : index - 1);
      break;
    case "Home":
      return focusAt(ordered, 0);
    case "End":
      return focusAt(ordered, ordered.length - 1);
  }

  if (context.readOnly) return null;

  switch (event.key) {
    case "ArrowUp":
    case "ArrowDown": {
      if (!focused) return null;
      const direction = event.key === "ArrowUp" ? 1 : -1;
      const pitch = clampPitch(focused.pitch + direction);
      if (pitch === focused.pitch) return null;
      return { kind: "move", noteId: focused.id, startRow: focused.startRow, pitch };
    }

    case "ArrowLeft":
    case "ArrowRight": {
      if (!focused) return null;
      const direction = event.key === "ArrowRight" ? 1 : -1;

      if (event.shiftKey) {
        // A note may not shrink to nothing, and may not run past the pattern's
        // loop boundary — the reducer would truncate it, silently.
        const maxLength = context.patternRows - focused.startRow;
        const lengthRows = Math.max(1, Math.min(maxLength, focused.lengthRows + direction * step));
        if (lengthRows === focused.lengthRows) return null;
        return { kind: "resize", noteId: focused.id, lengthRows };
      }

      const startRow = Math.max(0, Math.min(context.patternRows - focused.lengthRows, focused.startRow + direction * step));
      if (startRow === focused.startRow) return null;
      return { kind: "move", noteId: focused.id, startRow, pitch: focused.pitch };
    }

    case "Enter": {
      const lengthRows = Math.max(1, Math.round(context.defaultLengthRows));
      if (!focused) {
        // An empty pattern starts at the beginning on middle C, which is where
        // someone with no note to work from would otherwise have nothing to aim at.
        return { kind: "add", startRow: 0, pitch: 60, lengthRows: Math.min(lengthRows, context.patternRows) };
      }
      const startRow = focused.startRow + focused.lengthRows;
      if (startRow + 1 > context.patternRows) return null;
      return {
        kind: "add",
        startRow,
        pitch: focused.pitch,
        lengthRows: Math.min(lengthRows, context.patternRows - startRow),
      };
    }

    case "Delete":
    case "Backspace":
      return focused ? { kind: "remove", noteId: focused.id } : null;
  }

  return null;
}

function focusAt(ordered: readonly Note[], index: number): RollKeyAction | null {
  if (ordered.length === 0) return null;
  // Wrapping rather than stopping: a list this long is tedious to walk back up.
  const wrapped = ((index % ordered.length) + ordered.length) % ordered.length;
  return { kind: "focus", noteId: ordered[wrapped].id };
}

/**
 * A note in words.
 *
 * Read out by the live region and used as each option's accessible name, so it
 * has to carry everything the canvas conveys visually: what the note is, where
 * it starts, and how long it lasts.
 */
export function describeNote(note: Note, tempo: SongTempo): string {
  const { bar, beat } = barBeatOf(note.startRow, tempo);
  const beats = note.lengthRows / Math.max(1, tempo.rowsPerBeat);
  const length =
    beats >= 1 ? `${trimNumber(beats)} beat${beats === 1 ? "" : "s"}` : `${note.lengthRows} row${note.lengthRows === 1 ? "" : "s"}`;

  // How hard it is played, where that is not full: the roll shows it as a fainter note.
  const velocity = note.velocity < 1 ? `, velocity ${formatVelocity(note.velocity)}` : "";
  const slide = note.slideToNextSemitones ? ", slides into the next note" : "";
  return `${midiToName(note.pitch)}, bar ${bar} beat ${beat}, ${length}${velocity}${slide}`;
}

/** What the live region says after an action, or an empty string to stay quiet. */
export function describeAction(action: RollKeyAction, notes: readonly Note[], tempo: SongTempo): string {
  switch (action.kind) {
    case "focus":
    case "move":
    case "resize": {
      const note = notes.find((entry) => entry.id === action.noteId);
      return note ? describeNote(note, tempo) : "";
    }
    case "add":
      return `Added ${midiToName(action.pitch)} at bar ${barBeatOf(action.startRow, tempo).bar}`;
    case "remove": {
      const note = notes.find((entry) => entry.id === action.noteId);
      return note ? `Removed ${midiToName(note.pitch)}` : "Removed note";
    }
  }
}

/** Drop a trailing `.0` so "2 beats" does not read as "2.0 beats". */
function trimNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
}
