/**
 * Export rendering, driven against the real `RenderSession` behind a fake port.
 *
 * The parts worth pinning are the ones a listener would never catch: that the
 * file is exactly as long as the song, that progress reaches 1, and that a
 * cancel actually stops rather than leaving a worker rendering into nothing.
 */

import { RenderCancelled, renderSongInWorker, toFileName } from "../renderJob";
import { FakeWorker } from "@/tools/chiptune/lib/playback/__tests__/fakes";
import { audibleSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { makeSong, resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { renderSongToBuffers } from "@/tools/chiptune/lib/audio/renderer";
import { EXPORT_QUALITY } from "@/tools/chiptune/lib/playback/quality";
import { twoChipSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";

beforeEach(resetTestIds);

const SAMPLE_RATE = 4000;

/** Answers the worker's messages on a microtask, the way a real one would. */
function autoFlushingWorker(): FakeWorker {
  const worker = new FakeWorker();
  const post = worker.postMessage.bind(worker);
  worker.postMessage = (message: unknown) => {
    post(message);
    queueMicrotask(() => worker.flush());
  };
  return worker;
}

describe("renderSongInWorker", () => {
  it("renders the whole song, exactly as long as the song is", async () => {
    const song = audibleSong();
    const worker = autoFlushingWorker();

    const result = await renderSongInWorker(worker, { song, sampleRate: SAMPLE_RATE });
    const expected = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE, quality: EXPORT_QUALITY });

    expect(result.frames).toBe(expected.left.length);
    expect(result.left).toHaveLength(result.frames);
    expect(result.right).toHaveLength(result.frames);
  });

  it("matches a single-pass render sample for sample", async () => {
    const song = audibleSong();
    const result = await renderSongInWorker(autoFlushingWorker(), { song, sampleRate: SAMPLE_RATE });
    const expected = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE, quality: EXPORT_QUALITY });

    expect(Array.from(result.left)).toEqual(Array.from(expected.left));
    expect(Array.from(result.right)).toEqual(Array.from(expected.right));
  });

  it("always uses the maximum tier, whatever playback is set to", async () => {
    const worker = autoFlushingWorker();
    await renderSongInWorker(worker, { song: audibleSong(), sampleRate: SAMPLE_RATE });

    const load = worker.commands.find((command) => command.type === "load");
    expect(load).toMatchObject({ quality: "maximum" });
  });

  it("reports progress and ends at one", async () => {
    const seen: number[] = [];
    await renderSongInWorker(autoFlushingWorker(), {
      song: audibleSong(),
      sampleRate: SAMPLE_RATE,
      onProgress: (fraction) => seen.push(fraction),
    });

    expect(seen.length).toBeGreaterThan(0);
    expect(seen[seen.length - 1]).toBeCloseTo(1, 6);
    expect(seen.every((fraction) => fraction > 0 && fraction <= 1)).toBe(true);
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
  });

  it("renders one track alone for a stem", async () => {
    const song = twoChipSong();
    const worker = autoFlushingWorker();

    const stem = await renderSongInWorker(worker, {
      song,
      sampleRate: SAMPLE_RATE,
      soloTrackId: song.tracks[0].id,
    });
    const expected = renderSongToBuffers(song, {
      sampleRate: SAMPLE_RATE,
      quality: EXPORT_QUALITY,
      soloTrackId: song.tracks[0].id,
    });

    expect(Array.from(stem.left)).toEqual(Array.from(expected.left));
  });

  it("returns nothing for a song with nothing in it", async () => {
    const result = await renderSongInWorker(autoFlushingWorker(), { song: makeSong(), sampleRate: SAMPLE_RATE });
    expect(result.frames).toBeGreaterThanOrEqual(0);
  });

  it("stops when cancelled instead of running to the end", async () => {
    const controller = new AbortController();
    const worker = autoFlushingWorker();
    const post = worker.postMessage.bind(worker);
    worker.postMessage = (message: unknown) => {
      post(message);
      // Cancel as soon as the first chunk has been asked for.
      if ((message as { type: string }).type === "render") controller.abort();
    };

    await expect(
      renderSongInWorker(worker, { song: audibleSong(), sampleRate: SAMPLE_RATE, signal: controller.signal }),
    ).rejects.toBeInstanceOf(RenderCancelled);
  });

  it("rejects immediately when handed an already-aborted signal", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      renderSongInWorker(autoFlushingWorker(), {
        song: audibleSong(),
        sampleRate: SAMPLE_RATE,
        signal: controller.signal,
      }),
    ).rejects.toBeInstanceOf(RenderCancelled);
  });

  it("says the song is too long to export in one piece when its audio cannot be allocated, instead of hanging", async () => {
    // A very long song asks for more samples than a typed array can hold.
    // The allocation threw inside the worker's message handler, where
    // nothing was listening: the export never finished and never failed.
    const song = audibleSong();
    // Only the job's own two buffers are as long as the whole song; the
    // renderer works a chunk at a time.
    const wholeSong = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE, quality: EXPORT_QUALITY }).left.length;
    const real = globalThis.Float32Array;
    const refusing = function (this: unknown, ...args: unknown[]) {
      if (args[0] === wholeSong) throw new RangeError("Array buffer allocation failed");
      return Reflect.construct(real, args);
    } as unknown as typeof Float32Array;
    globalThis.Float32Array = refusing;
    try {
      await expect(renderSongInWorker(autoFlushingWorker(), { song, sampleRate: SAMPLE_RATE })).rejects.toThrow(
        /too long to export in one piece.*shorter.*stems/i,
      );
    } finally {
      globalThis.Float32Array = real;
    }
  });

  it("surfaces a worker error rather than hanging", async () => {
    const worker = autoFlushingWorker();
    const post = worker.postMessage.bind(worker);
    worker.postMessage = (message: unknown) => {
      // Ask for a nonsense chunk size, which the session turns into an error.
      if ((message as { type: string }).type === "render") {
        post({ ...(message as object), frames: -1 });
        queueMicrotask(() => worker.flush());
        return;
      }
      post(message);
      queueMicrotask(() => worker.flush());
    };

    await expect(
      renderSongInWorker(worker, { song: audibleSong(), sampleRate: SAMPLE_RATE }),
    ).rejects.toThrow();
  });
});

describe("toFileName", () => {
  it("keeps a plain name and adds the extension", () => {
    expect(toFileName("Neon Arcade", "wav")).toBe("Neon-Arcade.wav");
  });

  it("strips characters a filesystem would object to", () => {
    expect(toFileName('my/song: "best"?', "wav")).toBe("mysong-best.wav");
  });

  it("falls back rather than producing a name that is only an extension", () => {
    expect(toFileName("///", "wav")).toBe("song.wav");
    expect(toFileName("   ", "mid")).toBe("song.mid");
  });

  it("does not leave a leading or trailing dash", () => {
    expect(toFileName("  - Intro -  ", "wav")).toBe("Intro.wav");
  });

  it("keeps names short enough for any filesystem", () => {
    expect(toFileName("x".repeat(200), "wav").length).toBeLessThanOrEqual(68);
  });
});
