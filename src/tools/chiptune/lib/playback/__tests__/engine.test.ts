/**
 * The transport, driven against a hand-moved audio clock.
 *
 * These assert the things that make chunked playback work at all: chunks butt
 * up against each other exactly, the queue stays as deep as configured, and
 * falling behind the clock is counted rather than silently producing a gap.
 */

import { AudioEngine, type PlaybackSnapshot } from "../engine";
import { FakeAudioContext, FakeWorker } from "./fakes";
import { CHUNK_SECONDS, SAMPLE_RATE, loadAndPlay, setup } from "./harness";
import { audibleSong, twoChipSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { setTempo } from "@/tools/chiptune/lib/model/reducers";

beforeEach(resetTestIds);

const framesPerChunk = CHUNK_SECONDS * SAMPLE_RATE;

describe("load", () => {
  it("creates the graph and reports the song's length", async () => {
    const harness = setup();
    await harness.engine.load(audibleSong());
    harness.worker.flush();

    const snapshot = harness.engine.snapshot();
    expect(snapshot.state).toBe("stopped");
    expect(snapshot.totalFrames).toBeGreaterThan(0);
    expect(snapshot.sampleRate).toBe(SAMPLE_RATE);
    expect(harness.engine.analyser).not.toBeNull();
  });

  it("renders at the context's rate, not at a rate of its own choosing", async () => {
    const harness = setup();
    harness.context.sampleRate = 44100;
    await harness.engine.load(audibleSong());

    const load = harness.worker.commands.find((command) => command.type === "load");
    expect(load).toMatchObject({ sampleRate: 44100 });
  });

  it("resumes the context, which a browser leaves suspended until a gesture", async () => {
    const harness = setup();
    await harness.engine.load(audibleSong());

    expect(harness.context.state).toBe("running");
  });
});

describe("play", () => {
  it("fills the queue to the configured depth and no further", async () => {
    const harness = setup({ queueDepth: 3 });
    await loadAndPlay(harness);

    expect(harness.engine.snapshot().stats.queueDepth).toBe(3);
    expect(harness.context.liveSources()).toHaveLength(3);
  });

  it("schedules the first chunk slightly ahead, never in the past", async () => {
    const harness = setup();
    harness.context.currentTime = 5;
    await loadAndPlay(harness);

    expect(harness.context.sources[0].startedAt).toBeGreaterThan(5);
  });

  it("butts chunks up against each other with no gap", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    const [first, second, third] = harness.context.sources;
    expect(second.startedAt).toBeCloseTo((first.startedAt ?? 0) + CHUNK_SECONDS, 9);
    expect(third.startedAt).toBeCloseTo((second.startedAt ?? 0) + CHUNK_SECONDS, 9);
  });

  it("keeps the queue topped up as chunks finish", async () => {
    const harness = setup({ queueDepth: 3 });
    await loadAndPlay(harness);
    const scheduledFirst = harness.context.sources.length;

    harness.context.advanceTo((harness.context.sources[0].startedAt ?? 0) + CHUNK_SECONDS);
    harness.worker.flush();

    expect(harness.context.sources.length).toBeGreaterThan(scheduledFirst);
    expect(harness.engine.snapshot().stats.queueDepth).toBe(3);
  });

  it("does nothing on a second play while already playing", async () => {
    const harness = setup();
    await loadAndPlay(harness);
    const before = harness.context.sources.length;

    await harness.engine.play();
    harness.worker.flush();

    expect(harness.context.sources).toHaveLength(before);
  });
});

describe("position", () => {
  it("reads the clock rather than counting in JavaScript", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    const start = harness.context.sources[0].startedAt ?? 0;
    harness.context.currentTime = start + 0.05;

    expect(harness.engine.positionFrame).toBe(Math.round(0.05 * SAMPLE_RATE));
  });

  it("stays at zero before the first chunk begins", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    expect(harness.engine.positionFrame).toBe(0);
  });

  it("never runs past the end of the song", async () => {
    const harness = setup();
    await loadAndPlay(harness);
    harness.context.currentTime = 10_000;

    expect(harness.engine.positionFrame).toBe(harness.engine.snapshot().totalFrames);
  });
});

