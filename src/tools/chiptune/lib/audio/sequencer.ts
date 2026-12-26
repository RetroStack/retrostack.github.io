/**
 * Flattening a song into note events.
 *
 * Takes the arrangement's resolved clip spans and expands every repetition into
 * absolute note events, then assigns each one a chip voice. After this stage
 * there are no clips, patterns or loops left — only notes with absolute start and
 * end rows and a voice number, which is all the renderer needs.
 *
 * Pure and deterministic: this ships inside the render worker.
 */

import type { Instrument, Note, Song, Track, TrackId } from "@/tools/chiptune/lib/types";
import { VOICES_PER_CHIP } from "@/tools/chiptune/lib/types";
import { resolveSongEndRow, resolveTrackTimeline, type ScheduledClip } from "@/tools/chiptune/lib/model/arrangement";
import { allocateVoices, type VoiceIndex } from "@/tools/chiptune/lib/model/voiceAllocator";
import { clampMidi } from "@/tools/chiptune/lib/theory/pitch";
import { defaultInstrumentFor, findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";

/** A note placed on the song's absolute timeline. */
export interface SequencedNote {
  /** Unique across repetitions, so voice allocation can tell passes apart. */
  id: string;
  startRow: number;
  /** Exclusive. */
  endRow: number;
  pitch: number;
  velocity: number;
  instrument: Instrument;
  voice: VoiceIndex;
  /** The pattern note this came from, for jumping to it from the Issues panel. */
  sourceNoteId: string;
  clipId: string;
  /**
   * How far the note glides by its end, in semitones, where it has a slide:
   * into the note that follows on its voice, or by the interval the song
   * stores with the slide where none follows.
   */
  slideSemitones?: number;
}

export interface SequencedTrack {
  trackId: TrackId;
  notes: SequencedNote[];
  /** Notes that could not be given a voice, by source note id. */
  droppedNoteIds: string[];
}

export interface SequencedSong {
  tracks: SequencedTrack[];
  songEndRow: number;
}

/**
 * Resolve a pattern note's instrument.
 *
 * Falls back to the chip's default preset rather than dropping the note, so a
 * song referencing a deleted instrument still plays and the problem is audible
 * rather than silent.
 */
export function resolveInstrument(song: Song, track: Track, note: Note): Instrument {
  const fromSong = song.instruments[note.instrumentId];
  if (fromSong && fromSong.chip === track.chip) return fromSong;

  const preset = findPreset(note.instrumentId);
  if (preset && preset.chip === track.chip) return preset;

  return defaultInstrumentFor(track.chip);
}

/**
 * The most notes a song may play.
 *
 * A pattern repeats until its clip ends, so the notes a song plays are not
 * bounded by its size: a one-row pattern under ten thousand bars is millions
 * of them from a few bytes, and every one is an object here. Measured: the
 * largest built-in song plays 520; half a million take about a second and a
 * half to lay out and a hundred megabytes, and a million four times that.
 */
export const MAX_SEQUENCED_NOTES = 500_000;

/** Thrown for a song over the limit, with a message the page can show as it is. */
export class SongHasTooManyNotes extends Error {
  constructor() {
    super(`The song plays more than ${MAX_SEQUENCED_NOTES.toLocaleString("en-US")} notes. Make it shorter, or loop its patterns over less of it.`);
    this.name = "SongHasTooManyNotes";
  }
}

/** How many notes are still to be had; one count for the whole song. */
type NoteBudget = { left: number };

/** The voice a note may be pinned to. */
type VoiceLock = NonNullable<Note["voiceLock"]>;

/** Expand one scheduled clip's repetitions into absolute notes. */
function expandClip(song: Song, track: Track, scheduled: ScheduledClip, locks: Map<string, VoiceLock>): Omit<SequencedNote, "voice">[] {
  const { pattern, startRow, endRow, transposeSemitones } = scheduled;
  if (pattern.lengthRows <= 0 || endRow <= startRow) return [];

  const expanded: Omit<SequencedNote, "voice">[] = [];
  const passes = Math.ceil((endRow - startRow) / pattern.lengthRows);

  for (let pass = 0; pass < passes; pass++) {
    const passStart = startRow + pass * pattern.lengthRows;

    for (const note of pattern.notes) {
      const absoluteStart = passStart + note.startRow;
      if (absoluteStart >= endRow) continue;

      // A note running past the loop boundary is cut there and retriggers on the
      // next pass, which is what makes a tiled pattern sound like a loop rather
      // than like one long smear.
      const patternEnd = passStart + pattern.lengthRows;
      const naturalEnd = absoluteStart + Math.max(1, note.lengthRows);
      const absoluteEnd = Math.min(naturalEnd, patternEnd, endRow);
      if (absoluteEnd <= absoluteStart) continue;

      // A lock on the pattern's note holds for every pass of it.
      if (note.voiceLock !== undefined) locks.set(`${scheduled.clipId}:${pass}:${note.id}`, note.voiceLock);
      expanded.push({
        id: `${scheduled.clipId}:${pass}:${note.id}`,
        startRow: absoluteStart,
        endRow: absoluteEnd,
        pitch: clampMidi(note.pitch + transposeSemitones),
        velocity: Math.max(0, Math.min(1, note.velocity)),
        instrument: resolveInstrument(song, track, note),
        sourceNoteId: note.id,
        clipId: scheduled.clipId,
        // As stored, until the track's voices are known: see `sequenceTrack`.
        ...(note.slideToNextSemitones ? { slideSemitones: note.slideToNextSemitones } : {}),
      });
    }
  }

  return expanded;
}

/** Flatten one track. */
export function sequenceTrack(song: Song, track: Track, songEndRow: number, budget: NoteBudget = { left: MAX_SEQUENCED_NOTES }): SequencedTrack {
  const timeline = resolveTrackTimeline(track, song.patterns, songEndRow);

  // Counted before any is built: every pass of a clip's pattern plays the pattern's notes.
  for (const { pattern, startRow, endRow } of timeline) {
    if (pattern.lengthRows <= 0 || endRow <= startRow) continue;
    budget.left -= Math.ceil((endRow - startRow) / pattern.lengthRows) * pattern.notes.length;
    // Asked this way round so that a count that is no number is refused too, and does not switch the limit off for the tracks after it.
    if (!(budget.left >= 0)) throw new SongHasTooManyNotes();
  }

  // Kept beside the notes, not on them: what plays is the voice a note got.
  const locks = new Map<string, VoiceLock>();
  const expanded = timeline.flatMap((scheduled) => expandClip(song, track, scheduled, locks));

  // Voice allocation works on the model's Note shape, so adapt just enough for it.
  const forAllocation: Note[] = expanded.map((note): Note => ({
    id: note.id,
    startRow: note.startRow,
    lengthRows: note.endRow - note.startRow,
    pitch: note.pitch,
    instrumentId: note.instrument.id,
    velocity: note.velocity,
    // The allocator has always honoured a lock; it was never handed one.
    voiceLock: locks.get(note.id),
  }));

  const { assignment, dropped } = allocateVoices(forAllocation, VOICES_PER_CHIP);
  const droppedIds = new Set(dropped);

  const notes: SequencedNote[] = [];
  const droppedNoteIds: string[] = [];
  for (const note of expanded) {
    if (droppedIds.has(note.id)) {
      if (!droppedNoteIds.includes(note.sourceNoteId)) droppedNoteIds.push(note.sourceNoteId);
      continue;
    }
    notes.push({ ...note, voice: assignment.get(note.id) ?? 0 });
  }

  notes.sort((a, b) => a.startRow - b.startRow || a.voice - b.voice);
  resolveSlides(notes);
  return { trackId: track.id, notes, droppedNoteIds };
}

/**
 * Point each slide at what it glides into: the note that follows on its
 * voice, wherever that note is now. The interval stored with a slide is where
 * that note was when the slide was made, and what the note glides by where
 * nothing follows. A slide to its own pitch is no slide.
 *
 * Takes a track's notes in the order they start, and changes them in place.
 */
function resolveSlides(notes: SequencedNote[]): void {
  const following = new Map<VoiceIndex, SequencedNote>();
  for (let index = notes.length - 1; index >= 0; index--) {
    const note = notes[index];
    if (note.slideSemitones !== undefined) {
      const target = following.get(note.voice)?.pitch ?? clampMidi(note.pitch + note.slideSemitones);
      if (target === note.pitch) delete note.slideSemitones;
      else note.slideSemitones = target - note.pitch;
    }
    following.set(note.voice, note);
  }
}

/** Flatten every track in a song. */
export function sequenceSong(song: Song): SequencedSong {
  const songEndRow = resolveSongEndRow(song);
  const budget: NoteBudget = { left: MAX_SEQUENCED_NOTES };
  return {
    songEndRow,
    tracks: song.tracks.map((track) => sequenceTrack(song, track, songEndRow, budget)),
  };
}

/**
 * Which tracks are audible, accounting for solo.
 *
 * Any soloed track silences every track that is not soloed, which is what solo
 * means everywhere else and what people expect.
 */
export function audibleTrackIds(song: Song): Set<TrackId> {
  const soloed = song.tracks.filter((track) => track.soloed);
  const candidates = soloed.length > 0 ? soloed : song.tracks;
  return new Set(candidates.filter((track) => !track.muted).map((track) => track.id));
}
