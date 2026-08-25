/**
 * One engine wired to the fakes, shared by the transport tests.
 *
 * `flush()` after every call is deliberate rather than hidden: a real worker
 * answers asynchronously, and making the tests say when they let it answer is
 * what lets them assert on the in-between states.
 */

import { AudioEngine, type PlaybackSnapshot } from "@/tools/chiptune/lib/playback/engine";
import { FakeAudioContext, FakeWorker } from "@/tools/chiptune/lib/playback/__tests__/fakes";
import { audibleSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import type { Song } from "@/tools/chiptune/lib/types";

export const CHUNK_SECONDS = 0.1;
export const SAMPLE_RATE = 8000;

export interface Harness {
  context: FakeAudioContext;
  worker: FakeWorker;
  engine: AudioEngine;
  snapshots: PlaybackSnapshot[];
}

export function setup(options: { queueDepth?: number; renderMs?: number } = {}): Harness {
  const context = new FakeAudioContext();
  const worker = new FakeWorker(options.renderMs ?? 1);
  const engine = new AudioEngine({
    createContext: () => context,
    createWorker: () => worker,
    chunkSeconds: CHUNK_SECONDS,
    queueDepth: options.queueDepth ?? 3,
    quality: "fast",
  });

  const snapshots: PlaybackSnapshot[] = [];
  engine.subscribe((snapshot) => snapshots.push(snapshot));

  return { context, worker, engine, snapshots };
}

export async function loadAndPlay(harness: Harness, song: Song = audibleSong()): Promise<Song> {
  await harness.engine.load(song);
  harness.worker.flush();
  await harness.engine.play();
  harness.worker.flush();
  return song;
}
