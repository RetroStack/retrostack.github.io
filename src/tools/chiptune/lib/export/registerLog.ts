/**
 * A song as the stream of chip register writes that produce it.
 *
 * This is what the hardware actually receives, and it is the form both VGM and
 * a SID register dump want: a list of writes with a frame boundary between
 * them. Taking it from `SongRenderer` rather than re-deriving it means a logged
 * file and the preview cannot disagree — the same voice allocation, the same
 * macros, the same driver decisions.
 *
 * The chips are never clocked here, so logging a whole song costs a few
 * thousand iterations rather than the few hundred million a render does.
 *
 * @module tools/chiptune/lib/export/registerLog
 */

import { SongRenderer } from "@/tools/chiptune/lib/audio/renderer";
import type { ChipKind, Song, TrackId } from "@/tools/chiptune/lib/types";
import { isAyConfig } from "@/tools/chiptune/lib/types";

export interface RegisterWrite {
  trackIndex: number;
  register: number;
  value: number;
}

export interface LoggedTrack {
  trackId: TrackId;
  name: string;
  chip: ChipKind;
  clockHz: number;
  /** `"ay"`/`"ym"` for an AY track, `"6581"`/`"8580"` for a SID one. */
  variant: string;
}

export interface SongRegisterLog {
  /** Engine ticks per second — the rate the waits between frames represent. */
  frameRate: number;
  /** One entry per engine tick, in order; each holds that tick's writes. */
  frames: RegisterWrite[][];
  tracks: LoggedTrack[];
}

/**
 * A ceiling on how long a logged song may be, in engine ticks.
 *
 * Twenty minutes at 50 Hz. A register log is held entirely in memory before it
 * is encoded, and an accidental thousand-bar arrangement should fail with a
 * sentence rather than by exhausting the tab.
 */
export const MAX_LOG_TICKS = 60_000;

export class SongTooLongToLog extends Error {
  constructor(ticks: number) {
    super(
      `This song is ${Math.round(ticks / 50 / 60)} minutes long, past the ${Math.round(
        MAX_LOG_TICKS / 50 / 60,
      )}-minute limit for a register log. Export it as WAV instead.`,
    );
    this.name = "SongTooLongToLog";
  }
}

function describeTrack(song: Song, index: number): LoggedTrack {
  const track = song.tracks[index];
  const config = track.chipConfig;
  return {
    trackId: track.id,
    name: track.name,
    chip: track.chip,
    clockHz: config.clockHz,
    variant: isAyConfig(config) ? config.variant : config.model,
  };
}

/**
 * Run a song through the driver layer and collect its register writes.
 *
 * The sample rate is nominal — nothing is rendered — but it still sets the tick
 * grid the renderer derives, so it is fixed rather than taken as an argument.
 */
export function logSongRegisters(song: Song): SongRegisterLog {
  const frames: RegisterWrite[][] = [];
  let current: RegisterWrite[] = [];

  const renderer = new SongRenderer(song, {
    sampleRate: 44100,
    onRegisterWrite: (trackIndex, register, value) => current.push({ trackIndex, register, value }),
  });

  if (renderer.totalTicks > MAX_LOG_TICKS) throw new SongTooLongToLog(renderer.totalTicks);

  while (!renderer.finished) {
    current = [];
    renderer.tickRegisters();
    frames.push(current);
  }

  return {
    frameRate: renderer.frameRate,
    frames,
    tracks: song.tracks.map((_, index) => describeTrack(song, index)),
  };
}

/** R13 of an AY: a write to it restarts the envelope generator. */
const AY_ENVELOPE_SHAPE = 13;

/**
 * Drop writes that change nothing.
 *
 * The drivers rewrite every register every frame, which is correct for driving
 * a chip and wasteful in a file — a held note re-sends the same twelve bytes
 * fifty times a second. Removing repeats typically takes a VGM to a fraction of
 * its naive size and changes nothing about how it plays, since a register that
 * is not written keeps its value.
 *
 * One register is not like that. Writing the AY's envelope shape starts the
 * envelope again whatever value is written, which is how a note on the
 * envelope is struck, and the driver writes it only then. Every such write is
 * kept: dropped as repeats, they left a run of notes on a one-shot envelope
 * with only its first note sounding.
 *
 * The SID's gate bit needs no special case: a retrigger writes a different
 * control byte, so it survives.
 */
export function dropRedundantWrites(log: SongRegisterLog): SongRegisterLog {
  const seen = new Map<string, number>();

  const frames = log.frames.map((frame) =>
    frame.filter((write) => {
      if (write.register === AY_ENVELOPE_SHAPE && log.tracks[write.trackIndex]?.chip === "ay") return true;
      const key = `${write.trackIndex}:${write.register}`;
      if (seen.get(key) === write.value) return false;
      seen.set(key, write.value);
      return true;
    }),
  );

  return { ...log, frames };
}

/** Total writes across the log, for a size estimate before encoding. */
export function countWrites(log: SongRegisterLog): number {
  return log.frames.reduce((total, frame) => total + frame.length, 0);
}
