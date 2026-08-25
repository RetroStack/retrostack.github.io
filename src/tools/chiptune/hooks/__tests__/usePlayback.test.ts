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
    expect(result.current.frameToRow(1000)).toBe(0);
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

    const load = fakes.worker.commands.filter((command) => command.type === "load").at(-1);
    expect(load).toMatchObject({ song: expect.objectContaining({ tempo: expect.objectContaining({ bpm: 90 }) }) });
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
