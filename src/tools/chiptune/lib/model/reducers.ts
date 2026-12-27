/**
 * Every edit a song can undergo, as pure immutable operations.
 *
 * Each returns the new song **and a human label**, because the shared history
 * slider shows those labels — "Moved clip to bar 9" reads as a history you can
 * navigate, where an unlabelled row of ticks does not.
 *
 * Two invariants are enforced here rather than checked later, so the renderer
 * never sees a state it cannot play:
 *
 * - Clips on a track stay sorted by start row and never share one.
 * - A note never starts outside its pattern or runs past its end.
 *
 * Pure and deterministic: this ships inside the render worker's dependency tree.
 */

import type {
  ChipKind,
  ChordEvent,
  ChordId,
  Clip,
  ClipLoopMode,
  Instrument,
  Note,
  Pattern,
  PatternId,
  SectionId,
  SectionMarker,
  Song,
  SongKey,
  Track,
  TrackId,
} from "@/tools/chiptune/lib/types";
import { clampMidi } from "@/tools/chiptune/lib/theory/pitch";
import { chordLabel } from "@/tools/chiptune/lib/theory/chords";
import {
  createClip,
  createPattern,
  createTrack,
  MAX_LENGTH_BARS,
  songRowsPerBar,
  MAX_BPM,
  MIN_BPM,
} from "@/tools/chiptune/lib/model/defaults";
import { defaultInstrumentFor } from "@/tools/chiptune/lib/audio/instruments/presets";
import { midiToName } from "@/tools/chiptune/lib/theory/pitch";
import { formatVelocity } from "@/tools/chiptune/lib/model/velocity";
import { barStartOf, DEFAULT_SECTION_NAME, SECTION_COLORS } from "@/tools/chiptune/lib/model/sectionMarkers";
import { newId } from "@/core/lib/id";

/** A song plus a description of what changed. */
export interface SongEdit {
  song: Song;
  label: string;
}

function edit(song: Song, label: string): SongEdit {
  return { song: { ...song, metadata: { ...song.metadata, updatedAt: Date.now() } }, label };
}

/** Bar number a row falls in, one-based, for readable labels. */
function barOf(song: Song, row: number): number {
  return Math.floor(row / songRowsPerBar(song)) + 1;
}

function replaceTrack(song: Song, trackId: TrackId, update: (track: Track) => Track): Song {
  return { ...song, tracks: song.tracks.map((track) => (track.id === trackId ? update(track) : track)) };
}

function replacePattern(song: Song, patternId: PatternId, update: (pattern: Pattern) => Pattern): Song {
  const pattern = song.patterns[patternId];
  if (!pattern) return song;
  return { ...song, patterns: { ...song.patterns, [patternId]: update(pattern) } };
}

/**
 * Sort clips and drop any that collide on a start row.
 *
 * A collision means the later clip would resolve to a zero-length span, so it is
 * dropped at the point of edit rather than left to confuse the arrangement view.
 */
