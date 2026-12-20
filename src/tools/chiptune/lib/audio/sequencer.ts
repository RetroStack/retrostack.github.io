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
function resolveInstrument(song: Song, track: Track, note: Note): Instrument {
  const fromSong = song.instruments[note.instrumentId];
  if (fromSong && fromSong.chip === track.chip) return fromSong;

  const preset = findPreset(note.instrumentId);
  if (preset && preset.chip === track.chip) return preset;

  return defaultInstrumentFor(track.chip);
}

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
      });
    }
  }

  return expanded;
}

/** Flatten one track. */
export function sequenceTrack(song: Song, track: Track, songEndRow: number): SequencedTrack {
  const timeline = resolveTrackTimeline(track, song.patterns, songEndRow);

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
  return { trackId: track.id, notes, droppedNoteIds };
}

/** Flatten every track in a song. */
export function sequenceSong(song: Song): SequencedSong {
  const songEndRow = resolveSongEndRow(song);
  return {
    songEndRow,
    tracks: song.tracks.map((track) => sequenceTrack(song, track, songEndRow)),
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
