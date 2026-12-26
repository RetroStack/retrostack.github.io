/**
 * The message contract between the playback engine and the render worker.
 *
 * Both sides import these types, so a message that changes shape breaks the
 * typecheck rather than the audio.
 *
 * ## Generations
 *
 * Every command carries the generation it belongs to, and every event echoes
 * it. Editing a song bumps the generation; chunks still in flight from the old
 * one arrive with a stale number and are discarded. Without this, an edit made
 * while three chunks are queued would be heard three chunks late — or worse,
 * heard, then unheard as the queue drained.
 */

import type { QualityTier } from "@/core/lib/audio/dsp";
import type { DriverWarning } from "@/tools/chiptune/lib/audio/instruments/driver";
import type { Song, TrackId } from "@/tools/chiptune/lib/types";

export type WorkerCommand =
  /** Build a renderer for this song. Replaces any previous one. */
  | {
      type: "load";
      generation: number;
      song: Song;
      sampleRate: number;
      quality: QualityTier;
      /** Render only this track, for stem export. */
      soloTrackId?: TrackId;
    }
  /**
   * Take an edited song and go on from `frame`: what an edit made while
   * playing sends. The renderer in use is kept, and its chips with it, where
   * the edit leaves the chips as they were; otherwise this is a `load` and a
   * `seek`. Answered with `loaded`.
   */
  | { type: "patch"; generation: number; song: Song; sampleRate: number; quality: QualityTier; frame: number }
  /** Render the next `frames` samples from wherever the renderer stands. */
  | { type: "render"; generation: number; chunkId: number; frames: number }
  /** Restart from a frame. Chips reset and the event layer replays. */
  | { type: "seek"; generation: number; frame: number }
  /** Release the renderer; the worker stays alive for the next `load`. */
  | { type: "dispose" };

export type WorkerEvent =
  /** Posted once at start-up, before any command is accepted. */
  | { type: "ready" }
  | {
      type: "loaded";
      generation: number;
      totalFrames: number;
      /** Where the song's last row ends: `totalFrames` without the tail kept for the final notes. A loop turns here. */
      songEndFrame: number;
      sampleRate: number;
      /** Engine tick rate, so the UI can map ticks to macro steps. */
      frameRate: number;
      ticksPerRow: number;
      /** The song's swing, which with `ticksPerRow` says where a row falls. */
      swing: number;
      /** Track order, so meter values can be matched back to tracks. */
      trackIds: TrackId[];
    }
  | {
      type: "chunk";
      generation: number;
      chunkId: number;
      /** Where this chunk starts in the song, for the playhead. */
      startFrame: number;
      /** Transferred, not copied — hence the concrete `ArrayBuffer`. */
      left: Float32Array<ArrayBuffer>;
      right: Float32Array<ArrayBuffer>;
      trackPeaks: number[];
      /** True when the song and its release tail are fully rendered. */
      finished: boolean;
      /** Wall-clock render time, for the `?debug=audio` HUD. Diagnostic only. */
      renderMs: number;
    }
  /** Range and shared-hardware conflicts found while rendering. */
  | { type: "warnings"; generation: number; warnings: DriverWarning[] }
  /** `stack` is where it was thrown, for the console: the message alone says nothing of where. */
  | { type: "error"; generation: number; message: string; stack?: string };

/**
 * The buffers in an event that can be moved rather than copied.
 *
 * A chunk holds two Float32Arrays; transferring them makes posting a chunk
 * constant-time instead of proportional to its length.
 */
export function transferablesOf(event: WorkerEvent): Transferable[] {
  return event.type === "chunk" ? [event.left.buffer, event.right.buffer] : [];
}