describe("seek", () => {
  it("tells the worker where to restart and reports the new position", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    harness.engine.seek(4000);
    harness.worker.flush();

    expect(harness.worker.commands.filter((command) => command.type === "seek")).toContainEqual(
      expect.objectContaining({ type: "seek", frame: 4000 }),
    );
    const chunk = harness.context.sources[harness.context.sources.length - 1];
    expect(chunk.startedAt).toBeGreaterThanOrEqual(harness.context.currentTime);
  });

  /*
   * A seek told the worker where to go on from and kept the generation, the
   * number that marks which answers are still wanted. Chunks asked for before
   * the seek and not yet answered came back under the same number and were
   * scheduled as if they followed it: a fifth of a second of the old place was
   * heard, the position jumped back, and the queue ran over its depth.
   */
  it("plays nothing that was asked for before it", async () => {
    const harness = setup({ queueDepth: 3 });
    await harness.engine.load(audibleSong());
    harness.worker.flush();
    // Playing, with its first chunks asked for and none answered yet.
    await harness.engine.play();
    const target = 3 * framesPerChunk;

    harness.engine.seek(target);
    harness.worker.flush();

    // What is heard first is the place sought.
    const first = harness.context.liveSources()[0];
    harness.context.currentTime = (first.startedAt ?? 0) + 0.001;
    expect(harness.engine.snapshot().positionFrame).toBeGreaterThanOrEqual(target);
    // And the queue is as deep as it is set to be, not deeper.
    expect(harness.context.liveSources()).toHaveLength(3);
    expect(harness.engine.snapshot().stats.queueDepth).toBe(3);
  });

  it("clamps to the song rather than accepting nonsense", async () => {
    const harness = setup();
    await loadAndPlay(harness);
    const { totalFrames } = harness.engine.snapshot();

    harness.engine.seek(-500);
    harness.worker.flush();
    expect(harness.engine.snapshot().positionFrame).toBe(0);

    harness.engine.seek(totalFrames * 4);
    harness.worker.flush();
    expect(harness.engine.snapshot().positionFrame).toBeLessThanOrEqual(totalFrames);
  });

  it("does not start playing a stopped transport", async () => {
    const harness = setup();
    await harness.engine.load(audibleSong());
    harness.worker.flush();

    harness.engine.seek(2000);
    harness.worker.flush();

    expect(harness.engine.snapshot().state).toBe("stopped");
    expect(harness.context.sources).toHaveLength(0);
  });
});

describe("stop and pause", () => {
  it("stop silences everything and returns to the start", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    harness.engine.stop();
    harness.worker.flush();

    expect(harness.engine.snapshot().state).toBe("stopped");
    expect(harness.engine.positionFrame).toBe(0);
    for (const source of harness.context.sources) expect(source.stopped).toBe(true);
  });

  it("pause keeps the position so play resumes from there", async () => {
    const harness = setup();
    await loadAndPlay(harness);
    harness.context.currentTime = (harness.context.sources[0].startedAt ?? 0) + 0.05;
    const paused = harness.engine.positionFrame;

    harness.engine.pause();
    harness.worker.flush();

    expect(harness.engine.snapshot().state).toBe("stopped");
    expect(harness.engine.snapshot().positionFrame).toBe(paused);
    expect(paused).toBeGreaterThan(0);
  });
});

describe("end of song", () => {
  /** A song short enough to run out inside a handful of chunks. */
  function shortSong() {
    return setTempo(audibleSong({ loopMode: "once" }), 960).song;
  }

  it("stops on its own once the last chunk has played", async () => {
    const harness = setup();
    await loadAndPlay(harness, shortSong());

    // Run the clock well past the end; every scheduled source finishes.
    for (let step = 0; step < 200; step++) {
      harness.context.advanceTo(harness.context.currentTime + CHUNK_SECONDS);
      harness.worker.flush();
      if (harness.engine.snapshot().state === "stopped") break;
    }

    expect(harness.engine.snapshot().state).toBe("stopped");
  });
});

