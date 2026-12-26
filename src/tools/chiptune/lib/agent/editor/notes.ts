/**
 * Writing a pattern's notes for an agent: as text in the authoring notation,
 * as edits to single notes, or as drum steps.
 *
 * Each call is one history entry, made from the reducers the piano roll and
 * the drum grid use. Everything an agent asks for is checked before anything
 * changes, so a call that fails changes nothing.
 *
 * @module tools/chiptune/lib/agent/editor/notes
 */

import { AgentToolError } from "@/core/agent/lib/registry";
import { parsePitch } from "@/tools/chiptune/lib/agent/editor/describe";
import { findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";
import { notes as notesFromText } from "@/tools/chiptune/lib/content/dsl";
import { cellKey, DRUM_LANES, DRUM_NOTE_ROWS, drumGridCells, laneById, stepCount, stepToRow } from "@/tools/chiptune/lib/drumGrid";
import { addDrumHit } from "@/tools/chiptune/lib/model/editorActions";
import { createNote } from "@/tools/chiptune/lib/model/defaults";
import { setSlideToNext } from "@/tools/chiptune/lib/model/editorActions";
import { addNote, removeNote, removeNotes, setNotesVelocity, updateNote, updatePattern, upsertInstrument, type SongEdit } from "@/tools/chiptune/lib/model/reducers";
import { clampMidi } from "@/tools/chiptune/lib/theory/pitch";
import type { ChipKind, Note, Pattern, Song } from "@/tools/chiptune/lib/types";
import { errorMessage } from "@/core/lib/errors";
import { newId } from "@/core/lib/id";
import { formatCount } from "@/core/lib/utils/formatting";

const aChip = (chip: ChipKind) => (chip === "ay" ? "an AY" : "a SID");

export function patternOf(song: Song, patternId: string): Pattern {
  const pattern = song.patterns[patternId];
  if (!pattern) throw new AgentToolError("not-found", `No pattern "${patternId}" in this song (see chiptune_get_song).`);
  return pattern;
}

/** The chip a pattern sounds on: its first clip's track's, as the drum grid and roll follow the clip. */
export function chipOfPattern(song: Song, patternId: string): ChipKind | null {
  return song.tracks.find((track) => track.clips.some((clip) => clip.patternId === patternId))?.chip ?? null;
}

/**
 * The song with an instrument ready to write with: one of the song's, or a
 * preset copied in under its own id, as a drum hit copies its lane's.
 */
function withInstrument(song: Song, patternId: string, instrumentId: string): Song {
  const instrument = song.instruments[instrumentId] ?? findPreset(instrumentId);
  if (!instrument) {
    throw new AgentToolError("not-found", `No instrument or preset "${instrumentId}" (see chiptune_get_song and chiptune_list_presets).`);
  }
  const chip = chipOfPattern(song, patternId);
  if (chip && chip !== instrument.chip) {
    throw new AgentToolError(
      "conflict",
      `"${instrument.name}" is ${aChip(instrument.chip)} instrument, but this pattern plays on ${aChip(chip)} track.`,
    );
  }
  return song.instruments[instrumentId] ? song : upsertInstrument(song, instrument).song;
}

function rowInPattern(pattern: Pattern, row: number, where: string): void {
  if (row >= pattern.lengthRows) {
    throw new AgentToolError(
      "invalid-input",
      `${where} is at row ${row}, past the pattern's ${pattern.lengthRows} rows; lengthen it with chiptune_edit_pattern first.`,
    );
  }
}

export interface NoteVoice {
  /** One token per row: a note name, `[C-4 E-4 G-4]` for a chord, `.` to hold, `-` to stop. */
  text: string;
  instrumentId?: string;
  transpose?: number;
}

/** Write notes from text, replacing the pattern's notes or adding to them. */
export function writeNotes(
  song: Song,
  patternId: string,
  voices: readonly NoteVoice[],
  options: { replace: boolean; startRow?: number; instrumentId: string | null },
): SongEdit & { added: string[] } {
  const pattern = patternOf(song, patternId);
  const offset = options.startRow ?? 0;
  let working = song;
  const written: Note[] = [];

  voices.forEach((voice, index) => {
    const instrumentId = voice.instrumentId ?? options.instrumentId;
    if (!instrumentId) throw new AgentToolError("invalid-input", `voices[${index}] has no instrument to play it; give instrumentId.`);
    working = withInstrument(working, patternId, instrumentId);

    let parsed: Note[];
    try {
      parsed = notesFromText(voice.text, { instrumentId, transpose: voice.transpose });
    } catch (caught) {
      throw new AgentToolError("invalid-input", `voices[${index}]: ${errorMessage(caught, "unreadable")}.`);
    }
    for (const note of parsed) {
      const startRow = note.startRow + offset;
      rowInPattern(pattern, startRow, `A note in voices[${index}]`);
      written.push({
        ...note,
        id: newId(),
        startRow,
        pitch: clampMidi(note.pitch),
        // A note written to run to the loop point stops there, as the renderer stops it.
        lengthRows: Math.min(note.lengthRows, pattern.lengthRows - startRow),
      });
    }
  });

  const notes = options.replace ? written : [...pattern.notes, ...written];
  const label = `${options.replace ? "Wrote" : "Added"} ${formatCount(written.length, "note")}`;
  return { ...updatePattern(working, patternId, { notes }, label), added: written.map((note) => note.id) };
}

export interface NoteEdits {
  add?: { startRow: number; pitch: string; lengthRows?: number; instrumentId?: string; velocity?: number; slide?: boolean }[];
  /** A move changes startRow or pitch; a resize changes lengthRows; velocity is how hard the note is played; slide glides it into the next. */
  update?: { id: string; startRow?: number; pitch?: string; lengthRows?: number; velocity?: number; slide?: boolean }[];
  remove?: string[];
}

/** Add, move, resize and delete single notes, as the roll's drawing, dragging and erasing do. */
export function editNotes(
  song: Song,
  patternId: string,
  edits: NoteEdits,
  defaults: { instrumentId: string | null; lengthRows: number },
): SongEdit & { added: string[] } {
  const pattern = patternOf(song, patternId);
  const known = new Set(pattern.notes.map((note) => note.id));
  const removed = new Set(edits.remove ?? []);
  for (const id of [...removed, ...(edits.update ?? []).map((change) => change.id)]) {
    if (!known.has(id)) throw new AgentToolError("not-found", `No note "${id}" in this pattern (see chiptune_get_pattern).`);
  }
  for (const change of edits.update ?? []) {
    if (removed.has(change.id)) throw new AgentToolError("invalid-input", `Note "${change.id}" is both moved and removed.`);
    if (change.startRow !== undefined) rowInPattern(pattern, change.startRow, `Note "${change.id}"`);
  }
  const adds = (edits.add ?? []).map((note, index) => {
    rowInPattern(pattern, note.startRow, `add[${index}]`);
    const instrumentId = note.instrumentId ?? defaults.instrumentId;
    if (!instrumentId) throw new AgentToolError("invalid-input", `add[${index}] has no instrument to play it; give instrumentId.`);
    return { ...note, pitch: parsePitch(note.pitch), instrumentId };
  });
  const updates = (edits.update ?? []).map((change) => ({ ...change, pitch: change.pitch === undefined ? undefined : parsePitch(change.pitch) }));

  let working = song;
  const labels: string[] = [];
  const apply = (edit: SongEdit) => {
    working = edit.song;
    labels.push(edit.label);
  };

  const ids = [...removed];
  if (ids.length > 0) apply(ids.length === 1 ? removeNote(working, patternId, ids[0]) : removeNotes(working, patternId, ids));
  // Slides are made last, once every note is where the call puts it.
  const slid: { id: string; on: boolean }[] = [];
  for (const { id, pitch, startRow, lengthRows, velocity, slide } of updates) {
    if (slide !== undefined) slid.push({ id, on: slide });
    const moved = pitch !== undefined || startRow !== undefined;
    const placed = moved || lengthRows !== undefined;
    // The velocity alone is the toolbar's Velocity box, and is named as that is.
    if (velocity !== undefined && !placed) {
      apply(setNotesVelocity(working, patternId, [id], velocity));
      continue;
    }
    if (slide !== undefined && !placed) continue;
    const changes: Partial<Note> = {
      ...(startRow !== undefined ? { startRow } : {}),
      ...(pitch !== undefined ? { pitch } : {}),
      ...(lengthRows !== undefined ? { lengthRows } : {}),
      ...(velocity !== undefined ? { velocity } : {}),
    };
    apply(updateNote(working, patternId, id, changes, moved ? "Moved note" : "Resized note"));
  }
  const added: string[] = [];
  for (const note of adds) {
    working = withInstrument(working, patternId, note.instrumentId);
    const created = createNote({
      startRow: note.startRow,
      pitch: note.pitch,
      lengthRows: note.lengthRows ?? defaults.lengthRows,
      instrumentId: note.instrumentId,
      ...(note.velocity !== undefined ? { velocity: note.velocity } : {}),
    });
    apply(addNote(working, patternId, created));
    added.push(created.id);
    if (note.slide !== undefined) slid.push({ id: created.id, on: note.slide });
  }

  const off = slid.filter((entry) => !entry.on).map((entry) => entry.id);
  const on = slid.filter((entry) => entry.on).map((entry) => entry.id);
  if (off.length > 0) apply(setSlideToNext(working, patternId, off, false));
  if (on.length > 0) {
    const made = setSlideToNext(working, patternId, on, true);
    const stranded = on.find((id) => made.slides[id] === undefined);
    if (stranded !== undefined) throw new AgentToolError("invalid-input", `Note "${stranded}" has no other note on its voice to slide into.`);
    apply(made);
  }

  if (labels.length === 0) throw new AgentToolError("invalid-input", "Nothing to change: give add, update or remove.");
  const count = removed.size + updates.length + adds.length;
  return { song: working, label: labels.length === 1 ? labels[0] : `Edited ${formatCount(count, "note")}`, added };
}

export const DRUM_LANE_IDS = DRUM_LANES.map((lane) => lane.id) as [string, ...string[]];

/**
 * Set whole drum lanes from step strings, as clicking the grid's cells does.
 *
 * A lane string shorter than the grid leaves the rest of that lane empty;
 * lanes not given are left as they are. Hits use the lane's preset for the
 * pattern's chip, copied into the song on first use.
 */
export function setDrumSteps(song: Song, patternId: string, given: Readonly<Record<string, string | undefined>>): SongEdit {
  const pattern = patternOf(song, patternId);
  const rowsPerBeat = song.tempo.rowsPerBeat;
  const steps = stepCount(pattern, rowsPerBeat);
  const lanes = Object.entries(given).filter((entry): entry is [string, string] => entry[1] !== undefined);
  if (lanes.length === 0) throw new AgentToolError("invalid-input", `Give at least one lane: ${DRUM_LANE_IDS.join(", ")}.`);
  for (const [laneId, text] of lanes) {
    if (!laneById(laneId)) throw new AgentToolError("invalid-input", `No drum lane "${laneId}"; the lanes are ${DRUM_LANE_IDS.join(", ")}.`);
    if (!/^[x.]*$/.test(text)) throw new AgentToolError("invalid-input", `Lane "${laneId}": write x for a hit and . for none.`);
    if (text.length > steps) throw new AgentToolError("invalid-input", `Lane "${laneId}" has ${text.length} steps; this pattern has ${steps}.`);
  }

  const chip = chipOfPattern(song, patternId) ?? "ay";
  const cells = drumGridCells(pattern, rowsPerBeat);
  let working = song;
  for (const [laneId, text] of lanes) {
    const lane = laneById(laneId);
    if (!lane) continue;
    for (let step = 0; step < steps; step++) {
      const hit = cells.get(cellKey(lane.id, step));
      if (text[step] === "x" && !hit) {
        working = addDrumHit(working, patternId, { startRow: stepToRow(step, rowsPerBeat), pitch: lane.pitch, lengthRows: DRUM_NOTE_ROWS }, lane.presets[chip]).song;
      } else if (text[step] !== "x" && hit) {
        working = removeNote(working, patternId, hit.id).song;
      }
    }
  }
  return { song: working, label: "Changed drum steps" };
}
