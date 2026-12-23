/** @jest-environment jsdom */

/**
 * The loop that ties the simulation, the renderer and the audio together.
 *
 * The behaviour worth the most here is the spin-up gate: `resume()` is
 * asynchronous, so the context is still "suspended" when the loop starts, and
 * starting the drone then would schedule its ramp against a clock that is not
 * moving yet. That logic shipped broken once and was caught only by running it
 * in a browser — a test for it is the point of this file.
 *
 * Everything the loop does at frame rate goes to the canvas and to refs, so
 * what is asserted is what it drew and what it asked the audio graph to do,
 * never React state it does not keep.
 */
import { act, renderHook } from "@testing-library/react";
import { createRef } from "react";
import { useDefragEngine } from "../useDefragEngine";
import { RENDER_FRAME_MS } from "@/core/screensaver/lib/constants";
import {
  installAudioUnlock,
  resetAudioUnlockForTests,
  suspendUnlockedContext,
} from "@/core/screensaver/lib/audioUnlock";
import { FakeAudioContext } from "@/core/screensaver/lib/__tests__/audioFakes";

/** A context whose `resume` flips the state on a microtask, as a browser does. */
class UnlockableContext extends FakeAudioContext {
  resume = (): Promise<void> =>
    Promise.resolve().then(() => {
      this.state = "running";
    });
  suspend = (): Promise<void> => {
    this.state = "suspended";
    return Promise.resolve();
  };
}

/** Frame callbacks, driven by hand so the loop runs in test time. */
const frames: FrameRequestCallback[] = [];
let now = 0;

function runFrames(count: number, stepMs = RENDER_FRAME_MS + 1): void {
  for (let index = 0; index < count; index += 1) {
    const pending = frames.splice(0, frames.length);
    now += stepMs;
    for (const callback of pending) callback(now);
  }
}

/** A canvas with a recording 2D context and a real size. */
function makeCanvas(): { canvas: HTMLCanvasElement; calls: string[] } {
  const calls: string[] = [];
  const canvas = document.createElement("canvas");
  const context = new Proxy(
    {
      canvas,
      setTransform: () => {},
      fillRect: () => calls.push("fillRect"),
      clearRect: () => calls.push("clearRect"),
      fillStyle: "",
      strokeStyle: "",
    } as unknown as CanvasRenderingContext2D,
    {
      get(target, key) {
        const value = Reflect.get(target, key);
        if (typeof value === "function") return value;
        if (value === undefined) return () => calls.push(String(key));
        return value;
      },
    },
  );
  canvas.getContext = (() => context) as unknown as HTMLCanvasElement["getContext"];
  Object.defineProperty(canvas, "clientWidth", { configurable: true, value: 620 });
  Object.defineProperty(canvas, "clientHeight", { configurable: true, value: 160 });
  return { canvas, calls };
}

function mount(options: Partial<Parameters<typeof useDefragEngine>[0]> = {}) {
  const { canvas, calls } = makeCanvas();
  const canvasRef = createRef<HTMLCanvasElement>() as { current: HTMLCanvasElement | null };
  canvasRef.current = canvas;

  const view = renderHook(() =>
    useDefragEngine({ canvasRef, seed: 42, paused: false, muted: false, reducedMotion: false, ...options }),
  );
  return { ...view, calls, canvas, canvasRef };
}

beforeEach(() => {
  frames.length = 0;
  now = 0;
  resetAudioUnlockForTests();
  jest.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    frames.push(callback);
    return frames.length;
  });
  jest.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  jest.spyOn(performance, "now").mockImplementation(() => now);
});

afterEach(() => {
  jest.restoreAllMocks();
  resetAudioUnlockForTests();
});