describe("underruns", () => {
  it("counts a chunk that arrives after its slot and starts it now rather than in the past", async () => {
    const harness = setup({ queueDepth: 1 });
    await loadAndPlay(harness);
    expect(harness.engine.snapshot().stats.underruns).toBe(0);

    // The main thread stalls: the clock runs past the whole queue before the
    // next chunk is delivered.
    harness.context.advanceTo(harness.context.currentTime + 10);
    harness.worker.flush();

    expect(harness.engine.snapshot().stats.underruns).toBeGreaterThan(0);
    const last = harness.context.sources[harness.context.sources.length - 1];
    expect(last.startedAt).toBeGreaterThanOrEqual(harness.context.currentTime);
  });

  it("reports the realtime ratio the quality tier is judged on", async () => {
    const harness = setup({ renderMs: 5 });
    await loadAndPlay(harness);

    const { stats } = harness.engine.snapshot();
    expect(stats.lastRenderMs).toBe(5);
    // A 0.1 s chunk rendered in 5 ms is 20× realtime.
    expect(stats.realtimeRatio).toBeCloseTo(((framesPerChunk / SAMPLE_RATE) * 1000) / 5, 6);
  });
});

describe("subscription and disposal", () => {
  it("hands a new subscriber the current state immediately", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    let seen: PlaybackSnapshot | null = null;
    engineSubscribeOnce(harness.engine, (snapshot) => (seen = snapshot));

    expect(seen).not.toBeNull();
    expect(seen!.state).toBe("playing");
  });

  it("stops notifying after unsubscribe", async () => {
    const harness = setup();
    await harness.engine.load(audibleSong());
    harness.worker.flush();

    let calls = 0;
    const unsubscribe = harness.engine.subscribe(() => calls++);
    const afterSubscribe = calls;
    unsubscribe();

    harness.engine.seek(100);
    harness.worker.flush();

    expect(calls).toBe(afterSubscribe);
  });

  it("forwards render warnings to their own listeners", async () => {
    const harness = setup();
    const warnings: unknown[] = [];
    harness.engine.onWarnings((batch) => warnings.push(...batch));

    // A SID's frequency register is 16 bits, so it tops out below 4 kHz — a
    // note up at 12 kHz raises a range warning while it renders.
    const song = twoChipSong();
    for (const pattern of Object.values(song.patterns)) {
      pattern.notes = pattern.notes.map((note) => ({ ...note, pitch: 127 }));
    }
    await loadAndPlay(harness, song);

    expect(warnings.length).toBeGreaterThan(0);
  });

  it("tears down the worker and the context", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    harness.engine.dispose();

    expect(harness.worker.terminated).toBe(true);
    expect(harness.context.state).toBe("closed");
    expect(harness.engine.snapshot().state).toBe("idle");
  });
});

/**
 * A worker that fails is the one failure mode with no other symptom: it answers
 * nothing, so the queue never fills, the playhead never moves, and the only
 * thing the user sees is a Pause button over silence. These pin that the
 * transport gives up instead of sitting there.
 */
/*
 * A browser that will not give the page audio. Making the context threw, the
 * throw came out of load and play as a rejection, and whoever had not caught
 * it showed nothing.
 */
