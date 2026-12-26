/**
 * What is sounding at a row of the song: how many of its chip's voices each
 * track is holding, and which pitches a clip's pattern is playing.
 *
 * Read from the arrangement, not from the renderer: the meter and the lit
 * keys follow the playing position, and the song says what is at it.
 *
 * @module tools/chiptune/lib/model/sounding
 */

import { patternRowAt, scheduledClipAt, type ScheduledClip } from "@/tools/chiptune/lib/model/arrangement";
import { concurrencyAt, noteEndRow } from "@/tools/chiptune/lib/model/voiceAllocator";
import { VOICES_PER_CHIP, type Song, type TrackId } from "@/tools/chiptune/lib/types";

type Timeline = ReadonlyMap<string, readonly ScheduledClip[]>;

/** The voices each track is holding at a row: the notes written there, and no more than a chip has. */
export function voicesInUseAt(song: Song, timeline: Timeline, row: number): Record<TrackId, number> {
  const inUse: Record<TrackId, number> = {};
  for (const track of song.tracks) {
    const playing = scheduledClipAt(timeline.get(track.id) ?? [], row);
    const patternRow = playing ? patternRowAt(playing, row) : null;
    inUse[track.id] = playing && patternRow !== null ? Math.min(concurrencyAt(playing.pattern.notes, patternRow), VOICES_PER_CHIP) : 0;
  }
  return inUse;
}

/**
 * The pitches a clip's pattern is holding at a row of the song, lowest first:
 * nothing while the position is outside the clip. They are the pattern's own
 * pitches, as the piano roll draws them, so a transposed clip lights the keys
 * beside its notes.
 */
export function pitchesSoundingAt(timeline: Timeline, clipId: string | null, row: number): number[] {
  if (clipId === null) return [];
  for (const clips of timeline.values()) {
    const clip = clips.find((entry) => entry.clipId === clipId);
    if (!clip) continue;
    const patternRow = patternRowAt(clip, row);
    if (patternRow === null) return [];
    const held = clip.pattern.notes.filter((note) => patternRow >= note.startRow && patternRow < noteEndRow(note)).map((note) => note.pitch);
    return [...new Set(held)].sort((a, b) => a - b);
  }
  return [];
}
