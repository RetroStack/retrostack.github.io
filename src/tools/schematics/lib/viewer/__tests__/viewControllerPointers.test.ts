/** @jest-environment node */
/**
 * The pointers on a canvas: one clicks or drags, two pinch.
 *
 * The canvas takes touch for itself (`touch-none`), so the browser's own
 * pinch is off, and the controller followed one pointer: two fingers panned,
 * and a phone could zoom with the buttons alone.
 *
 * The controller is the real one, on a stand-in for the canvas; the renderer
 * is a recorder, from which the camera of each picture is read.
 */
import { screenToWorld, worldToScreen, type Camera } from "@/tools/schematics/lib/render/core/camera";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { pinchCamera, ViewController, type Scene } from "@/tools/schematics/lib/viewer/viewController";

const mockRenderer = { resize: jest.fn(), render: jest.fn(), release: jest.fn(), hold: jest.fn(), preview: jest.fn(), dispose: jest.fn() };
jest.mock("@/tools/schematics/lib/render/core/canvasRenderer", () => ({ CanvasRenderer: jest.fn().mockImplementation(() => mockRenderer) }));

/** What a canvas is to the controller: a size, a place on screen, and where events land. */
class FakeCanvas extends EventTarget {
  clientWidth = 800;
  clientHeight = 600;
  captured: number[] = [];
  setPointerCapture(id: number) {
    this.captured.push(id);
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight };
  }
}

let frames: (() => void)[] = [];
/** Runs the pictures that wait for a frame. */
function paint() {
  const waiting = frames;
  frames = [];
  for (const frame of waiting) frame();
}

/** What the controller asked to be told of: the element, and what it does when that changes size. */
let watched: { target: unknown; changed: () => void } | null = null;

beforeAll(() => {
  Object.assign(globalThis, {
    window: { devicePixelRatio: 1, setTimeout: () => 0, clearTimeout: () => undefined },
    // Node has no ResizeObserver. This one keeps what it was given, so a test can change the canvas's size.
    ResizeObserver: class {
      constructor(private readonly changed: () => void) {}
      observe(target: unknown) {
        watched = { target, changed: this.changed };
      }
      disconnect() {}
    },
    matchMedia: () => ({ addEventListener: () => undefined, removeEventListener: () => undefined }),
    requestAnimationFrame: (frame: () => void) => frames.push(frame),
    cancelAnimationFrame: () => undefined,
  });
});

beforeEach(() => {
  frames = [];
  // The recorders' calls; the controller also hangs a callback of its own on the renderer.
  jest.clearAllMocks();
});

const SCENE = {
  key: "sheet",
  list: {},
  policy: { background: "#000" },
  hits: { pick: () => ({ data: "U1" }) },
  fit: { minX: 0, minY: 0, maxX: 400, maxY: 300 },
} as unknown as Scene<string>;

function mount() {
  const canvas = new FakeCanvas();
  const controller = new ViewController<string>(canvas as unknown as HTMLCanvasElement);
  const picks: [string | undefined, string][] = [];
  const hovers: (string | undefined)[] = [];
  controller.setEvents({ onPick: (hit, mode) => picks.push([hit, mode]), onHover: (hit) => hovers.push(hit) });
  controller.setScene(SCENE);
  paint();
  /** The camera of the last picture, sharp or previewed. */
  const camera = (): Camera => {
    paint();
    const sharp = mockRenderer.render.mock.invocationCallOrder.at(-1) ?? 0;
    const previewed = mockRenderer.preview.mock.invocationCallOrder.at(-1) ?? 0;
    return previewed > sharp ? mockRenderer.preview.mock.calls.at(-1)![0] : mockRenderer.render.mock.calls.at(-1)![1];
  };
  const send = (type: string, pointerId: number, [clientX, clientY]: Vec2, more: Record<string, unknown> = {}) =>
    canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId, button: 0, clientX, clientY, ctrlKey: false, metaKey: false, shiftKey: false, ...more }));
  return { controller, canvas, camera, send, picks, hovers };
}

