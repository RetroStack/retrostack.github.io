/** @jest-environment node */
import type { Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import { MAX_SCALE, MIN_SCALE, worldToScreen, type Camera } from "@/tools/schematics/lib/render/core/camera";
import { focusCamera, followCamera, PREVIEW_REST_MS, RedrawScheduler, ViewRequests, wheelZoomFactor, zoomStep, type FrameClock } from "@/tools/schematics/lib/viewer/viewController";

describe("wheelZoomFactor", () => {
  it("zooms in on wheel up and out by the same step on wheel down", () => {
    expect(wheelZoomFactor(-100, 0, false)).toBeCloseTo(Math.exp(0.2), 9);
    expect(wheelZoomFactor(-100, 0, false) * wheelZoomFactor(100, 0, false)).toBeCloseTo(1, 9);
  });

  it("treats a notch in lines (Firefox) like a notch in pixels", () => {
    expect(wheelZoomFactor(3, 1, false)).toBeCloseTo(wheelZoomFactor(100, 0, false), 9);
  });

  it("follows pinch gestures more closely and caps runaway deltas", () => {
    expect(wheelZoomFactor(-10, 0, true)).toBeCloseTo(Math.exp(0.1), 9);
    expect(wheelZoomFactor(-5000, 0, false)).toBe(2);
    expect(wheelZoomFactor(3, 2, false)).toBe(0.5);
  });
});

describe("focusCamera", () => {
  const camera: Camera = { center: [0, 0], scale: 2, flipX: false, width: 800, height: 600 };
  const pin = { minX: 100, minY: 50, maxX: 102.54, maxY: 50.2 };

  it("centres the item and zooms in far enough to read it", () => {
    const focused = focusCamera(camera, pin, 12);
    expect(focused.scale).toBe(12);
    expect(focused.center[0]).toBeCloseTo(101.27, 9);
    expect(focused.center[1]).toBeCloseTo(50.1, 9);
  });

  it("keeps a closer zoom", () => {
    expect(focusCamera({ ...camera, scale: 40 }, pin, 12).scale).toBe(40);
  });

  it("zooms out rather than crop a large item", () => {
    const sheetSymbol = { minX: 0, minY: 0, maxX: 200, maxY: 100 };
    expect(focusCamera({ ...camera, scale: 40 }, sheetSymbol, 12).scale).toBeCloseTo((800 / 200) * 0.8, 9);
  });
});

describe("followCamera", () => {
  const camera: Camera = { center: [0, 0], scale: 5, flipX: false, width: 800, height: 600 };
  const net = { minX: 100, minY: 40, maxX: 300, maxY: 60 };

  it("only centres the followed items when zoom to fit is off", () => {
    expect(followCamera(camera, net, false)).toEqual({ ...camera, center: [200, 50] });
  });

  it("fits them with a margin when zoom to fit is on", () => {
    const followed = followCamera(camera, net, true);
    expect(followed.center).toEqual([200, 50]);
    expect(followed.scale).toBeCloseTo((800 / 200) * 0.7, 9);
  });

  it("stops short of filling the view with one small part", () => {
    expect(followCamera(camera, { minX: 10, minY: 10, maxX: 11, maxY: 11 }, true).scale).toBe(30);
  });
});

describe("ViewRequests", () => {
  const box = (x: number): Bounds => ({ minX: x, minY: 0, maxX: x + 1, maxY: 1 });
  /** A view that records how it was moved. */
  const view = () => {
    const moves: string[] = [];
    const move = (kind: string) => (bounds: Bounds, zoom: boolean) => moves.push(`${kind} ${bounds.minX}${zoom ? " zoomed" : ""}`);
    return { moves, follow: move("follow"), focus: move("focus") };
  };

  it("moves the view once per request, however often the pane sends it again", () => {
    const screen = view();
    const requests = new ViewRequests(screen);
    requests.update({ id: 1, bounds: box(1), zoom: true }, undefined);
    // Sent again with other bounds, as when a layer is switched off: the view stays where the user left it.
    requests.update({ id: 1, bounds: box(2), zoom: true }, undefined);
    requests.update({ id: 2, bounds: box(3), zoom: false }, { id: 5, bounds: box(4), zoom: true });
    requests.update({ id: 2, bounds: box(3), zoom: false }, { id: 5, bounds: box(4), zoom: true });
    requests.update(undefined, { id: 6, bounds: box(5), zoom: false });
    expect(screen.moves).toEqual(["follow 1 zoomed", "follow 3", "focus 4 zoomed", "focus 5"]);
  });

  it("follows a net before focusing the pin that came with it, so the pin ends up in view", () => {
    const screen = view();
    new ViewRequests(screen).update({ id: 1, bounds: box(1), zoom: true }, { id: 1, bounds: box(2), zoom: true });
    expect(screen.moves).toEqual(["follow 1 zoomed", "focus 2 zoomed"]);
  });

  it("applies the same requests to a replacement view, as after React's development remount", () => {
    const follow = { id: 1, bounds: box(1), zoom: true };
    const focus = { id: 1, bounds: box(2), zoom: true };
    const first = view();
    new ViewRequests(first).update(follow, focus);
    const second = view();
    new ViewRequests(second).update(follow, focus);
    expect(second.moves).toEqual(first.moves);
  });
});

describe("zoomStep", () => {
  const camera: Camera = { center: [100, 50], scale: 4, flipX: false, width: 800, height: 600 };

  it("zooms in by 1.5 a click about the view centre, on a mirrored board too", () => {
    for (const flipX of [false, true]) {
      const start = { ...camera, flipX };
      const zoomed = zoomStep(start, 1);
      expect(zoomed.scale).toBe(6);
      expect(zoomed.center).toEqual([100, 50]);
      // A point off centre moves 1.5 times as far from it.
      const [x0, y0] = worldToScreen(start, [110, 60]);
      const [x1, y1] = worldToScreen(zoomed, [110, 60]);
      expect(x1 - 400).toBeCloseTo((x0 - 400) * 1.5, 9);
      expect(y1 - 300).toBeCloseTo((y0 - 300) * 1.5, 9);
    }
  });

  it("zooms out by the same step, so a click out undoes a click in", () => {
    expect(zoomStep(camera, -1).scale).toBeCloseTo(4 / 1.5, 9);
    const back = zoomStep(zoomStep(camera, 1), -1);
    expect(back.scale).toBeCloseTo(4, 9);
    expect(back.center[0]).toBeCloseTo(100, 9);
    expect(back.center[1]).toBeCloseTo(50, 9);
  });

  it("stays put at the zoom limits", () => {
    expect(zoomStep({ ...camera, scale: MAX_SCALE }, 1).scale).toBe(MAX_SCALE);
    expect(zoomStep({ ...camera, scale: MIN_SCALE }, -1).scale).toBe(MIN_SCALE);
  });
});

describe("RedrawScheduler", () => {
  /** A scheduler whose animation frames and timers run only when the test says. */
  function setup() {
    const paints: string[] = [];
    const frames = new Map<number, () => void>();
    const timers = new Map<number, { at: number; run: () => void }>();
    let now = 0;
    let next = 1;
    const clock: FrameClock = {
      requestFrame: (paint) => {
        frames.set(next, paint);
        return next++;
      },
      cancelFrame: (handle) => {
        frames.delete(handle);
      },
      setTimer: (run, ms) => {
        timers.set(next, { at: now + ms, run });
        return next++;
      },
      clearTimer: (handle) => {
        timers.delete(handle);
      },
    };
    const redraw = new RedrawScheduler((sharp) => paints.push(sharp ? "sharp" : "preview"), clock);
    const frame = () => {
      const due = [...frames.values()];
      frames.clear();
      for (const paint of due) paint();
    };
    const wait = (ms: number) => {
      now += ms;
      for (const [handle, timer] of [...timers]) {
        if (timer.at > now) continue;
        timers.delete(handle);
        timer.run();
      }
    };
    return { redraw, paints, frame, wait };
  }

  it("previews while the wheel turns, then paints sharply once, when it has rested 150 ms", () => {
    const { redraw, paints, frame, wait } = setup();
    redraw.preview();
    redraw.preview();
    frame();
    wait(100);
    redraw.preview();
    frame();
    wait(PREVIEW_REST_MS - 1);
    frame();
    expect(paints).toEqual(["preview", "preview"]);
    wait(1);
    frame();
    expect(paints).toEqual(["preview", "preview", "sharp"]);
    wait(1000);
    frame();
    expect(paints).toHaveLength(3);
  });

  it("never drops a sharp paint asked for while a preview waits, and then needs no rest paint", () => {
    const { redraw, paints, frame, wait } = setup();
    redraw.preview();
    redraw.full();
    frame();
    wait(1000);
    frame();
    expect(paints).toEqual(["sharp"]);
  });

  it("paints sharply at once when asked, instead of what waits", () => {
    const { redraw, paints, frame, wait } = setup();
    redraw.preview();
    redraw.now();
    expect(paints).toEqual(["sharp"]);
    frame();
    wait(1000);
    frame();
    expect(paints).toEqual(["sharp"]);
  });

  it("paints nothing once disposed", () => {
    const { redraw, paints, frame, wait } = setup();
    redraw.preview();
    redraw.dispose();
    frame();
    wait(1000);
    redraw.full();
    redraw.preview();
    redraw.now();
    frame();
    expect(paints).toEqual([]);
  });
});
