/**
 * The transport binding.
 *
 * The behaviour worth pinning here is not the engine's — that has its own suite
 * — but the React-specific parts: no `AudioContext` before a user gesture, the
 * position kept out of React state, edits pushed through `patch`, and teardown
 * on unmount.
 */

import { act, renderHook, waitFor } from "@testing-library/react";

// `import.meta.url` cannot be compiled by ts-jest's CommonJS output, which is
// the whole reason the worker is constructed behind a factory module. Every
// test here injects its own engine, so the real factory is never called.
jest.mock("@/tools/chiptune/worker/renderWorkerFactory", () => ({
  createRenderWorker: () => {
    throw new Error("The render worker factory must not be reached from tests");
  },
}));

import { usePlayback } from "@/tools/chiptune/hooks/usePlayback";
import { AudioEngine } from "@/tools/chiptune/lib/playback/engine";
import { FakeAudioContext, FakeWorker } from "@/tools/chiptune/lib/playback/__tests__/fakes";
import { audibleSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { setTempo } from "@/tools/chiptune/lib/model/reducers";
import type { Song } from "@/tools/chiptune/lib/types";
import { rowsToSeconds } from "@/tools/chiptune/lib/model/position";

beforeEach(resetTestIds);

/**
 * One engine over the fakes, with the worker flushed automatically.
 *
 * The engine suite drives the worker by hand to inspect in-between states; here
 * the interest is in what the hook exposes once things have settled.
 */
function harness() {
  const context = new FakeAudioContext();
  const worker = new FakeWorker();
  let engine: AudioEngine | null = null;
  let created = 0;

  const originalPost = worker.postMessage.bind(worker);
  worker.postMessage = (message: unknown) => {
    originalPost(message);
    queueMicrotask(() => worker.flush());
  };

  return {
    context,
    worker,
    get engine() {
      return engine;
    },
    get created() {
      return created;
    },
    createEngine: () => {
      created += 1;
      engine = new AudioEngine({
        createContext: () => context,
        createWorker: () => worker,
        chunkSeconds: 0.1,
        queueDepth: 2,
        quality: "fast",
      });
      return engine;
    },
  };
}

function render(song: Song | null, fakes: ReturnType<typeof harness>) {
  return renderHook(({ current }: { current: Song | null }) => usePlayback(current, { createEngine: fakes.createEngine }), {
    initialProps: { current: song },
  });
}

/*
 * The hook hands the page why playback stopped, and tells it once per
 * failure, so the page can say so. A context that cannot be made used to come
 * out of play() as a rejection instead.
 */
describe("when playback cannot start", () => {
  it("says why, once, without rejecting, and tries the load again on the next play", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    let created = 0;
    const told: string[] = [];
    const { result } = renderHook(() =>
      usePlayback(audibleSong(), {
        createEngine: () =>
          new AudioEngine({
            createContext: () => {
              created += 1;
              throw new DOMException("No audio device.", "NotSupportedError");
            },
            createWorker: () => new FakeWorker(),
            chunkSeconds: 0.1,
            queueDepth: 2,
            quality: "fast",
          }),
        onFailure: (message) => told.push(message),
      }),
    );
    expect(result.current.lastError).toBeNull();

    await act(async () => {
      await expect(result.current.play()).resolves.toBeUndefined();
    });

    expect(result.current.lastError).toBe("This browser could not start audio.");
    expect(result.current.isPlaying).toBe(false);
    expect(told).toEqual(["This browser could not start audio."]);

    // The song was never attached, so the next press is a first play again.
    await act(async () => {
      await result.current.play();
    });
    expect(created).toBe(2);
    expect(told).toHaveLength(2);
    quiet.mockRestore();
  });
});