describe("one pointer", () => {
  it("picks what is under a press that does not move", () => {
    const { send, picks } = mount();

    send("pointerdown", 1, [200, 150]);
    send("pointerup", 1, [201, 150]);

    expect(picks).toEqual([["U1", "replace"]]);
  });

  it("pans by a drag, and picks nothing when it ends", () => {
    const { send, picks, camera } = mount();
    const before = camera();
    const under = screenToWorld(before, [200, 150]);

    send("pointerdown", 1, [200, 150]);
    send("pointermove", 1, [260, 190]);
    send("pointerup", 1, [260, 190]);

    const after = camera();
    expect(after.scale).toBe(before.scale);
    expect(worldToScreen(after, under)).toEqual([expect.closeTo(260, 6), expect.closeTo(190, 6)]);
    expect(picks).toEqual([]);
  });
});

describe("two pointers", () => {
  it("zoom by spreading, about the point between them, and pick nothing when they lift", () => {
    const { send, picks, hovers, camera, canvas } = mount();
    const before = camera();
    // Fingers at (300,300) and (500,300): the point between them is (400,300).
    const between = screenToWorld(before, [400, 300]);

    send("pointerdown", 1, [300, 300], { pointerType: "touch" });
    send("pointerdown", 2, [500, 300], { pointerType: "touch" });
    send("pointermove", 1, [200, 300], { pointerType: "touch" });
    send("pointermove", 2, [600, 300], { pointerType: "touch" });

    const after = camera();
    // Twice as far apart: twice the scale, and what was between them still is.
    expect(after.scale).toBeCloseTo(before.scale * 2, 9);
    expect(worldToScreen(after, between)).toEqual([expect.closeTo(400, 6), expect.closeTo(300, 6)]);
    expect(canvas.captured).toEqual([1, 2]);

    send("pointerup", 1, [200, 300], { pointerType: "touch" });
    send("pointerup", 2, [600, 300], { pointerType: "touch" });
    expect(picks).toEqual([]);
    // A pinch is no hover either: what was under a finger is not named while they move.
    expect(hovers.filter((hit) => hit !== undefined)).toEqual([]);
  });

  it("zoom out by closing, and pan when they move together", () => {
    const { send, camera } = mount();
    const before = camera();
    const between = screenToWorld(before, [400, 300]);

    send("pointerdown", 1, [200, 300]);
    send("pointerdown", 2, [600, 300]);
    send("pointermove", 1, [300, 300]);
    send("pointermove", 2, [500, 300]);
    const closed = camera();
    expect(closed.scale).toBeCloseTo(before.scale / 2, 9);

    // Both move 40 right and 30 down: the same span, so the same scale, and the picture follows them.
    send("pointermove", 1, [340, 330]);
    send("pointermove", 2, [540, 330]);
    const moved = camera();
    expect(moved.scale).toBeCloseTo(closed.scale, 9);
    expect(worldToScreen(moved, between)).toEqual([expect.closeTo(440, 6), expect.closeTo(330, 6)]);
  });

  it("leave the one that stays down panning from where it is, with no jump and no pick", () => {
    const { send, picks, camera } = mount();

    send("pointerdown", 1, [300, 300]);
    send("pointerdown", 2, [500, 300]);
    send("pointermove", 2, [600, 300]);
    send("pointerup", 1, [300, 300]);
    const lifted = camera();
    const under = screenToWorld(lifted, [600, 300]);

    send("pointermove", 2, [620, 310]);
    const after = camera();
    expect(after.scale).toBeCloseTo(lifted.scale, 9);
    expect(worldToScreen(after, under)).toEqual([expect.closeTo(620, 6), expect.closeTo(310, 6)]);

    send("pointerup", 2, [620, 310]);
    expect(picks).toEqual([]);
  });

  it("are forgotten when one is cancelled, so the next press is a click again", () => {
    const { send, picks } = mount();

    send("pointerdown", 1, [300, 300]);
    send("pointerdown", 2, [500, 300]);
    send("pointercancel", 1, [300, 300]);
    send("pointercancel", 2, [500, 300]);
    expect(picks).toEqual([]);

    send("pointerdown", 3, [200, 150]);
    send("pointerup", 3, [200, 150]);
    expect(picks).toEqual([["U1", "replace"]]);
  });
});

describe("a canvas that changes size", () => {
  it("is drawn again at once at its new size, with the camera as wide as the canvas now is", () => {
    const { canvas, camera } = mount();
    expect(watched?.target).toBe(canvas);
    mockRenderer.resize.mockClear();
    mockRenderer.render.mockClear();

    canvas.clientWidth = 400;
    canvas.clientHeight = 300;
    watched!.changed();

    expect(mockRenderer.resize).toHaveBeenCalledWith(400, 300, 1);
    // Resizing clears a canvas: the picture is painted then, not on the next frame.
    expect(mockRenderer.render).toHaveBeenCalledTimes(1);
    expect(camera()).toMatchObject({ width: 400, height: 300 });
  });
});