function normaliseClips(clips: Clip[]): Clip[] {
  const sorted = [...clips].sort((a, b) => a.startRow - b.startRow || a.id.localeCompare(b.id));
  const result: Clip[] = [];
  for (const clip of sorted) {
    if (result.length > 0 && result[result.length - 1].startRow === clip.startRow) continue;
    result.push(clip);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Tracks
// ---------------------------------------------------------------------------

export function addTrack(song: Song, chip: ChipKind): SongEdit {
  const track = createTrack(chip, song.tracks.length);
  const instrument = defaultInstrumentFor(chip);
  return edit(
    {
      ...song,
      tracks: [...song.tracks, track],
      instruments: { ...song.instruments, [instrument.id]: instrument },
    },
    `Added ${chip === "ay" ? "AY" : "SID"} track`,
  );
}

export function removeTrack(song: Song, trackId: TrackId): SongEdit {
  const track = song.tracks.find((entry) => entry.id === trackId);
  return edit(
    { ...song, tracks: song.tracks.filter((entry) => entry.id !== trackId) },
    `Deleted track ${track?.name ?? ""}`.trim(),
  );
}

export function updateTrack(song: Song, trackId: TrackId, changes: Partial<Track>, label?: string): SongEdit {
  const track = song.tracks.find((entry) => entry.id === trackId);
  return edit(
    replaceTrack(song, trackId, (existing) => ({ ...existing, ...changes })),
    label ?? `Changed track ${track?.name ?? ""}`.trim(),
  );
}

export function moveTrack(song: Song, trackId: TrackId, toIndex: number): SongEdit {
  const from = song.tracks.findIndex((track) => track.id === trackId);
  if (from === -1) return edit(song, "Moved track");

  const tracks = [...song.tracks];
  const [moved] = tracks.splice(from, 1);
  tracks.splice(Math.max(0, Math.min(tracks.length, toIndex)), 0, moved);
  return edit({ ...song, tracks }, `Moved track ${moved.name}`);
}

// ---------------------------------------------------------------------------
// Patterns
// ---------------------------------------------------------------------------

export function addPattern(song: Song, overrides: Partial<Pattern> = {}): SongEdit & { patternId: PatternId } {
  const pattern = createPattern({ lengthRows: songRowsPerBar(song), ...overrides });
  const result = edit({ ...song, patterns: { ...song.patterns, [pattern.id]: pattern } }, `Added pattern ${pattern.name}`);
  return { ...result, patternId: pattern.id };
}

export function updatePattern(song: Song, patternId: PatternId, changes: Partial<Pattern>, label?: string): SongEdit {
  const pattern = song.patterns[patternId];
  return edit(
    replacePattern(song, patternId, (existing) => ({ ...existing, ...changes })),
    label ?? `Changed pattern ${pattern?.name ?? ""}`.trim(),
  );
}

/**
 * Resize a pattern's loop.
 *
 * Notes outside the new length are dropped rather than left invisible: the
 * pattern editor cannot show them, and the sequencer would ignore them anyway.
 */
export function setPatternLength(song: Song, patternId: PatternId, lengthRows: number): SongEdit {
  const length = Math.max(1, Math.round(lengthRows));
  return edit(
    replacePattern(song, patternId, (pattern) => ({
      ...pattern,
      lengthRows: length,
      notes: pattern.notes
        .filter((note) => note.startRow < length)
        .map((note) => ({ ...note, lengthRows: Math.min(note.lengthRows, length - note.startRow) })),
    })),
    `Set pattern length to ${length} rows`,
  );
}

export function removePattern(song: Song, patternId: PatternId): SongEdit {
  const pattern = song.patterns[patternId];
  const patterns = { ...song.patterns };
  delete patterns[patternId];

  // Clips referencing it go too, so no track is left with a clip that cannot play.
  return edit(
    {
      ...song,
      patterns,
      tracks: song.tracks.map((track) => ({
        ...track,
        clips: track.clips.filter((clip) => clip.patternId !== patternId),
      })),
    },
    `Deleted pattern ${pattern?.name ?? ""}`.trim(),
  );
}

// ---------------------------------------------------------------------------
// Clips
// ---------------------------------------------------------------------------

export function addClip(song: Song, trackId: TrackId, patternId: PatternId, startRow: number): SongEdit {
  const clip = createClip(patternId, { startRow: Math.max(0, Math.round(startRow)) });
  return edit(
    replaceTrack(song, trackId, (track) => ({ ...track, clips: normaliseClips([...track.clips, clip]) })),
    `Added clip at bar ${barOf(song, clip.startRow)}`,
  );
}

export function moveClip(song: Song, trackId: TrackId, clipId: string, startRow: number): SongEdit {
  const row = Math.max(0, Math.round(startRow));
  return edit(
    replaceTrack(song, trackId, (track) => ({
      ...track,
      clips: normaliseClips(track.clips.map((clip) => (clip.id === clipId ? { ...clip, startRow: row } : clip))),
    })),
    `Moved clip to bar ${barOf(song, row)}`,
  );
}

export function updateClip(song: Song, trackId: TrackId, clipId: string, changes: Partial<Clip>, label?: string): SongEdit {
  return edit(
    replaceTrack(song, trackId, (track) => ({
      ...track,
      clips: normaliseClips(track.clips.map((clip) => (clip.id === clipId ? { ...clip, ...changes } : clip))),
    })),
    label ?? "Changed clip",
  );
}

export function setClipLoopMode(song: Song, trackId: TrackId, clipId: string, loopMode: ClipLoopMode): SongEdit {
  return updateClip(
    song,
    trackId,
    clipId,
    { loopMode },
    loopMode === "untilNext" ? "Set clip to repeat" : "Set clip to play once",
  );
}

export function setClipRepeats(song: Song, trackId: TrackId, clipId: string, repeats: number): SongEdit {
  const count = Math.max(1, Math.round(repeats));
  return updateClip(song, trackId, clipId, { repeats }, `Set clip to ${count} repeats`);
}

export function removeClip(song: Song, trackId: TrackId, clipId: string): SongEdit {
  return edit(
    replaceTrack(song, trackId, (track) => ({ ...track, clips: track.clips.filter((clip) => clip.id !== clipId) })),
    "Deleted clip",
  );
}

// ---------------------------------------------------------------------------
// Notes
// ---------------------------------------------------------------------------

/** Keep a note inside its pattern; the renderer must never see one that is not. */
function clampNote(note: Note, pattern: Pattern): Note {
  const startRow = Math.max(0, Math.min(pattern.lengthRows - 1, Math.round(note.startRow)));
  const maxLength = pattern.lengthRows - startRow;
  return {
    ...note,
    startRow,
    lengthRows: Math.max(1, Math.min(maxLength, Math.round(note.lengthRows))),
    pitch: clampMidi(note.pitch),
    velocity: Math.max(0, Math.min(1, note.velocity)),
  };
}

export function addNote(song: Song, patternId: PatternId, note: Note): SongEdit {
  const pattern = song.patterns[patternId];
  if (!pattern) return edit(song, "Added note");

  const clamped = clampNote(note, pattern);
  return edit(
    replacePattern(song, patternId, (existing) => ({ ...existing, notes: [...existing.notes, clamped] })),
    `Added note ${midiToName(clamped.pitch)}`,
  );
}

export function updateNote(song: Song, patternId: PatternId, noteId: string, changes: Partial<Note>, label?: string): SongEdit {
  const pattern = song.patterns[patternId];
  if (!pattern) return edit(song, label ?? "Changed note");

  const existing = pattern.notes.find((note) => note.id === noteId);
  const merged = existing ? clampNote({ ...existing, ...changes }, pattern) : null;

  return edit(
    replacePattern(song, patternId, (current) => ({
      ...current,
      notes: current.notes.map((note) => (note.id === noteId && merged ? merged : note)),
    })),
    label ?? (merged ? `Moved note to ${midiToName(merged.pitch)}` : "Changed note"),
  );
}

/** How hard the given notes are played, from nothing to full: one step, however many notes. */
export function setNotesVelocity(song: Song, patternId: PatternId, noteIds: readonly string[], velocity: number): SongEdit {
  const ids = new Set(noteIds);
  const clamped = Math.max(0, Math.min(1, velocity));
  return edit(
    replacePattern(song, patternId, (current) => ({
      ...current,
      notes: current.notes.map((note) => (ids.has(note.id) ? { ...note, velocity: clamped } : note)),
    })),
    `Set velocity to ${formatVelocity(clamped)}`,
  );
}

export function removeNote(song: Song, patternId: PatternId, noteId: string): SongEdit {
  const pattern = song.patterns[patternId];
  const note = pattern?.notes.find((entry) => entry.id === noteId);
  return edit(
    replacePattern(song, patternId, (current) => ({
      ...current,
      notes: current.notes.filter((entry) => entry.id !== noteId),
    })),
    note ? `Deleted note ${midiToName(note.pitch)}` : "Deleted note",
  );
}

export function removeNotes(song: Song, patternId: PatternId, noteIds: readonly string[]): SongEdit {
  const ids = new Set(noteIds);
  return edit(
    replacePattern(song, patternId, (current) => ({
      ...current,
      notes: current.notes.filter((note) => !ids.has(note.id)),
    })),
    `Deleted ${ids.size} note${ids.size === 1 ? "" : "s"}`,
  );
}

// ---------------------------------------------------------------------------
// Song-level settings
// ---------------------------------------------------------------------------

export function setTempo(song: Song, bpm: number): SongEdit {
  const clamped = Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(bpm)));
  return edit({ ...song, tempo: { ...song.tempo, bpm: clamped } }, `Set tempo to ${clamped} BPM`);
}

