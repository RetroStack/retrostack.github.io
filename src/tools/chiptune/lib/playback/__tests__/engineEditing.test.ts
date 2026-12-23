/**
 * Editing while it plays, and looping.
 *
 * These are the two behaviours that make a queue-based transport usable rather
 * than merely correct: an edit has to be audible almost immediately despite the
 * queue, and a loop must not go silent at the seam.
 */

import { CHUNK_SECONDS, SAMPLE_RATE, loadAndPlay, setup } from "./harness";
import { resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";
import { rowsToSeconds } from "@/tools/chiptune/lib/model/position";
import { audibleSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { setTempo } from "@/tools/chiptune/lib/model/reducers";

beforeEach(resetTestIds);

/** A song short enough to run out inside a handful of chunks. */
function shortSong() {
  return setTempo(audibleSong({ loopMode: "once" }), 960).song;
}

describe("patch", () => {
  it("drops the queue beyond the sounding chunk so an edit lands within one chunk", async () => {
    const harness = setup({ queueDepth: 3 });
    const song = await loadAndPlay(harness);

    // Put the clock inside the first chunk, so there is a chunk to protect.
    harness.context.currentTime = (harness.context.sources[0].startedAt ?? 0) + 0.01;
    const queued = harness.context.sources.slice(1);

    harness.engine.patch(setTempo(song, 90).song);
    harness.worker.flush();

    expect(harness.context.sources[0].stopped).toBe(false);
    for (const source of queued) expect(source.stopped).toBe(true);
  });

  it("re-renders from where playback stands, not from the top", async () => {
    const harness = setup();
    const song = await loadAndPlay(harness);

    harness.context.currentTime = (harness.context.sources[0].startedAt ?? 0) + 0.05;
    const position = harness.engine.positionFrame;

    harness.engine.patch(setTempo(song, 90).song);
    harness.worker.flush();

    expect(position).toBeGreaterThan(0);
    const patch = harness.worker.commands.find((command) => command.type === "patch");
    expect(patch).toBeDefined();
    expect((patch as { frame: number }).frame).toBeGreaterThanOrEqual(position);
  });

  /*
   * An edit was sent as a song to load and a place to seek to: a new renderer
   * in the worker, new chips and filters, and a jump in the sound at every
   * edit. It is sent as one command that lets the worker keep them.
   */
  it("sends the edited song as one command the worker can keep its chips for", async () => {
    const harness = setup();
    const song = await loadAndPlay(harness);
    const sent = harness.worker.commands.length;
    const edited = setTempo(song, 90).song;

    harness.engine.patch(edited);

    const [first, ...rest] = harness.worker.commands.slice(sent);
    expect(first).toMatchObject({ type: "patch", song: edited, sampleRate: harness.context.sampleRate, quality: "fast" });
    // Then only the chunks to fill the queue again: no load, and no seek.
    expect(rest.map((command) => command.type).filter((type) => type !== "render")).toEqual([]);
  });

  it("resumes after the chunk it kept, so no audio is played twice", async () => {
    // `dropQueuedChunks({ keepCurrent: true })` lets the sounding chunk finish
    // and schedules the re-render after it. Resuming from `positionFrame` — the
    // frame sounding *inside* that chunk — therefore re-rendered audio the
    // listener had already heard and played it again. Measured in the browser,
    // every edit during playback jumped the playhead back 210-275 ms; a control
    // run with no edits jumped back zero times.
    const harness = setup();
    const song = await loadAndPlay(harness);

    // Half way through the first chunk: the worst case for the old behaviour.
    harness.context.currentTime = (harness.context.sources[0].startedAt ?? 0) + CHUNK_SECONDS / 2;
    const position = harness.engine.positionFrame;

    harness.engine.patch(setTempo(song, 90).song);
    harness.worker.flush();

    const seek = harness.worker.commands.find((command) => command.type === "patch") as
      | { frame: number }
      | undefined;
    expect(seek).toBeDefined();

    // The end of the retained chunk, which is strictly ahead of the playhead.
    const chunkFrames = Math.round(CHUNK_SECONDS * harness.context.sampleRate);
    expect(seek!.frame).toBe(chunkFrames);
    expect(seek!.frame).toBeGreaterThan(position);
  });

  it("keeps playing across the edit", async () => {
    const harness = setup();
    const song = await loadAndPlay(harness);
    harness.context.currentTime = (harness.context.sources[0].startedAt ?? 0) + 0.01;

    harness.engine.patch(setTempo(song, 90).song);
    harness.worker.flush();

    expect(harness.engine.snapshot().state).toBe("playing");
    expect(harness.engine.snapshot().stats.queueDepth).toBe(3);
  });

  it("bumps the generation so chunks already in flight are ignored", async () => {
    const harness = setup();
    const song = await loadAndPlay(harness);
    const before = harness.worker.commands.filter((command) => command.type === "load").at(-1);

    harness.engine.patch(setTempo(song, 90).song);

    const after = harness.worker.commands.filter((command) => command.type === "patch").at(-1);
    expect(after?.generation).toBeGreaterThan(before?.generation ?? 0);
  });

  it("keeps a stopped transport stopped", async () => {
    const harness = setup();
    const song = audibleSong();
    await harness.engine.load(song);
    harness.worker.flush();

    harness.engine.patch(setTempo(song, 90).song);
    harness.worker.flush();

    expect(harness.engine.snapshot().state).toBe("stopped");
    expect(harness.context.sources).toHaveLength(0);
  });

  it("holds the edit for an engine that has never played", async () => {
    const harness = setup();
    const edited = setTempo(audibleSong(), 90).song;

    harness.engine.patch(edited);
    await loadAndPlay(harness, edited);

    const load = harness.worker.commands.filter((command) => command.type === "load").at(-1);
    expect(load).toMatchObject({ song: expect.objectContaining({ tempo: expect.objectContaining({ bpm: 90 }) }) });
  });
});

describe("loop", () => {
  it("goes back to the top instead of stopping at the end", async () => {
    const harness = setup();
    await loadAndPlay(harness, shortSong());
    harness.engine.setLoop(true);

    for (let step = 0; step < 200; step++) {
      harness.context.advanceTo(harness.context.currentTime + CHUNK_SECONDS);
      harness.worker.flush();
    }

    expect(harness.engine.snapshot().state).toBe("playing");
    const seeks = harness.worker.commands.filter((command) => command.type === "seek" && command.frame === 0);
    expect(seeks.length).toBeGreaterThan(0);
  });

  it("keeps the queue full across the seam, so the loop point is not a gap", async () => {
    const harness = setup({ queueDepth: 3 });
    await loadAndPlay(harness, shortSong());
    harness.engine.setLoop(true);

    for (let step = 0; step < 200; step++) {
      harness.context.advanceTo(harness.context.currentTime + CHUNK_SECONDS);
      harness.worker.flush();
    }

    expect(harness.engine.snapshot().stats.queueDepth).toBe(3);
  });

  /*
   * A looped song played its last row, then the 2.56 seconds kept after it
   * for the final notes to die away, then waited out a scheduling lead, and
   * only then began again: a loop with a hole in it every time round. The
   * next pass now follows the last row directly.
   */
  describe("at the seam", () => {
    async function looped() {
      const harness = setup({ queueDepth: 3 });
      const song = shortSong();
      harness.engine.setLoop(true);
      await loadAndPlay(harness, song);
      // Three seconds: seven times round a song of 0.4 s. (With the tail a pass
      // took three seconds itself, and these needed ten to see a second one.)
      for (let step = 0; step < 60; step++) {
        harness.context.advanceTo(harness.context.currentTime + CHUNK_SECONDS / 2);
        harness.worker.flush();
      }
      const songEndFrame = Math.round(rowsToSeconds(resolveSongEndRow(song), song.tempo) * SAMPLE_RATE);
      return { harness, songEndFrame };
    }

    it("starts each chunk where the one before it ended, the first of a new pass included", async () => {
      const { harness } = await looped();
      const sources = harness.context.sources;
      expect(sources.length).toBeGreaterThan(10);

      const gaps = sources.slice(1).map((source, index) => (source.startedAt ?? 0) - ((sources[index].startedAt ?? 0) + sources[index].duration));

      expect(Math.max(...gaps.map(Math.abs))).toBeLessThan(1e-9);
    });

    it("makes a pass as long as the song, without the tail kept for its last notes", async () => {
      const { harness, songEndFrame } = await looped();
      const commands = harness.worker.commands;
      const restarts = commands.flatMap((command, index) => (command.type === "seek" && command.frame === 0 ? [index] : []));
      expect(restarts.length).toBeGreaterThan(1);

      const pass = commands.slice(restarts[0], restarts[1]).reduce((frames, command) => frames + (command.type === "render" ? command.frames : 0), 0);

      expect(pass).toBe(songEndFrame);
      expect(harness.engine.snapshot().totalFrames).toBeGreaterThan(songEndFrame);
    });

    it("reports a position inside the song all the way round", async () => {
      const { harness, songEndFrame } = await looped();

      expect(harness.engine.snapshot().positionFrame).toBeLessThanOrEqual(songEndFrame);
      expect(harness.engine.snapshot().state).toBe("playing");
    });
  });

  it("restarts a song that has already run out when the loop is switched on", async () => {
    const harness = setup();
    await loadAndPlay(harness, shortSong());

    for (let step = 0; step < 200; step++) {
      harness.context.advanceTo(harness.context.currentTime + CHUNK_SECONDS);
      harness.worker.flush();
      if (harness.engine.snapshot().state === "stopped") break;
    }
    expect(harness.engine.snapshot().state).toBe("stopped");

    // Switching the loop on now must not silently do nothing: play again and it
    // should keep going rather than stopping at the same place.
    harness.engine.setLoop(true);
    await harness.engine.play();
    harness.worker.flush();

    expect(harness.engine.snapshot().state).toBe("playing");
  });

  it("stops at the end again once looping is switched off", async () => {
    const harness = setup();
    await loadAndPlay(harness, shortSong());
    harness.engine.setLoop(true);

    harness.context.advanceTo(harness.context.currentTime + CHUNK_SECONDS);
    harness.worker.flush();
    harness.engine.setLoop(false);

    for (let step = 0; step < 200; step++) {
      harness.context.advanceTo(harness.context.currentTime + CHUNK_SECONDS);
      harness.worker.flush();
      if (harness.engine.snapshot().state === "stopped") break;
    }

    expect(harness.engine.snapshot().state).toBe("stopped");
  });
});