describe("pinchCamera", () => {
  const camera: Camera = { center: [100, 50], scale: 4, flipX: false, width: 800, height: 600 };

  it("scales by how far the two points spread, and keeps what was between them between them", () => {
    for (const flipX of [false, true]) {
      const start = { ...camera, flipX };
      const between = screenToWorld(start, [400, 300]);
      const pinched = pinchCamera(start, [[300, 300], [500, 300]], [[250, 260], [550, 260]]);

      expect(pinched.scale).toBeCloseTo(6, 9);
      expect(worldToScreen(pinched, between)).toEqual([expect.closeTo(400, 6), expect.closeTo(260, 6)]);
    }
  });

  it("only pans for two points on one spot, which have no distance to compare", () => {
    const pinched = pinchCamera(camera, [[400, 300], [400, 300]], [[410, 300], [430, 300]]);

    expect(pinched.scale).toBe(4);
  });
});

/*
 * The view from the keyboard. Home fitted it and nothing else moved it: a
 * drag and the wheel were the only ways to pan and to zoom.
 */
describe("the keys", () => {
  const press = (canvas: FakeCanvas, key: string, more: Record<string, unknown> = {}) => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key, ctrlKey: false, metaKey: false, altKey: false, ...more });
    canvas.dispatchEvent(event);
    return event;
  };

  it("pan with the arrows, a tenth of the view at a press: the picture moves with the arrow's name", () => {
    const { canvas, camera } = mount();
    const before = camera();
    const middle = screenToWorld(before, [before.width / 2, before.height / 2]);

    // Right shows what is to the right: the point in the middle goes left.
    const right = press(canvas as unknown as FakeCanvas, "ArrowRight");
    let after = camera();
    expect(after.scale).toBe(before.scale);
    expect(worldToScreen(after, middle)).toEqual([expect.closeTo(before.width / 2 - before.width / 10, 6), expect.closeTo(before.height / 2, 6)]);
    expect(right.defaultPrevented).toBe(true);

    press(canvas as unknown as FakeCanvas, "ArrowLeft");
    press(canvas as unknown as FakeCanvas, "ArrowDown");
    after = camera();
    expect(worldToScreen(after, middle)).toEqual([expect.closeTo(before.width / 2, 6), expect.closeTo(before.height / 2 - before.height / 10, 6)]);

    press(canvas as unknown as FakeCanvas, "ArrowUp");
    expect(worldToScreen(camera(), middle)).toEqual([expect.closeTo(before.width / 2, 6), expect.closeTo(before.height / 2, 6)]);
  });

  it("zoom in with + or = and out with -, about the middle, a button's step at a press", () => {
    const { canvas, camera, controller } = mount();
    const before = camera();
    const middle = screenToWorld(before, [before.width / 2, before.height / 2]);

    press(canvas as unknown as FakeCanvas, "+");
    const zoomedIn = camera();
    expect(zoomedIn.scale).toBeGreaterThan(before.scale);
    expect(worldToScreen(zoomedIn, middle)).toEqual([expect.closeTo(before.width / 2, 6), expect.closeTo(before.height / 2, 6)]);

    // As the Zoom In button's step.
    press(canvas as unknown as FakeCanvas, "-");
    expect(camera().scale).toBeCloseTo(before.scale, 9);
    controller.zoom(1);
    const byButton = camera().scale;
    press(canvas as unknown as FakeCanvas, "-");
    press(canvas as unknown as FakeCanvas, "=");
    expect(camera().scale).toBeCloseTo(byButton, 9);
  });

  it("leave the browser its own chords: Ctrl and Cmd with + and -, and Alt with an arrow", () => {
    const { canvas, camera } = mount();
    const before = camera();

    const zoomPage = press(canvas as unknown as FakeCanvas, "+", { ctrlKey: true });
    const back = press(canvas as unknown as FakeCanvas, "ArrowLeft", { altKey: true });
    const macZoom = press(canvas as unknown as FakeCanvas, "-", { metaKey: true });

    expect(camera()).toEqual(before);
    expect([zoomPage, back, macZoom].map((event) => event.defaultPrevented)).toEqual([false, false, false]);
  });
});