describe("when the browser gives no audio", () => {
  let logged: jest.SpyInstance;
  beforeEach(() => {
    logged = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => logged.mockRestore());

  const engineWithout = (what: "context" | "resume") => {
    const context = new FakeAudioContext();
    if (what === "resume") context.resume = () => Promise.reject(new DOMException("The page may not play audio.", "NotAllowedError"));
    return new AudioEngine({
      createContext: () => {
        if (what === "context") throw new DOMException("No audio device.", "NotSupportedError");
        return context;
      },
      createWorker: () => new FakeWorker(1),
      chunkSeconds: CHUNK_SECONDS,
      queueDepth: 3,
      quality: "fast",
    });
  };

  it.each(["context", "resume"] as const)("says so and does not throw, when the %s is refused", async (what) => {
    const engine = engineWithout(what);
    const told: string[] = [];
    engine.onFailure((message) => told.push(message));

    await expect(engine.load(audibleSong())).resolves.toBeUndefined();

    expect(engine.snapshot().lastError).toBe("This browser could not start audio.");
    expect(engine.snapshot().state).not.toBe("playing");
    expect(told).toEqual(["This browser could not start audio."]);
    expect(logged).toHaveBeenCalledWith("[chiptune] playback failed:", expect.any(DOMException));

    await expect(engine.play()).resolves.toBeUndefined();
    expect(engine.snapshot().state).not.toBe("playing");
  });
});

describe("when the worker fails", () => {
  let logged: jest.SpyInstance;

  beforeEach(() => {
    logged = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    logged.mockRestore();
  });

  it("stops the transport when the worker script never loads", async () => {
    const harness = setup();
    await loadAndPlay(harness);
    expect(harness.engine.snapshot().state).toBe("playing");

    harness.worker.onerror?.({ message: "Failed to load", filename: "audio.worker.ts" });

    expect(harness.engine.snapshot().state).toBe("stopped");
  });

  it("says what failed, rather than logging nothing", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    harness.worker.onerror?.({ message: "Failed to load", filename: "audio.worker.ts" });

    expect(logged).toHaveBeenCalledWith(
      "[chiptune] playback failed:",
      expect.stringContaining("Failed to load"),
    );
  });

  /*
   * The engine logged why it had stopped and told nobody: the snapshot had no
   * place for it, so Play went back to being Play and that was all the page
   * could show.
   */
  it("keeps why it stopped where the page can show it, tells whoever listens once, and forgets it on the next play", async () => {
    const harness = setup();
    await loadAndPlay(harness);
    expect(harness.engine.snapshot().lastError).toBeNull();
    const told: string[] = [];
    harness.engine.onFailure((message) => told.push(message));

    harness.worker.onerror?.({ message: "Failed to load", filename: "https://example.test/_next/static/audio.worker.js" });

    const said = "Playback stopped: the audio renderer failed. Press Play to try again.";
    expect(harness.engine.snapshot().lastError).toBe(said);
    expect(harness.snapshots.at(-1)!.lastError).toBe(said);
    expect(told).toEqual([said]);

    await harness.engine.play();

    expect(harness.engine.snapshot().lastError).toBeNull();
  });

  it("gives the script's address to the console, not to the user", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    harness.worker.onerror?.({ message: "Failed to load", filename: "https://example.test/_next/static/audio.worker.js" });

    expect(harness.engine.snapshot().lastError).not.toMatch(/example\.test|worker\.js/);
    expect(logged).toHaveBeenCalledWith("[chiptune] playback failed:", expect.stringContaining("audio.worker.js"));
  });

  it("logs a render error with the stack the worker sent", async () => {
    const harness = setup();
    await loadAndPlay(harness);
    // The run the engine is on: the newest generation it has sent the worker.
    const generation = Math.max(...harness.worker.commands.map((command) => ("generation" in command ? command.generation : -1)));

    harness.worker.onmessage?.({
      data: { type: "error", generation, message: "phase is not a number", stack: "Error: phase is not a number\n    at SidVoice.render" },
    } as MessageEvent);

    expect(harness.engine.snapshot().lastError).toBe("Playback stopped: the audio renderer failed. Press Play to try again.");
    expect(logged).toHaveBeenCalledWith("[chiptune] playback failed:", "phase is not a number", expect.stringContaining("at SidVoice.render"));
  });

  it("still reports a failure when the event carries no message", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    harness.worker.onerror?.({});

    expect(logged).toHaveBeenCalledWith("[chiptune] playback failed:", expect.stringContaining("failed to start"));
    expect(harness.engine.snapshot().state).toBe("stopped");
  });

  /*
   * A worker whose script never loaded is dead for good. The engine kept it:
   * the next Play posted to it, nothing ever came back, and the transport
   * read Pause over silence, the state `fail` exists to end. A new worker is
   * made for the next attempt, which is what lets a second try succeed after
   * a network fault.
   */
  describe("and Play is pressed again", () => {
    /** An engine whose first worker dies; every worker it asks for is kept. */
    function dying() {
      const workers: FakeWorker[] = [];
      const context = new FakeAudioContext();
      const engine = new AudioEngine({
        createContext: () => context,
        createWorker: () => {
          const worker = new FakeWorker();
          workers.push(worker);
          return worker;
        },
        chunkSeconds: CHUNK_SECONDS,
        queueDepth: 3,
        quality: "fast",
      });
      return { engine, workers, context };
    }

    it("plays through a worker made afresh", async () => {
      const { engine, workers, context } = dying();
      await engine.load(audibleSong());
      workers[0].flush();
      await engine.play();
      workers[0].onerror?.({ message: "Failed to load", filename: "audio.worker.ts" });
      expect(engine.snapshot().state).toBe("stopped");

      await engine.play();
      workers.at(-1)!.flush();

      expect(workers).toHaveLength(2);
      expect(workers[0].terminated).toBe(true);
      expect(engine.snapshot().state).toBe("playing");
      // And it is heard: the new worker was sent the song and answered with audio.
      expect(workers[1].commands.map((command) => command.type)).toEqual(expect.arrayContaining(["load", "render"]));
      expect(context.liveSources().length).toBeGreaterThan(0);
    });

    it("does the same after a message that could not be read", async () => {
      const { engine, workers, context } = dying();
      await engine.load(audibleSong());
      workers[0].flush();
      await engine.play();
      workers[0].onmessageerror?.({});

      await engine.play();
      workers.at(-1)!.flush();

      expect(workers).toHaveLength(2);
      expect(context.liveSources().length).toBeGreaterThan(0);
    });

    it("plays from where the playhead was put in the meantime", async () => {
      const { engine, workers, context } = dying();
      await engine.load(audibleSong());
      workers[0].flush();
      workers[0].onerror?.({});

      // With no worker to tell: the place is kept for the one that is made on Play.
      engine.seek(2 * framesPerChunk);
      await engine.play();
      workers.at(-1)!.flush();

      expect(workers[1].commands.slice(0, 2)).toMatchObject([{ type: "load" }, { type: "seek", frame: 2 * framesPerChunk }]);
      expect(context.liveSources().length).toBeGreaterThan(0);
      expect(engine.snapshot().state).toBe("playing");
    });

    it("keeps one audio context through it", async () => {
      let contexts = 0;
      const workers: FakeWorker[] = [];
      const engine = new AudioEngine({
        createContext: () => {
          contexts += 1;
          return new FakeAudioContext();
        },
        createWorker: () => {
          workers.push(new FakeWorker());
          return workers.at(-1)!;
        },
        chunkSeconds: CHUNK_SECONDS,
        queueDepth: 3,
        quality: "fast",
      });
      await engine.load(audibleSong());
      workers[0].onerror?.({});

      await engine.play();

      expect(contexts).toBe(1);
    });
  });

  // A song that cannot be loaded fails once. Every chunk asked for with it used to be able to say so again.
  it("reports a song that will not load once, however many chunks were asked for with it", async () => {
    const harness = setup();
    await loadAndPlay(harness);
    logged.mockClear();

    // A song the renderer cannot be built for: its tempo is not a number.
    const broken = { ...audibleSong(), tempo: { bpm: Number.NaN, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 } };
    harness.engine.patch({ ...broken, tracks: null } as never);
    harness.worker.flush();

    expect(harness.engine.snapshot().state).toBe("stopped");
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it("treats an unreadable message the same way", async () => {
    const harness = setup();
    await loadAndPlay(harness);

    harness.worker.onmessageerror?.({});

    expect(harness.engine.snapshot().state).toBe("stopped");
  });
});

/** Subscribe, capture the immediate snapshot, and unsubscribe again. */
function engineSubscribeOnce(engine: AudioEngine, listener: (snapshot: PlaybackSnapshot) => void): void {
  const unsubscribe = engine.subscribe(listener);
  unsubscribe();
}
