/**
 * Editing while it plays, and looping.
 *
 * These are the two behaviours that make a queue-based transport usable rather
 * than merely correct: an edit has to be audible almost immediately despite the
 * queue, and a loop must not go silent at the seam.
 */

import { CHUNK_SECONDS, loadAndPlay, setup } from "./harness";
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
    const seek = harness.worker.commands.find((command) => command.type === "seek");
    expect(seek).toBeDefined();
    expect((seek as { frame: number }).frame).toBeGreaterThanOrEqual(position);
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

    const seek = harness.worker.commands.find((command) => command.type === "seek") as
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

    const after = harness.worker.commands.filter((command) => command.type === "load").at(-1);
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