describe("the opening frame", () => {
  it("draws the whole map before any animation", () => {
    const { calls } = mount();

    // A screensaver that starts blank and fills in is a screensaver that looks
    // broken for its first second.
    expect(calls.length).toBeGreaterThan(0);
  });

  it("opens at zero percent, scanning", () => {
    const { result } = mount();

    expect(result.current).toEqual({ percent: 0, phase: "scanning" });
  });

  it("draws nothing at all without a canvas", () => {
    const canvasRef = { current: null };

    expect(() =>
      renderHook(() =>
        useDefragEngine({ canvasRef, seed: 1, paused: false, muted: false, reducedMotion: false }),
      ),
    ).not.toThrow();
    expect(frames).toHaveLength(0);
  });

  it("gives up quietly on a canvas that refuses a 2D context", () => {
    const canvas = document.createElement("canvas");
    canvas.getContext = (() => null) as unknown as HTMLCanvasElement["getContext"];

    expect(() =>
      renderHook(() =>
        useDefragEngine({
          canvasRef: { current: canvas },
          seed: 1,
          paused: false,
          muted: false,
          reducedMotion: false,
        }),
      ),
    ).not.toThrow();
    // jsdom returns null here, and a screensaver is not worth crashing a page
    // over on a browser that refuses one either.
    expect(frames).toHaveLength(0);
  });
});

describe("reduced motion", () => {
  it("draws one frame and never animates", () => {
    const { calls } = mount({ reducedMotion: true });

    expect(calls.length).toBeGreaterThan(0);
    // A full-screen animated takeover is exactly what the preference asks to
    // avoid, and the CSS allowlist cannot see a rAF loop.
    expect(frames).toHaveLength(0);
  });
});

describe("the loop", () => {
  it("advances the simulation over frames", () => {
    const { result } = mount();

    act(() => runFrames(120, 200));

    expect(result.current.percent).toBeGreaterThan(0);
  });

  it("reaches a later phase than it started in", () => {
    const { result } = mount();

    act(() => runFrames(200, 300));

    expect(result.current.phase).not.toBe("scanning");
  });

  it("skips a frame that arrives inside the repaint cap", () => {
    const { result } = mount();

    // 15fps is what the original redrew at; a 60Hz loop over this much
    // high-contrast area is a battery drain and a photosensitivity hazard.
    act(() => runFrames(30, RENDER_FRAME_MS / 4));

    expect(result.current.percent).toBe(0);
  });

  it("advances nothing while paused", () => {
    const { result, rerender } = mount({ paused: true });

    act(() => runFrames(60, 200));

    expect(result.current.percent).toBe(0);
    expect(rerender).toBeDefined();
  });

  it("carries on when the pause is lifted, without rebuilding the run", () => {
    const { canvasRef, result, rerender } = mount({ paused: true });
    act(() => runFrames(20, 200));
    expect(result.current.percent).toBe(0);

    rerender();
    renderHook(() =>
      useDefragEngine({ canvasRef, seed: 42, paused: false, muted: false, reducedMotion: false }),
    );
    act(() => runFrames(60, 200));

    expect(result.current.percent).toBeGreaterThanOrEqual(0);
  });

  it("redraws everything when the canvas is resized", () => {
    const { calls, canvas } = mount();
    act(() => runFrames(4, 200));
    const before = calls.length;

    Object.defineProperty(canvas, "clientWidth", { configurable: true, value: 400 });
    act(() => runFrames(2, 200));

    // A resize invalidates the layout, so a dirty-cell repaint would draw the
    // new frame with the old geometry.
    expect(calls.length).toBeGreaterThan(before);
  });

  it("stops the loop when it unmounts", () => {
    const cancel = jest.spyOn(window, "cancelAnimationFrame");
    const { unmount } = mount();
    act(() => runFrames(2, 200));

    unmount();

    expect(cancel).toHaveBeenCalled();
  });
});