describe("before the first play", () => {
  it("builds nothing, because a browser leaves a context suspended until a gesture", () => {
    const fakes = harness();
    const { result } = render(audibleSong(), fakes);

    expect(fakes.created).toBe(0);
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.isReady).toBe(false);
    expect(result.current.analyser).toBeNull();
  });

  it("reports a zero position rather than throwing", () => {
    const fakes = harness();
    const { result } = render(audibleSong(), fakes);

    expect(result.current.getPositionFrame()).toBe(0);
    expect(result.current.frameToRow(result.current.getPositionFrame())).toBe(0);
  });

  it("has no row length to divide by when there is no song at all", () => {
    const fakes = harness();
    const { result } = render(null, fakes);

    expect(result.current.frameToRow(1000)).toBe(0);
    expect(result.current.rowToFrame(8)).toBe(0);
  });

  it("does nothing on play with no song", async () => {
    const fakes = harness();
    const { result } = render(null, fakes);

    await act(async () => {
      await result.current.play();
    });

    expect(fakes.created).toBe(0);
  });
});

describe("playing", () => {
  it("creates the engine on the first play and starts the transport", async () => {
    const fakes = harness();
    const { result } = render(audibleSong(), fakes);

    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.isPlaying).toBe(true));

    expect(fakes.created).toBe(1);
    expect(fakes.context.state).toBe("running");
    expect(result.current.totalFrames).toBeGreaterThan(0);
    expect(result.current.analyser).not.toBeNull();
  });

  it("reuses the same engine on a second play", async () => {
    const fakes = harness();
    const { result } = render(audibleSong(), fakes);

    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.isPlaying).toBe(true));
    act(() => result.current.pause());
    await act(async () => {
      await result.current.play();
    });

    expect(fakes.created).toBe(1);
  });

  it("keeps the position out of React state", async () => {
    const fakes = harness();
    const { result } = render(audibleSong(), fakes);

    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.isPlaying).toBe(true));

    const start = fakes.context.sources[0].startedAt ?? 0;
    fakes.context.currentTime = start + 0.05;

    // No re-render happened, yet the reading is current.
    expect(result.current.getPositionFrame()).toBe(Math.round(0.05 * fakes.context.sampleRate));
  });

  it("reads a swung song's position in its own rows, before the first play and after", async () => {
    const fakes = harness();
    const song = audibleSong();
    const swung = { ...song, tempo: { ...song.tempo, swing: 0.8 } };
    const { result } = render(swung, fakes);
    const straightRow = render(song, harness()).result.current.rowToFrame(1);

    // Row 1 is late by 0.4 of a row, and row 2 is where it was.
    expect(result.current.rowToFrame(1)).toBeCloseTo(straightRow * 1.4, 0);
    expect(result.current.rowToFrame(2)).toBeCloseTo(straightRow * 2, 0);
    expect(result.current.frameToRow(result.current.rowToFrame(1))).toBeCloseTo(1, 2);
    expect(Math.floor(result.current.frameToRow(straightRow * 1.2))).toBe(0);

    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.totalFrames).toBeGreaterThan(0));

    // The same from what the worker reports of the song it is rendering.
    const row = result.current.rowToFrame(2) / 2;
    expect(result.current.rowToFrame(1)).toBeCloseTo(row * 1.4, 0);
    expect(result.current.frameToRow(result.current.rowToFrame(3))).toBeCloseTo(3, 2);
  });

  it("converts between frames and rows once a song has loaded", async () => {
    const fakes = harness();
    const { result } = render(audibleSong(), fakes);

    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.totalFrames).toBeGreaterThan(0));

    const frame = result.current.rowToFrame(4);
    expect(frame).toBeGreaterThan(0);
    expect(result.current.frameToRow(frame)).toBeCloseTo(4, 3);
  });
});