export function setSwing(song: Song, swing: number): SongEdit {
  const clamped = Math.max(0, Math.min(1, swing));
  return edit({ ...song, tempo: { ...song.tempo, swing: clamped } }, `Set swing to ${Math.round(clamped * 100)}%`);
}

export function setLengthBars(song: Song, bars: number): SongEdit {
  const clamped = Math.max(0, Math.min(MAX_LENGTH_BARS, Math.round(bars)));
  return edit({ ...song, lengthBars: clamped }, `Set song length to ${clamped} bars`);
}

export function setKey(song: Song, key: SongKey | null): SongEdit {
  return edit({ ...song, key }, key ? "Changed key" : "Turned scale lock off");
}

// ---------------------------------------------------------------------------
// Chord track
// ---------------------------------------------------------------------------

/**
 * Place a chord, pushing aside anything it lands on.
 *
 * Overlapping chords have no meaning — a row has one harmony — so a new chord
 * replaces whatever it covers rather than being refused. Refusing would mean
 * having to clear a bar before you could change your mind about it.
 */
export function addChord(song: Song, chord: Omit<ChordEvent, "id">): SongEdit & { chordId: ChordId } {
  const placed: ChordEvent = { ...chord, id: newId() };
  const kept = song.chords.filter(
    (existing) =>
      existing.startRow + existing.lengthRows <= placed.startRow ||
      existing.startRow >= placed.startRow + placed.lengthRows,
  );

  return {
    ...edit(
      { ...song, chords: [...kept, placed].sort((a, b) => a.startRow - b.startRow) },
      `Added ${chordLabel(placed.root, placed.quality)} at bar ${barOf(song, placed.startRow)}`,
    ),
    chordId: placed.id,
  };
}

