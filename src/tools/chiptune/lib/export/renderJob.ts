/**
 * Rendering a whole song for export.
 *
 * The same worker and the same renderer that playback uses — there is no second
 * signal path, so an exported file cannot drift from what the preview sounded
 * like. What differs is the settings: export always renders from frame zero at
 * the maximum quality tier, whatever playback happens to be set to, so a file is
 * never a machine's compromise.
 */

import { describeWorkerFailure } from "@/tools/chiptune/lib/playback/engine";
import { EXPORT_QUALITY } from "@/tools/chiptune/lib/playback/quality";
import type { EngineWorker } from "@/tools/chiptune/lib/playback/types";
import type { WorkerEvent } from "@/tools/chiptune/worker/protocol";
import type { Song, TrackId } from "@/tools/chiptune/lib/types";

/** A second of audio per chunk: enough to be efficient, small enough to report. */
const CHUNK_SECONDS = 1;

export interface RenderJobOptions {
  song: Song;
  sampleRate: number;
  /** Render only this track, for a stem. */
  soloTrackId?: TrackId;
  /** 0..1, called as chunks arrive. */
  onProgress?: (fraction: number) => void;
  /** Set to abort partway; the promise rejects with `RenderCancelled`. */
  signal?: AbortSignal;
}

export interface RenderedAudio {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  frames: number;
}

export class RenderCancelled extends Error {
  constructor() {
    super("Render cancelled");
    this.name = "RenderCancelled";
  }
}

/**
 * Drive a worker through a whole song and collect the result.
 *
 * The worker is supplied rather than created, so one can be reused across the
 * stems of a single export instead of being spun up per track.
 */
export function renderSongInWorker(worker: EngineWorker, options: RenderJobOptions): Promise<RenderedAudio> {
  const { song, sampleRate, soloTrackId, onProgress, signal } = options;

  return new Promise<RenderedAudio>((resolve, reject) => {
    const generation = Date.now() % 1_000_000;
    const chunkFrames = Math.max(1, Math.round(CHUNK_SECONDS * sampleRate));

    let totalFrames = 0;
    let written = 0;
    let left: Float32Array | null = null;
    let right: Float32Array | null = null;
    let chunkId = 0;
    let settled = false;

    const finish = (run: () => void) => {
      if (settled) return;
      settled = true;
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      signal?.removeEventListener("abort", onAbort);
      run();
    };

    const onAbort = () => finish(() => reject(new RenderCancelled()));
    signal?.addEventListener("abort", onAbort);
    if (signal?.aborted) {
      onAbort();
      return;
    }

    const requestNext = () => {
      if (written >= totalFrames) return;
      worker.postMessage({
        type: "render",
        generation,
        chunkId: chunkId++,
        frames: Math.min(chunkFrames, totalFrames - written),
      });
    };

    // Without these a worker that never loads leaves the promise unsettled, and
    // the export screen shows a progress bar that can only ever be abandoned.
    worker.onerror = (event: unknown) => finish(() => reject(new Error(describeWorkerFailure(event))));
    worker.onmessageerror = () =>
      finish(() => reject(new Error("a message from the render worker could not be read")));

    worker.onmessage = (event: MessageEvent) => {
      const message = event.data as WorkerEvent;
      if (message.type === "ready") return;
      if ("generation" in message && message.generation !== generation) return;

      if (message.type === "error") {
        finish(() => reject(new Error(message.message)));
        return;
      }

      if (message.type === "loaded") {
        totalFrames = message.totalFrames;
        if (totalFrames <= 0) {
          finish(() =>
            resolve({ left: new Float32Array(0), right: new Float32Array(0), sampleRate, frames: 0 }),
          );
          return;
        }
        // A very long song asks for more samples than can be allocated. That
        // throws here, in a message handler nobody is waiting on, so without
        // the catch the export neither finished nor failed.
        try {
          left = new Float32Array(totalFrames);
          right = new Float32Array(totalFrames);
        } catch {
          finish(() => reject(new Error("The song is too long to export in one piece. Make it shorter, or export its tracks as stems.")));
          return;
        }
        requestNext();
        return;
      }

      if (message.type !== "chunk" || !left || !right) return;

      // A chunk can overrun the tail when the last request rounds up; taking a
      // subarray keeps the file exactly as long as the song.
      const room = Math.min(message.left.length, totalFrames - written);
      left.set(message.left.subarray(0, room), written);
      right.set(message.right.subarray(0, room), written);
      written += room;

      onProgress?.(totalFrames > 0 ? written / totalFrames : 1);

      if (written >= totalFrames) {
        const done = { left, right, sampleRate, frames: totalFrames };
        finish(() => resolve(done));
        return;
      }
      requestNext();
    };

    worker.postMessage({
      type: "load",
      generation,
      song,
      sampleRate,
      quality: EXPORT_QUALITY,
      soloTrackId,
    });
  });
}

/** The longest a file's name gets, before its extension. */
const FILE_NAME_LENGTH = 64;
/** The most of it the song's name takes where a track's name follows. */
const SONG_PART_LENGTH = 40;

/** A name with only what is safe in a file name left in it. */
function sanitise(name: string): string {
  return name
    .trim()
    .replace(/[^\w\s.-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
}

/** Sanitise a song or track name for use in a filename. */
export function toFileName(name: string, extension: string): string {
  return `${sanitise(name).slice(0, FILE_NAME_LENGTH) || "song"}.${extension}`;
}

/**
 * The names of the files an export writes one of for each part of a song: a
 * stem for each track, a register dump for each SID track. Each is
 * `<song>-<part><suffix>`, and no two are the same.
 *
 * The song's name is cut before the part's is added. Cut afterwards, as a
 * whole, a song name of 64 characters left no room for the part, and every
 * file of the export got one name. Parts that still come out the same, two
 * tracks of one name, are numbered from the second on.
 */
export function toPartFileNames(songName: string, partNames: readonly string[], extension: string, suffix = ""): string[] {
  const cut = (name: string, length: number) => sanitise(name).slice(0, Math.max(0, length)).replace(/[-.]+$/, "");
  const song = cut(songName, SONG_PART_LENGTH);
  const taken = new Set<string>();

  return partNames.map((partName) => {
    const part = cut(partName, FILE_NAME_LENGTH - song.length - 1 - suffix.length);
    const base = ([song, part].filter(Boolean).join("-") || "song") + suffix;
    let name = base;
    // File systems that ignore case would still take "Lead" and "lead" for one file.
    for (let copy = 2; taken.has(name.toLowerCase()); copy++) name = `${base}-${copy}`;
    taken.add(name.toLowerCase());
    return `${name}.${extension}`;
  });
}