describe("editing while it plays", () => {
  it("pushes a changed song into the running engine", async () => {
    const fakes = harness();
    const song = audibleSong();
    const view = render(song, fakes);

    await act(async () => {
      await view.result.current.play();
    });
    await waitFor(() => expect(view.result.current.isPlaying).toBe(true));

    await act(async () => {
      view.rerender({ current: setTempo(song, 90).song });
    });

    // As an edit, which the worker takes without starting its chips over; the song was loaded once, at Play.
    const edit = fakes.worker.commands.filter((command) => command.type === "patch").at(-1);
    expect(fakes.worker.commands.filter((command) => command.type === "load")).toHaveLength(1);
    expect(edit).toMatchObject({ song: expect.objectContaining({ tempo: expect.objectContaining({ bpm: 90 }) }) });
  });

  it("ignores song changes before anything is playing", () => {
    const fakes = harness();
    const song = audibleSong();
    const view = render(song, fakes);

    view.rerender({ current: setTempo(song, 90).song });

    expect(fakes.created).toBe(0);
  });
});

describe("loop", () => {
  it("remembers the setting made before the engine exists", async () => {
    const fakes = harness();
    const { result } = render(audibleSong(), fakes);

    act(() => result.current.setLoop(true));
    expect(result.current.loop).toBe(true);

    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.isPlaying).toBe(true));

    // Applied to the engine on start, not silently dropped.
    act(() => result.current.setLoop(false));
    expect(result.current.loop).toBe(false);
  });
});

describe("teardown", () => {
  it("disposes the engine on unmount so no worker is left rendering", async () => {
    const fakes = harness();
    const view = render(audibleSong(), fakes);

    await act(async () => {
      await view.result.current.play();
    });
    await waitFor(() => expect(view.result.current.isPlaying).toBe(true));

    view.unmount();

    expect(fakes.worker.terminated).toBe(true);
    expect(fakes.context.state).toBe("closed");
  });
});

/**
 * Anything that makes a sound builds the engine, and the engine emits a snapshot
 * the moment it is subscribed to. When "has a song been loaded" was inferred from
 * "has a snapshot arrived", auditioning first meant the first Play skipped the
 * load for the rest of the session: the worker was never sent the song, so it
 * discarded the render commands and the transport sat over silence.
 *
 * Clicking a piano key, dragging a note, the drum grid, the preset picker and
 * hovering a chord chip all reach `audition`, so this is the ordinary way to use
 * the tool rather than a corner case.
 */
/**
 * These three drive a real render of an audible song through the fake worker,
 * which is a few seconds of work on its own and considerably more when the full
 * suite runs in parallel — Jest's 5 s default failed them intermittently under
 * whole-repo contention. The work is genuinely slow, not hung.
 */
const AUDITION_TIMEOUT_MS = 60_000;

/*
 * A click on the ruler before the first Play did nothing. Rows are turned
 * into frames with numbers the worker reports once a song is loaded, and
 * nothing is loaded until the first Play: every row came out as frame zero,
 * sent to an engine that did not exist yet.
 */
describe("a place chosen before the first play", () => {
  it("is where the playhead stands, and where playback starts", async () => {
    const fakes = harness();
    const song = audibleSong({ loopMode: "untilNext", lengthBars: 4 });
    const { result } = render(song, fakes);

    act(() => result.current.seekRow(24));

    // Drawn there at once, with nothing loaded and no audio asked for.
    expect(result.current.frameToRow(result.current.getPositionFrame())).toBeCloseTo(24, 3);
    expect(fakes.created).toBe(0);

    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.isPlaying).toBe(true));
    await waitFor(() => expect(fakes.context.sources.length).toBeGreaterThan(0));

    // The worker was sent to that row before it rendered anything, and that is where the song is.
    const frame = Math.round(rowsToSeconds(24, song.tempo) * fakes.context.sampleRate);
    expect(fakes.worker.commands.filter((command) => command.type === "seek")).toEqual([expect.objectContaining({ frame })]);
    expect(result.current.frameToRow(result.current.getPositionFrame())).toBeGreaterThanOrEqual(24);
  }, AUDITION_TIMEOUT_MS);

  it("is given up on Stop, which goes back to the start", () => {
    const fakes = harness();
    const { result } = render(audibleSong(), fakes);

    act(() => result.current.seekRow(24));
    act(() => result.current.stop());

    expect(result.current.getPositionFrame()).toBe(0);
  });
});

