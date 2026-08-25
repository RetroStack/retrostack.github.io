/**
 * Writing songs as text.
 *
 * Thirty-two bars of note objects hand-authored as JSON is hundreds of lines
 * with no way to spot a wrong pitch. A compact row string is readable at a
 * glance, diffs meaningfully, and makes the demo songs — and half the tests in
 * this tool — say what they mean:
 *
 * ```ts
 * pattern("bass", 16, "C-2 . . . G-1 . . . A#1 . . . F-1 . . .")
 * ```
 *
 * One token per row. `.` holds whatever is sounding, `-` cuts it, a note name
 * starts a new note, and `[C-4 E-4 G-4]` starts a chord. Pitch names use the
 * tracker convention the rest of this tool uses, where the dash in `C-4` is
 * padding so every name is three characters wide.
 */

import { nameToMidi } from "@/tools/chiptune/lib/theory/pitch";
import { createNote, createPattern } from "@/tools/chiptune/lib/model/defaults";
import type { Note, Pattern } from "@/tools/chiptune/lib/types";

export interface NotesOptions {
  instrumentId: string;
  /** 0..1, applied to every note the spec produces. */
  velocity?: number;
  /** Added to every pitch, for writing a part once and transposing it. */
  transpose?: number;
  /** Prefix for generated ids, so a failing test names the note it means. */
  idPrefix?: string;
}

/**
 * One row per token, with a bracketed chord counting as a single token even
 * though it contains spaces — `[C-4 E-4 G-4]` reads far better than
 * `[C-4+E-4+G-4]`, and a chord occupies one row either way.
 */
function tokenise(spec: string): string[] {
  return spec.trim().match(/\[[^\]]*\]|\S+/g) ?? [];
}

/** A row token that holds whatever is already sounding. */
const HOLD = ".";
/** Row tokens that stop whatever is sounding. */
const CUTS = new Set(["-", "---", "===", "off"]);

interface PendingNote {
  note: Note;
  /** Row this note started on, to compute its length when it ends. */
  startRow: number;
}

/**
 * Compile one voice's row string into notes.
 *
 * Throws on an unparseable token rather than skipping it: a typo in a demo song
 * should fail loudly at build time, not quietly drop a note nobody notices.
 */
export function notes(spec: string, options: NotesOptions): Note[] {
  const tokens = tokenise(spec);
  const produced: Note[] = [];
  let pending: PendingNote[] = [];
  let index = 0;

  const closeAll = (endRow: number) => {
    for (const entry of pending) {
      entry.note.lengthRows = Math.max(1, endRow - entry.startRow);
      produced.push(entry.note);
    }
    pending = [];
  };

  for (let row = 0; row < tokens.length; row++) {
    const token = tokens[row];
    if (token === HOLD) continue;
    if (CUTS.has(token)) {
      closeAll(row);
      continue;
    }

    closeAll(row);

    const chord = token.startsWith("[") && token.endsWith("]");
    // Inside a chord, a space separates notes just as a comma or plus does.
    const names = chord ? token.slice(1, -1).split(/[,+\s]+/) : [token];

    for (const name of names) {
      const trimmed = name.trim();
      if (!trimmed) continue;

      const pitch = nameToMidi(trimmed);
      if (pitch === null) {
        throw new Error(`Unrecognised note "${trimmed}" at row ${row}`);
      }

      index += 1;
      pending.push({
        startRow: row,
        note: createNote({
          id: `${options.idPrefix ?? "n"}-${index}`,
          startRow: row,
          lengthRows: 1,
          pitch: pitch + (options.transpose ?? 0),
          instrumentId: options.instrumentId,
          velocity: options.velocity ?? 1,
        }),
      });
    }
  }

  closeAll(tokens.length);
  return produced.sort((a, b) => a.startRow - b.startRow || a.pitch - b.pitch);
}

export interface PatternOptions extends NotesOptions {
  /** Extra row strings layered on top, each with its own instrument. */
  layers?: { spec: string; instrumentId: string; velocity?: number; transpose?: number }[];
  color?: string;
  editorMode?: Pattern["editorMode"];
}

/**
 * Build a whole pattern from one or more row strings.
 *
 * Layers exist because a drum part is naturally written as one line per drum,
 * and merging them here keeps the note list in one pattern where the chip's
 * three voices can be allocated across the lot.
 */
export function pattern(name: string, lengthRows: number, spec: string, options: PatternOptions): Pattern {
  const base = notes(spec, options);
  const layered = (options.layers ?? []).flatMap((layer, layerIndex) =>
    notes(layer.spec, {
      instrumentId: layer.instrumentId,
      velocity: layer.velocity,
      transpose: layer.transpose,
      idPrefix: `${options.idPrefix ?? "n"}-l${layerIndex}`,
    }),
  );

  const all = [...base, ...layered];
  const overlong = all.filter((note) => note.startRow + note.lengthRows > lengthRows);
  for (const note of overlong) {
    // Trimming rather than throwing: a part written to run to the loop point is
    // normal, and cutting at the boundary is exactly what the renderer does.
    note.lengthRows = Math.max(1, lengthRows - note.startRow);
  }

  return createPattern({
    name,
    lengthRows,
    notes: all.filter((note) => note.startRow < lengthRows),
    color: options.color,
    editorMode: options.editorMode,
  });
}

/**
 * Repeat a row string, for parts built from a short cell.
 *
 * `repeat("C-2 . . .", 4)` is far clearer than the same sixteen tokens written
 * out, and impossible to miscount.
 */
export function repeat(spec: string, times: number): string {
  return new Array(Math.max(1, times)).fill(spec.trim()).join(" ");
}

/** Row string for a run of rests, for padding a part out to a bar. */
export function rest(rows: number): string {
  return new Array(Math.max(0, rows)).fill(HOLD).join(" ");
}