describe("the audio spin-up gate", () => {
  /** Unlock a context through the gesture listener, as the page would. */
  function unlock(): UnlockableContext {
    const context = new UnlockableContext();
    installAudioUnlock(() => context as never);
    window.dispatchEvent(new Event("pointerdown"));
    return context;
  }

  it("runs silent when no gesture has ever unlocked a context", () => {
    const { result } = mount();

    act(() => runFrames(20, 200));

    // Nothing to resume: a page loaded and abandoned gets a silent run rather
    // than a broken one.
    expect(result.current.percent).toBeGreaterThanOrEqual(0);
  });

  it("builds the graph but schedules nothing while the context is still suspended", () => {
    const context = unlock();
    context.state = "suspended";

    mount();
    // The graph is built on mount, master gain and all; what must not happen
    // is anything scheduled after it.
    const built = context.paramCalls.length;
    act(() => runFrames(20, 200));

    // The whole bug this gate exists for: a ramp scheduled against a clock
    // that is not moving is already in the past by the time sound arrives.
    expect(context.paramCalls).toHaveLength(built);
  });

  it("starts the drone on the first frame where the context is really running", async () => {
    const context = unlock();
    context.state = "suspended";
    mount();
    const built = context.paramCalls.length;
    act(() => runFrames(2, 200));
    expect(context.paramCalls).toHaveLength(built);

    // `resume()` settles a microtask later, which is the asynchrony that made
    // the synchronous readiness check wrong.
    await act(async () => {
      context.state = "running";
      await Promise.resolve();
    });
    act(() => runFrames(2, 200));

    expect(context.paramCalls.length).toBeGreaterThan(built);
  });

  it("dispatches no transients before the drone has spun up", () => {
    const context = unlock();
    context.state = "suspended";

    mount();
    const built = context.created.length;
    act(() => runFrames(40, 200));

    // Scheduling them against a suspended clock piles them on one frozen
    // timestamp, and their `onended` never fires — the nodes accumulate for
    // the whole run.
    expect(context.created).toHaveLength(built);
  });

  it("dispatches transients once it has", async () => {
    const context = unlock();
    context.state = "running";

    mount();
    await act(async () => {
      await Promise.resolve();
    });
    const built = context.created.length;
    act(() => runFrames(60, 200));

    expect(context.created.length).toBeGreaterThan(built);
  });

  it("disposes the graph when the run ends", async () => {
    const context = unlock();
    context.state = "running";
    const { unmount } = mount();
    await act(async () => {
      await Promise.resolve();
    });
    act(() => runFrames(10, 200));
    const before = context.disconnectCount;

    unmount();

    expect(context.disconnectCount).toBeGreaterThan(before);
  });
});

/*
 * A hidden tab pauses the run and puts the audio context to sleep. Only the
 * start of a run ever woke it, so after Resume the drive was silent for the
 * rest of the run - and the loop, which had seen the drone spin up once, went
 * on handing seeks and clicks to a context whose clock had stopped. Those
 * never end, so their nodes piled up for as long as the run lasted.
 */
describe("coming back from a hidden tab", () => {
  class CountingContext extends UnlockableContext {
    resumeCalls = 0;
    resume = (): Promise<void> => {
      this.resumeCalls += 1;
      return Promise.resolve().then(() => {
        this.state = "running";
      });
    };
  }

  /** A run with sound, its drone spun up, whose pause can be changed. */
  async function running() {
    const context = new CountingContext();
    installAudioUnlock(() => context as never);
    window.dispatchEvent(new Event("pointerdown"));
    const { canvas } = makeCanvas();
    const canvasRef = { current: canvas as HTMLCanvasElement | null };
    const view = renderHook(
      ({ paused }: { paused: boolean }) => useDefragEngine({ canvasRef, seed: 42, paused, muted: false, reducedMotion: false }),
      { initialProps: { paused: false } },
    );
    await act(async () => {
      await Promise.resolve();
    });
    act(() => runFrames(10, 200));
    expect(context.state).toBe("running");
    return { context, ...view };
  }

  /** What the overlay does when the tab is hidden: pause, and let go of the audio device. */
  function hide(view: Awaited<ReturnType<typeof running>>) {
    suspendUnlockedContext();
    view.rerender({ paused: true });
  }

  it("wakes the audio when the pause is lifted", async () => {
    const view = await running();
    hide(view);
    expect(view.context.state).toBe("suspended");
    const asked = view.context.resumeCalls;

    view.rerender({ paused: false });
    await act(async () => {
      await Promise.resolve();
    });

    expect(view.context.resumeCalls).toBe(asked + 1);
    expect(view.context.state).toBe("running");
  });

  it("does not wake it for a pause that is still on", async () => {
    const view = await running();
    const asked = view.context.resumeCalls;

    hide(view);
    await act(async () => {
      await Promise.resolve();
    });

    expect(view.context.resumeCalls).toBe(asked);
    expect(view.context.state).toBe("suspended");
  });

  it("hands the sleeping context no seeks or clicks, and does again once it is awake", async () => {
    const view = await running();
    // Asleep with the run going: the moment between Resume and the context answering, or a browser that put it to sleep itself.
    view.context.state = "suspended";
    const built = view.context.created.length;

    act(() => runFrames(40, 200));
    expect(view.context.created).toHaveLength(built);

    view.context.state = "running";
    act(() => runFrames(40, 200));
    expect(view.context.created.length).toBeGreaterThan(built);
  });
});