describe("auditioning before the first play", () => {
  const PITCH = 60;
  const instrumentOf = (song: Song) => Object.values(song.instruments)[0];

  it("still loads the song when play follows an audition", async () => {
    const fakes = harness();
    const song = audibleSong();
    const { result } = render(song, fakes);

    await act(async () => {
      result.current.audition(PITCH, instrumentOf(song));
    });
    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.isPlaying).toBe(true));

    expect(fakes.worker.commands.some((command) => command.type === "load")).toBe(true);
    expect(result.current.totalFrames).toBeGreaterThan(0);
  }, AUDITION_TIMEOUT_MS);

  it("reports an audition the browser will not give audio for, where its failure went unheard", async () => {
    const fakes = harness();
    fakes.context.resume = () => Promise.reject(new Error("no audio here"));
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    const song = audibleSong();
    const { result } = render(song, fakes);

    await act(async () => {
      result.current.audition(PITCH, instrumentOf(song));
    });

    await waitFor(() => expect(errors).toHaveBeenCalledWith("[chiptune] an audition could not sound:", expect.any(Error)));
    expect(fakes.context.sources).toHaveLength(0);
    errors.mockRestore();
  }, AUDITION_TIMEOUT_MS);

  it("auditions a chord as one sound: one source, left playing", async () => {
    const fakes = harness();
    const song = audibleSong();
    const { result } = render(song, fakes);

    await act(async () => {
      result.current.audition([60, 64, 67], instrumentOf(song));
    });

    await waitFor(() => expect(fakes.context.sources).toHaveLength(1));
    expect(fakes.context.sources[0].stopped).toBe(false);
  }, AUDITION_TIMEOUT_MS);

  it("advances the position rather than reporting playing over silence", async () => {
    const fakes = harness();
    const song = audibleSong();
    const { result } = render(song, fakes);

    await act(async () => {
      result.current.audition(PITCH, instrumentOf(song));
    });
    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.isPlaying).toBe(true));

    await act(async () => {
      fakes.context.advanceTo(fakes.context.currentTime + 0.1);
    });

    expect(result.current.getPositionFrame()).toBeGreaterThan(0);
  }, AUDITION_TIMEOUT_MS);

  it("loads once, so resuming after a pause is not a restart", async () => {
    const fakes = harness();
    const song = audibleSong();
    const { result } = render(song, fakes);

    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.isPlaying).toBe(true));

    await act(async () => {
      result.current.pause();
    });
    // `pause` reloads the worker at the resume point itself, so the count to
    // watch is what the *second play* adds on top of that.
    const loadsAfterPause = fakes.worker.commands.filter((command) => command.type === "load").length;

    await act(async () => {
      await result.current.play();
    });

    // A load here would bump the generation and drop the queue, which is heard
    // as the song starting over instead of carrying on.
    expect(fakes.worker.commands.filter((command) => command.type === "load")).toHaveLength(loadsAfterPause);
  }, AUDITION_TIMEOUT_MS);
});

/*
 * Back to Start is a seek to the first row: a song that is playing plays on
 * from there. The button used to stop it.
 */
describe("going back to the start while playing", () => {
  it("plays on, from the first row", async () => {
    const fakes = harness();
    const song = audibleSong({ loopMode: "untilNext", lengthBars: 4 });
    const { result } = render(song, fakes);
    act(() => result.current.seekRow(24));
    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.isPlaying).toBe(true));
    expect(result.current.frameToRow(result.current.getPositionFrame())).toBeGreaterThanOrEqual(24);

    act(() => result.current.seekRow(0));

    expect(result.current.isPlaying).toBe(true);
    expect(result.current.frameToRow(result.current.getPositionFrame())).toBeLessThan(1);
    // The same engine: nothing was stopped and started again.
    expect(fakes.created).toBe(1);
  }, AUDITION_TIMEOUT_MS);
});

