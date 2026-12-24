/**
 * The editor's compound edits: what one action does when it takes more than
 * one reducer.
 *
 * The editor's handlers and its agent tools both make these, so a clip an
 * agent adds is made exactly as a click makes one.
 *
 * @module tools/chiptune/lib/model/editorActions
 */

import { findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";
import { createNote } from "@/tools/chiptune/lib/model/defaults";
import { addClip, addNote, addPattern, updateTrack, upsertInstrument, type SongEdit } from "@/tools/chiptune/lib/model/reducers";
import type { Instrument, PatternId, Song, TrackId } from "@/tools/chiptune/lib/types";
import { newId } from "@/core/lib/id";

/**
 * A new clip gets a new pattern rather than reusing the last one.
 *
 * Reuse is the point of patterns, but it has to be asked for: silently
 * pointing a second clip at the first one's notes would mean editing one part
 * of the song changed another, with nothing on screen saying so. The pattern
 * bin is where deliberate reuse lives.
 */
export function addClipWithNewPattern(
  song: Song,
  trackId: TrackId,
  startRow: number,
): SongEdit & { clipId: string | null; patternId: PatternId } {
  const created = addPattern(song);
  const placed = addClip(created.song, trackId, created.patternId, startRow);
  const row = Math.max(0, Math.round(startRow));
  const clipId = placed.song.tracks.find((track) => track.id === trackId)?.clips.find((clip) => clip.startRow === row)?.id ?? null;
  return { song: placed.song, label: "Added clip", clipId, patternId: created.patternId };
}

export type TrackFlag = "muted" | "soloed";

const FLAG_LABELS: Record<TrackFlag, { on: string; off: string }> = {
  muted: { on: "Muted track", off: "Unmuted track" },
  soloed: { on: "Soloed track", off: "Unsoloed track" },
};

/** Mute or solo a track, or take it off. The track rail and the mixer share these. */
export function setTrackFlag(song: Song, trackId: TrackId, flag: TrackFlag, on: boolean): SongEdit {
  return updateTrack(song, trackId, { [flag]: on }, on ? FLAG_LABELS[flag].on : FLAG_LABELS[flag].off);
}

export function toggleTrackFlag(song: Song, trackId: TrackId, flag: TrackFlag): SongEdit {
  const track = song.tracks.find((entry) => entry.id === trackId);
  return setTrackFlag(song, trackId, flag, !track?.[flag]);
}

/**
 * Choosing a preset copies it into the song under a new id.
 *
 * Presets are shared constants; editing one in place would change every song
 * that ever used it, and the copy is what makes "start from this and tweak it"
 * safe. The notes of the pattern it was chosen for are repointed to the copy.
 */
export function choosePreset(
  song: Song,
  preset: Instrument,
  patternId: PatternId | null,
  id: string = newId(),
): SongEdit & { instrumentId: string } {
  const copy = { ...preset, id } as Instrument;
  const withInstrument = upsertInstrument(song, copy);
  const label = `Chose ${preset.name}`;
  const pattern = patternId ? withInstrument.song.patterns[patternId] : undefined;
  if (!pattern) return { ...withInstrument, label, instrumentId: id };
  return {
    song: {
      ...withInstrument.song,
      patterns: {
        ...withInstrument.song.patterns,
        [pattern.id]: { ...pattern, notes: pattern.notes.map((note) => ({ ...note, instrumentId: id })) },
      },
    },
    label,
    instrumentId: id,
  };
}

/**
 * A drum hit names its own instrument.
 *
 * Unlike the roll, where a new note inherits whatever the pattern already
 * uses, each drum lane is a specific sound — a kick placed with the snare's
 * instrument would be a snare on the kick's row. The preset is copied into
 * the song the first time it is used, for the same reason choosing one is:
 * editing a shared constant in place would change every song that used it.
 */
export function addDrumHit(
  song: Song,
  patternId: PatternId,
  hit: { startRow: number; pitch: number; lengthRows: number },
  instrumentId: string,
): SongEdit {
  const preset = song.instruments[instrumentId] ? undefined : findPreset(instrumentId);
  const withInstrument = preset ? upsertInstrument(song, preset).song : song;
  return addNote(withInstrument, patternId, createNote({ ...hit, instrumentId }));
}