export function updateChord(song: Song, chordId: ChordId, changes: Partial<Omit<ChordEvent, "id">>): SongEdit {
  const chords = song.chords.map((chord) => (chord.id === chordId ? { ...chord, ...changes } : chord));
  const changed = chords.find((chord) => chord.id === chordId);

  return edit(
    { ...song, chords: chords.sort((a, b) => a.startRow - b.startRow) },
    changed ? `Changed chord to ${chordLabel(changed.root, changed.quality)}` : "Changed chord",
  );
}

export function removeChord(song: Song, chordId: ChordId): SongEdit {
  const removed = song.chords.find((chord) => chord.id === chordId);
  return edit(
    { ...song, chords: song.chords.filter((chord) => chord.id !== chordId) },
    removed ? `Removed ${chordLabel(removed.root, removed.quality)}` : "Removed chord",
  );
}

export function clearChords(song: Song): SongEdit {
  return edit({ ...song, chords: [] }, "Cleared the chord track");
}

const bySectionStart = (a: SectionMarker, b: SectionMarker) => a.startRow - b.startRow;

/**
 * Put a section marker at the start of the bar a row is in. A bar holds one
 * marker: the caller looks with `sectionOnBar` first, and says so.
 */
export function addSection(song: Song, row: number, name: string = DEFAULT_SECTION_NAME): SongEdit & { sectionId: SectionId } {
  const placed: SectionMarker = {
    id: newId(),
    startRow: barStartOf(song, row),
    name,
    color: SECTION_COLORS[song.sections.length % SECTION_COLORS.length],
  };
  return {
    ...edit({ ...song, sections: [...song.sections, placed].sort(bySectionStart) }, `Added section "${name}" at bar ${barOf(song, placed.startRow)}`),
    sectionId: placed.id,
  };
}

/** Rename a section marker, move it to the bar a row is in, or both. */
export function updateSection(song: Song, sectionId: SectionId, changes: { name?: string; startRow?: number }): SongEdit {
  const sections = song.sections.map((section) =>
    section.id === sectionId
      ? { ...section, ...(changes.name !== undefined ? { name: changes.name } : {}), ...(changes.startRow !== undefined ? { startRow: barStartOf(song, changes.startRow) } : {}) }
      : section,
  );
  const changed = sections.find((section) => section.id === sectionId);
  const bar = changed ? barOf(song, changed.startRow) : 0;
  const label = !changed
    ? "Changed section"
    : changes.name !== undefined && changes.startRow !== undefined
      ? `Changed section "${changed.name}", now at bar ${bar}`
      : changes.startRow !== undefined
        ? `Moved section "${changed.name}" to bar ${bar}`
        : `Renamed section to "${changed.name}"`;
  return edit({ ...song, sections: sections.sort(bySectionStart) }, label);
}

export function removeSection(song: Song, sectionId: SectionId): SongEdit {
  const removed = song.sections.find((section) => section.id === sectionId);
  return edit({ ...song, sections: song.sections.filter((section) => section.id !== sectionId) }, removed ? `Removed section "${removed.name}"` : "Removed section");
}

export function setMasterVolume(song: Song, volume: number): SongEdit {
  const clamped = Math.max(0, Math.min(1, volume));
  return edit({ ...song, master: { ...song.master, volume: clamped } }, "Changed master volume");
}

/** Whether the master is held back from clipping when the tracks add up past full level. */
export function setLimiter(song: Song, on: boolean): SongEdit {
  return edit({ ...song, master: { ...song.master, limiter: on } }, on ? "Turned the limiter on" : "Turned the limiter off");
}

/**
 * Take the song back to a snapshot of it: everything the snapshot holds, as
 * the song it is now. An edit like any other, so Undo has what was replaced.
 */
export function restoreSong(song: Song, from: Song, snapshotName: string): SongEdit {
  return edit({ ...from, metadata: { ...from.metadata, id: song.metadata.id, createdAt: song.metadata.createdAt } }, `Restored snapshot ${snapshotName}`);
}

export function renameSong(song: Song, name: string): SongEdit {
  return edit({ ...song, metadata: { ...song.metadata, name } }, `Renamed to ${name}`);
}

export function upsertInstrument(song: Song, instrument: Instrument): SongEdit {
  return edit(
    { ...song, instruments: { ...song.instruments, [instrument.id]: instrument } },
    `Changed instrument ${instrument.name}`,
  );
}
