/**
 * The open song as an agent reads it: what the arrangement, the chord lane,
 * the pattern editor and the inspector show, as JSON.
 *
 * Pitches are given as the editor names them (`C-4`, `A#3`) beside their
 * MIDI numbers, and positions as rows beside the bar and beat the ruler shows.
 *
 * @module tools/chiptune/lib/agent/editor/describe
 */

import { AgentToolError } from "@/core/agent/lib/registry";
import { drumGridCells, DRUM_LANES, cellKey, notesOutsideGrid, stepCount } from "@/tools/chiptune/lib/drumGrid";
import { formatDuration } from "@/tools/chiptune/lib/library/listItem";
import { resolveSongEndRow, resolveSongTimeline, rowsPerBar } from "@/tools/chiptune/lib/model/arrangement";
import { formatBarBeat, rowsToSeconds } from "@/tools/chiptune/lib/model/position";
import { barNumberOf } from "@/tools/chiptune/lib/model/sectionMarkers";
import { allocateVoices } from "@/tools/chiptune/lib/model/voiceAllocator";
import { chordLabel } from "@/tools/chiptune/lib/theory/chords";
import { midiToName, nameToMidi, NOTE_NAMES } from "@/tools/chiptune/lib/theory/pitch";
import { SCALE_LABELS } from "@/tools/chiptune/lib/theory/scales";
import type { Note, Pattern, Song } from "@/tools/chiptune/lib/types";

/** Notes returned per call unless the agent asks for fewer. */
export const NOTES_PAGE = 200;

/** A pitch from an agent: a note name as the editor writes it, or a MIDI number. */
export function parsePitch(text: string): number {
  const trimmed = text.trim();
  const midi = /^\d{1,3}$/.test(trimmed) ? Number(trimmed) : nameToMidi(trimmed);
  if (midi === null || midi < 0 || midi > 127) {
    throw new AgentToolError("invalid-input", `"${text}" is not a pitch; give a name such as C-4, C#4 or Db4, or a MIDI number 0-127.`);
  }
  return midi;
}

export function describeNote(note: Note, voice?: number | null) {
  return {
    id: note.id,
    startRow: note.startRow,
    lengthRows: note.lengthRows,
    pitch: midiToName(note.pitch),
    midi: note.pitch,
    instrumentId: note.instrumentId,
    velocity: note.velocity,
    ...(voice !== undefined ? { voice } : {}),
    ...(note.voiceLock !== undefined ? { voiceLock: note.voiceLock } : {}),
    ...(note.slideToNextSemitones !== undefined ? { slideToNextSemitones: note.slideToNextSemitones } : {}),
  };
}

/** Which clips play each pattern, keyed by pattern id. */
function clipsByPattern(song: Song): Map<string, string[]> {
  const playedBy = new Map<string, string[]>();
  for (const track of song.tracks) {
    for (const clip of track.clips) playedBy.set(clip.patternId, [...(playedBy.get(clip.patternId) ?? []), clip.id]);
  }
  return playedBy;
}

function describePatternSummary(pattern: Pattern, playedBy: readonly string[]) {
  return {
    id: pattern.id,
    name: pattern.name,
    lengthRows: pattern.lengthRows,
    editorMode: pattern.editorMode,
    notes: pattern.notes.length,
    instruments: [...new Set(pattern.notes.map((note) => note.instrumentId))],
    playedBy,
  };
}