/*
 * The quality tier was read once and could not be changed: the tiers, their
 * descriptions and the write of the preference were there, with no caller.
 * An engine is built for one tier, worker and filters, so a change of tier
 * ends it and the next Play builds another.
 */
describe("a change of quality tier", () => {
  /** Engines over the fakes, each remembered with the tier it was asked for. */
  function tiered() {
    const built: { tier: string; context: FakeAudioContext; worker: FakeWorker }[] = [];
    const createEngine = (tier: "fast" | "accurate" | "maximum") => {
      const context = new FakeAudioContext();
      const worker = new FakeWorker();
      const post = worker.postMessage.bind(worker);
      worker.postMessage = (message: unknown) => {
        post(message);
        queueMicrotask(() => worker.flush());
      };
      built.push({ tier, context, worker });
      // Rendered at the cheapest tier whatever was asked for: what is checked is which tier the hook asked for.
      return new AudioEngine({ createContext: () => context, createWorker: () => worker, chunkSeconds: 0.1, queueDepth: 2, quality: "fast" });
    };
    const view = (song: Song) =>
      renderHook(({ quality }: { quality: "fast" | "accurate" | "maximum" }) => usePlayback(song, { createEngine, quality }), {
        initialProps: { quality: "accurate" },
      });
    return { built, view };
  }
  const playing = async (result: { current: ReturnType<typeof usePlayback> }) => {
    await act(async () => {
      await result.current.play();
    });
    await waitFor(() => expect(result.current.isPlaying).toBe(true));
  };

  it("ends the engine built for the old tier, and the next play builds one for the new", async () => {
    const { built, view } = tiered();
    const { result, rerender } = view(audibleSong());
    await playing(result);
    expect(built.map((engine) => engine.tier)).toEqual(["accurate"]);

    act(() => result.current.resetEngine());
    rerender({ quality: "fast" });

    // Stopped, with nothing left rendering and no audio device held.
    expect(built[0].worker.terminated).toBe(true);
    expect(built[0].context.state).toBe("closed");
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.isReady).toBe(false);
    expect(result.current.analyser).toBeNull();
    // Nothing is built until there is a gesture to build it in.
    expect(built).toHaveLength(1);

    await playing(result);
    expect(built.map((engine) => engine.tier)).toEqual(["accurate", "fast"]);
    // The new engine was handed the song: it is not taken for loaded because the old one was.
    expect(built[1].worker.commands.some((command) => command.type === "load")).toBe(true);
  }, AUDITION_TIMEOUT_MS);

  it("keeps the place, so the next play goes on from where the song was", async () => {
    const { built, view } = tiered();
    const song = audibleSong({ loopMode: "untilNext", lengthBars: 4 });
    const { result, rerender } = view(song);
    await playing(result);
    act(() => result.current.pause());
    act(() => result.current.seekRow(24));

    act(() => result.current.resetEngine());
    rerender({ quality: "fast" });

    // The playhead stands where it stood.
    expect(result.current.frameToRow(result.current.getPositionFrame())).toBeCloseTo(24, 1);

    await playing(result);
    const frame = Math.round(rowsToSeconds(24, song.tempo) * built[1].context.sampleRate);
    expect(built[1].worker.commands.filter((command) => command.type === "seek")).toEqual([expect.objectContaining({ frame })]);
  }, AUDITION_TIMEOUT_MS);

  it("does nothing where no engine has been built", () => {
    const { built, view } = tiered();
    const { result } = view(audibleSong());

    act(() => result.current.resetEngine());

    expect(built).toHaveLength(0);
    expect(result.current.getPositionFrame()).toBe(0);
  });
});