/** The song's structure: settings, tracks with their clips, patterns, instruments, chords and section markers. */
export function describeSongStructure(song: Song) {
  const timeline = resolveSongTimeline(song);
  const endRow = resolveSongEndRow(song);
  const playedBy = clipsByPattern(song);
  const at = (row: number) => formatBarBeat(row, song.tempo);

  return {
    name: song.metadata.name,
    author: song.metadata.author ?? null,
    description: song.metadata.description ?? null,
    tempo: { ...song.tempo },
    key: song.key ? { root: NOTE_NAMES[song.key.root], scale: song.key.scale, label: `${NOTE_NAMES[song.key.root]} ${SCALE_LABELS[song.key.scale]}` } : null,
    /** 0 when the song's length follows its arrangement. */
    lengthBars: song.lengthBars,
    endRow,
    bars: Math.ceil(endRow / rowsPerBar(song)),
    duration: formatDuration(rowsToSeconds(endRow, song.tempo)),
    master: { ...song.master },
    tracks: song.tracks.map((track) => {
      const scheduled = timeline.get(track.id) ?? [];
      return {
        id: track.id,
        name: track.name,
        chip: track.chip,
        chipConfig: track.chipConfig,
        volume: track.volume,
        pan: track.pan,
        muted: track.muted,
        soloed: track.soloed,
        clips: track.clips.map((clip) => {
          const span = scheduled.find((entry) => entry.clipId === clip.id);
          return {
            id: clip.id,
            patternId: clip.patternId,
            pattern: song.patterns[clip.patternId]?.name ?? null,
            startRow: clip.startRow,
            at: at(clip.startRow),
            endRow: span?.endRow ?? clip.startRow,
            loopMode: clip.loopMode,
            repeats: clip.repeats,
            transposeSemitones: clip.transposeSemitones,
            truncated: span?.truncated ?? false,
          };
        }),
      };
    }),
    patterns: Object.values(song.patterns).map((pattern) => describePatternSummary(pattern, playedBy.get(pattern.id) ?? [])),
    instruments: Object.values(song.instruments).map(({ id, name, chip, category }) => ({ id, name, chip, category })),
    chords: song.chords.map((chord) => ({
      id: chord.id,
      startRow: chord.startRow,
      lengthRows: chord.lengthRows,
      at: at(chord.startRow),
      label: chordLabel(chord.root, chord.quality),
      root: NOTE_NAMES[chord.root],
      quality: chord.quality,
    })),
    /** The markers over the ruler, in the order they come: each starts on its bar. */
    sections: song.sections.map((section) => ({ id: section.id, name: section.name, bar: barNumberOf(song, section.startRow), startRow: section.startRow })),
  };
}

/** The drum grid as text: a string per lane, a character per step, `x` for a hit and `.` for none. */
export function drumSteps(pattern: Pattern, rowsPerBeat: number): Record<string, string> {
  const steps = stepCount(pattern, rowsPerBeat);
  const cells = drumGridCells(pattern, rowsPerBeat);
  return Object.fromEntries(
    DRUM_LANES.map((lane) => [lane.id, Array.from({ length: steps }, (_, step) => (cells.has(cellKey(lane.id, step)) ? "x" : ".")).join("")]),
  );
}

/**
 * One pattern and a page of its notes, ordered by row and then pitch.
 *
 * Each note carries the chip voice the roll colours it by; `dropped` lists
 * the notes past the chip's three voices, which the roll shows struck out
 * and the chip never plays. A drum pattern also comes as its grid.
 */
export function describePattern(song: Song, patternId: string, options: { offset?: number; limit?: number } = {}) {
  const pattern = song.patterns[patternId];
  if (!pattern) throw new AgentToolError("not-found", `No pattern "${patternId}" in this song (see chiptune_get_song).`);
  const sorted = [...pattern.notes].sort((a, b) => a.startRow - b.startRow || a.pitch - b.pitch);
  const { assignment, dropped } = allocateVoices(pattern.notes);
  const offset = options.offset ?? 0;
  const limit = options.limit ?? NOTES_PAGE;
  const page = sorted.slice(offset, offset + limit);
  return {
    ...describePatternSummary(pattern, clipsByPattern(song).get(pattern.id) ?? []),
    color: pattern.color,
    dropped,
    ...(pattern.editorMode === "drums"
      ? { drums: drumSteps(pattern, song.tempo.rowsPerBeat), notesOffGrid: notesOutsideGrid(pattern).length }
      : {}),
    offset,
    notes: page.map((note) => describeNote(note, assignment.get(note.id) ?? null)),
    nextOffset: offset + page.length < sorted.length ? offset + page.length : null,
  };
}
