import type { Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { fitBounds, panBy, screenToWorld, zoomAt, type Camera } from "@/tools/schematics/lib/render/core/camera";
import { CanvasRenderer, type Overlay } from "@/tools/schematics/lib/render/core/canvasRenderer";
import type { DisplayList } from "@/tools/schematics/lib/render/core/displayList";
import type { RenderPolicy } from "@/tools/schematics/lib/render/core/frame";
import { hitTolerance, type HitIndex } from "@/tools/schematics/lib/render/core/hitIndex";
import type { PickMode } from "@/tools/schematics/lib/viewer/selection";

/** One picture a canvas shows, and what can be picked in it. */
export interface Scene<T> {
  /** Identifies what is shown: a new key fits the view, the same key keeps the camera. */
  key: string;
  list: DisplayList;
  policy: RenderPolicy;
  hits: HitIndex<T>;
  /** Smallest pick distance in millimetres, whatever the zoom. */
  hitFloor?: number;
  /** Items that can be picked; all when absent. */
  pickable?: (data: T) => boolean;
  /** What Home and the first view show. */
  fit: Bounds;
  /** Mirror the view horizontally, as for the back of a board. */
  flipX?: boolean;
}

export interface ViewEvents<T> {
  /** A click that was not a drag; `hit` is undefined on empty space. Shift adds, Ctrl or Cmd toggles. */
  onPick?(hit: T | undefined, mode: PickMode): void;
  /** A double click. */
  onActivate?(hit: T | undefined): void;
  /** The pointer moved over `hit` at `point` (CSS pixels in the canvas); undefined when over nothing, dragging or gone. */
  onHover?(hit: T | undefined, point: Vec2): void;
  onEscape?(): void;
}

/** Pointer travel, in CSS pixels, before a press becomes a drag. */
const DRAG_THRESHOLD_PX = 3;
/** Zoom, in CSS pixels per millimetre, at which a located pin or pad is readable. */
const READABLE_SCALE = 12;
/** Zoom to fit never goes closer than this, so a small part keeps its surroundings. */
const FOLLOW_MAX_SCALE = 30;
/** Zoom factor of one zoom button click; KiCad's zoom presets lie about this far apart. */
export const ZOOM_STEP = 1.5;

/**
 * Zoom factor for one wheel event. Wheel up zooms in; a mouse notch (100 px, or 3 lines)
 * zooms by about 1.2, and trackpad pinches (sent with ctrlKey) follow the fingers.
 */
export function wheelZoomFactor(deltaY: number, deltaMode: number, ctrlKey: boolean): number {
  const pixels = deltaMode === 1 ? (deltaY * 100) / 3 : deltaMode === 2 ? deltaY * 800 : deltaY;
  return Math.min(2, Math.max(0.5, Math.exp(-pixels * (ctrlKey ? 0.01 : 0.002))));
}

/** How much of the view an arrow key pans by. */
const PAN_STEP = 0.1;
/** The arrows, as [right, down]. A drag and the wheel were the only ways to move the view. */
const PAN_KEYS: Record<string, readonly [number, number] | undefined> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
/** The zoom keys, as button clicks. "=" is "+" without Shift. */
const ZOOM_KEYS: Record<string, number | undefined> = { "+": 1, "=": 1, "-": -1 };

/** Zooms `steps` button clicks in (out when negative), keeping the view centre in place. */
export function zoomStep(camera: Camera, steps: number): Camera {
  return zoomAt(camera, [camera.width / 2, camera.height / 2], ZOOM_STEP ** steps);
}

/** Centres `bounds`, zoomed in to at least `minScale` unless that would crop them. */
export function focusCamera(camera: Camera, bounds: Bounds, minScale: number): Camera {
  const fitted = fitBounds(camera, bounds, 0.1);
  const scale = camera.width > 0 && camera.height > 0 ? Math.min(Math.max(camera.scale, minScale), fitted.scale) : camera.scale;
  return { ...fitted, scale };
}

/**
 * Brings a selection into view as KiCad cross-probes: centred on it, and with `zoom`
 * fitted to it (up to a limit for small items).
 */
export function followCamera(camera: Camera, bounds: Bounds, zoom: boolean): Camera {
  if (!zoom || camera.width === 0 || camera.height === 0) return { ...camera, center: [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2] };
  const fitted = fitBounds(camera, bounds, 0.15);
  return { ...fitted, scale: Math.min(fitted.scale, FOLLOW_MAX_SCALE) };
}

/** Something for a view to bring into view, zoomed when `zoom` is set; a new id moves the view again. */
export interface ViewRequest {
  id: number;
  bounds: Bounds;
  zoom: boolean;
}

/**
 * Applies a pane's follow and focus requests to one view, each id once however often the pane
 * recomputes them. It is made with each controller: React's development double mount replaces
 * the first controller, and the second must still get the first move.
 */
export class ViewRequests {
  private followed = 0;
  private focused = 0;

  constructor(private readonly view: Pick<ViewController<unknown>, "follow" | "focus">) {}

  /** Follows first, so a pin located along with its net's pick ends up in view. */
  update(follow: ViewRequest | undefined, focus: ViewRequest | undefined): void {
    if (follow && follow.id !== this.followed) {
      this.followed = follow.id;
      this.view.follow(follow.bounds, follow.zoom);
    }
    if (focus && focus.id !== this.focused) {
      this.focused = focus.id;
      this.view.focus(focus.bounds, focus.zoom);
    }
  }
}

/**
 * Two fingers on the view: the picture scales by how far they spread, and moves with the
 * point between them, so that what was between the fingers stays between them.
 */
export function pinchCamera(camera: Camera, from: readonly [Vec2, Vec2], to: readonly [Vec2, Vec2]): Camera {
  const between = ([a, b]: readonly [Vec2, Vec2]): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const apart = ([a, b]: readonly [Vec2, Vec2]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [before, after] = [between(from), between(to)];
  const moved = panBy(camera, after[0] - before[0], after[1] - before[1]);
  // Two points on one spot have no distance to compare.
  return apart(from) > 0 ? zoomAt(moved, after, apart(to) / apart(from)) : moved;
}

/** How long the wheel must rest before a zoom preview is repainted sharply. */
export const PREVIEW_REST_MS = 150;

/** Animation frames and timers, injectable for tests. */
export interface FrameClock {
  requestFrame(paint: () => void): number;
  cancelFrame(handle: number): void;
  setTimer(run: () => void, ms: number): number;
  clearTimer(handle: number): void;
}

const BROWSER_CLOCK: FrameClock = {
  requestFrame: (paint) => requestAnimationFrame(paint),
  cancelFrame: (handle) => cancelAnimationFrame(handle),
  setTimer: (run, ms) => window.setTimeout(run, ms),
  clearTimer: (handle) => window.clearTimeout(handle),
};

/**
 * Paces a view's repaints, at most one per animation frame: sharp, unless only the wheel
 * zoomed since; then a quick preview, and a sharp repaint once the wheel has rested.
 */
export class RedrawScheduler {
  private frame = 0;
  private sharp = false;
  private rest = 0;
  private disposed = false;

  constructor(
    private readonly paint: (sharp: boolean) => void,
    private readonly clock: FrameClock = BROWSER_CLOCK,
  ) {}

  /** A sharp repaint on the next frame, which also stands in for a pending preview. */
  full(): void {
    this.sharp = true;
    this.schedule();
  }

  /** A preview on the next frame, and a sharp repaint once no preview was asked for `PREVIEW_REST_MS`. */
  preview(): void {
    if (this.disposed) return;
    this.clock.clearTimer(this.rest);
    this.rest = this.clock.setTimer(() => {
      this.rest = 0;
      this.full();
    }, PREVIEW_REST_MS);
    this.schedule();
  }

  /** A sharp repaint right away, instead of whatever is pending. */
  now(): void {
    if (this.disposed) return;
    this.clock.cancelFrame(this.frame);
    this.frame = 0;
    this.paintFrame(true);
  }

  dispose(): void {
    this.disposed = true;
    this.clock.cancelFrame(this.frame);
    this.clock.clearTimer(this.rest);
  }

  private schedule(): void {
    if (this.frame || this.disposed) return;
    this.frame = this.clock.requestFrame(() => {
      this.frame = 0;
      this.paintFrame(this.sharp);
    });
  }

  private paintFrame(sharp: boolean): void {
    this.sharp = false;
    if (sharp) {
      this.clock.clearTimer(this.rest);
      this.rest = 0;
    }
    this.paint(sharp);
  }
}

/**
 * Drives one canvas: sizes it to its element and the device pixel ratio, zooms at the
 * cursor (and about the centre for the zoom buttons), pans on drag, zooms and pans under
 * two fingers, picks on click, fits on Home or the fit button, and repaints at most once
 * per animation frame. While the wheel turns or two fingers move it shows the last
 * picture moved and scaled, and repaints once they rest.
 */
export class ViewController<T> {
  private camera: Camera = { center: [0, 0], scale: 1, flipX: false, width: 0, height: 0 };
  private readonly renderer: CanvasRenderer;
  private scene: Scene<T> | undefined;
  private highlight: ReadonlySet<number> = new Set();
  private overlays: readonly Overlay[] = [];
  private events: ViewEvents<T> = {};
  /** Keep fitting the scene, through pane resizes, until the user zooms or pans. */
  private autoFit = false;
  private pendingMove: (() => void) | undefined;
  private dpr = 1;
  private readonly redraw = new RedrawScheduler((sharp) => (sharp ? this.draw() : this.drawPreview()));
  /** The camera and pixel ratio of the last full picture, and whether the renderer holds a copy of it. */
  private drawn: { camera: Camera; dpr: number } | undefined;
  private held = false;
  private drag: { pointer: number; button: number; x: number; y: number; moved: boolean } | undefined;
  /** Where each pointer that is down is, in client pixels, in the order they came down: one drags, the first two pinch. */
  private readonly pointers = new Map<number, Vec2>();
  private readonly cleanups: (() => void)[] = [];
  private stopDprWatch = () => {};

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new CanvasRenderer(canvas);
    // A picture is decoded after the sheet is first painted: paint again with it.
    this.renderer.onImage = () => this.requestDraw();
    const observer = new ResizeObserver(() => this.resize());
    observer.observe(canvas);
    this.cleanups.push(() => observer.disconnect());
    this.listen("wheel", (event) => this.onWheel(event), { passive: false });
    this.listen("pointerdown", (event) => this.onPointerDown(event));
    this.listen("pointermove", (event) => this.onPointerMove(event));
    this.listen("pointerup", (event) => this.onPointerUp(event));
    this.listen("pointercancel", (event) => this.onPointerUp(event));
    this.listen("dblclick", (event) => this.events.onActivate?.(this.hitAt(event)));
    this.listen("pointerleave", () => this.events.onHover?.(undefined, [0, 0]));
    // Ctrl+click opens the context menu on macOS; here it toggles the selection.
    this.listen("contextmenu", (event) => event.preventDefault());
    this.listen("keydown", (event) => this.onKeyDown(event));
    this.watchDpr();
    this.resize();
  }

  setScene(scene: Scene<T>): void {
    if (scene.key !== this.scene?.key) this.autoFit = true;
    // Flipping mirrors the view about its centre and keeps the zoom.
    this.camera = { ...this.camera, flipX: scene.flipX ?? false };
    this.scene = scene;
    this.requestDraw();
  }

  /** Nets drawn highlighted; everything else is drawn as the scene's policy dims it. */
  setHighlight(highlight: ReadonlySet<number>): void {
    this.highlight = highlight;
    this.requestDraw();
  }

  /** Boxes drawn above the scene, such as selected parts. */
  setOverlays(overlays: readonly Overlay[]): void {
    this.overlays = overlays;
    this.requestDraw();
  }

  setEvents(events: ViewEvents<T>): void {
    this.events = events;
  }

  /** Brings `bounds` into view: centred, and with `zoom` readable (see `focusCamera`). */
  focus(bounds: Bounds, zoom: boolean): void {
    this.move((camera) => (zoom ? focusCamera(camera, bounds, READABLE_SCALE) : followCamera(camera, bounds, false)));
  }

  /** Follows a selection made in the other view (see `followCamera`). */
  follow(bounds: Bounds, zoom: boolean): void {
    this.move((camera) => followCamera(camera, bounds, zoom));
  }

  /** Zooms in `steps` button clicks (out when negative) about the view centre. */
  zoom(steps: number): void {
    this.events.onHover?.(undefined, [0, 0]);
    this.move((camera) => zoomStep(camera, steps));
  }

  /** KiCad's Zoom to Fit: the whole scene, kept fitted through resizes until the next zoom or pan. */
  fit(): void {
    this.pendingMove = undefined;
    this.autoFit = true;
    this.events.onHover?.(undefined, [0, 0]);
    this.requestDraw();
  }

  /** Moves the camera now, or once the canvas has a size. */
  private move(to: (camera: Camera) => Camera): void {
    if (this.camera.width === 0 || this.camera.height === 0) {
      this.pendingMove = () => this.move(to);
      return;
    }
    this.settleFit();
    this.camera = to(this.camera);
    this.requestDraw();
  }

  /** Applies a pending fit now, so a move starts from what is on screen, and ends fitting. */
  private settleFit(): void {
    if (this.autoFit && this.scene && this.camera.width > 0 && this.camera.height > 0) this.camera = fitBounds(this.camera, this.scene.fit);
    this.autoFit = false;
  }

  dispose(): void {
    this.redraw.dispose();
    this.stopDprWatch();
    for (const cleanup of this.cleanups) cleanup();
    this.renderer.dispose();
  }

  private listen<K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions): void {
    this.canvas.addEventListener(type, handler, options);
    this.cleanups.push(() => this.canvas.removeEventListener(type, handler, options));
  }

  /** ResizeObserver misses zoom and moves between screens, so watch the pixel ratio itself. */
  private watchDpr(): void {
    const query = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    const onChange = () => {
      this.resize();
      this.watchDpr();
    };
    query.addEventListener("change", onChange, { once: true });
    this.stopDprWatch = () => query.removeEventListener("change", onChange);
  }

  private resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    this.camera = { ...this.camera, width: this.canvas.clientWidth, height: this.canvas.clientHeight };
    this.renderer.resize(this.camera.width, this.camera.height, this.dpr);
    const pending = this.pendingMove;
    this.pendingMove = undefined;
    pending?.();
    // Resizing clears the canvas; paint now rather than show a blank frame.
    this.redraw.now();
  }

  private requestDraw(): void {
    this.redraw.full();
  }

  private draw(): void {
    const { scene } = this;
    if (!scene || this.camera.width === 0 || this.camera.height === 0) return;
    if (this.autoFit) this.camera = fitBounds(this.camera, scene.fit);
    this.renderer.render(scene.list, this.camera, scene.policy, this.highlight, this.overlays);
    this.drawn = { camera: this.camera, dpr: this.dpr };
    this.renderer.release();
    this.held = false;
  }

  /** The last full picture moved and scaled to the camera; a full picture when that can't match. */
  private drawPreview(): void {
    const { scene, drawn, camera } = this;
    if (camera.width === 0 || camera.height === 0) return;
    if (!scene || !drawn || drawn.dpr !== this.dpr || drawn.camera.flipX !== camera.flipX || drawn.camera.width !== camera.width || drawn.camera.height !== camera.height) return this.draw();
    // Until the next full picture, the canvas still shows the last one.
    if (!this.held) this.renderer.hold(drawn.camera);
    this.held = true;
    this.renderer.preview(camera, scene.policy.background);
  }

  private onWheel(event: WheelEvent): void {
    event.preventDefault();
    const factor = wheelZoomFactor(event.deltaY, event.deltaMode, event.ctrlKey);
    if (factor === 1) return;
    // A fit asked for but not yet drawn is where the zoom starts.
    this.settleFit();
    this.events.onHover?.(undefined, [0, 0]);
    const rect = this.canvas.getBoundingClientRect();
    this.camera = zoomAt(this.camera, [event.clientX - rect.left, event.clientY - rect.top], factor);
    this.redraw.preview();
  }

  private onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 && event.button !== 1) return;
    // The middle button would start the browser's autoscroll.
    if (event.button === 1) event.preventDefault();
    this.canvas.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (this.pointers.size > 1) {
      // A second finger makes it a pinch. Whatever the first was doing ends in no pick.
      if (this.drag) this.drag.moved = true;
      // A fit asked for but not yet drawn is where the pinch starts.
      this.settleFit();
      this.events.onHover?.(undefined, [0, 0]);
      return;
    }
    this.drag = { pointer: event.pointerId, button: event.button, x: event.clientX, y: event.clientY, moved: false };
  }

  /** One of two fingers moved: the picture follows both. */
  private pinch(event: PointerEvent): void {
    const [first, second] = [...this.pointers.keys()] as [number, number];
    const rect = this.canvas.getBoundingClientRect();
    const fingers = (): [Vec2, Vec2] => {
      const [a, b] = [this.pointers.get(first)!, this.pointers.get(second)!];
      return [
        [a[0] - rect.left, a[1] - rect.top],
        [b[0] - rect.left, b[1] - rect.top],
      ];
    };
    const from = fingers();
    this.pointers.set(event.pointerId, [event.clientX, event.clientY]);
    // A third finger is only kept track of.
    if (event.pointerId !== first && event.pointerId !== second) return;
    this.camera = pinchCamera(this.camera, from, fingers());
    this.redraw.preview();
  }

  private onPointerMove(event: PointerEvent): void {
    if (this.pointers.size > 1 && this.pointers.has(event.pointerId)) return this.pinch(event);
    if (this.pointers.has(event.pointerId)) this.pointers.set(event.pointerId, [event.clientX, event.clientY]);
    const { drag } = this;
    if (drag?.pointer !== event.pointerId) {
      const rect = this.canvas.getBoundingClientRect();
      this.events.onHover?.(this.hitAt(event), [event.clientX - rect.left, event.clientY - rect.top]);
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    if (!drag.moved) this.events.onHover?.(undefined, [0, 0]);
    drag.moved = true;
    this.autoFit = false;
    drag.x = event.clientX;
    drag.y = event.clientY;
    this.camera = panBy(this.camera, dx, dy);
    this.requestDraw();
  }

  private onPointerUp(event: PointerEvent): void {
    const pinching = this.pointers.size > 1;
    this.pointers.delete(event.pointerId);
    if (pinching) {
      // A pinch ends in no pick. The one finger left down goes on panning from where it is.
      const [last] = this.pointers.size === 1 ? [...this.pointers] : [];
      this.drag = last ? { pointer: last[0], button: 0, x: last[1][0], y: last[1][1], moved: true } : undefined;
      return;
    }
    const { drag } = this;
    if (drag?.pointer !== event.pointerId) return;
    this.drag = undefined;
    if (event.type === "pointerup" && drag.button === 0 && !drag.moved) {
      this.events.onPick?.(this.hitAt(event), event.ctrlKey || event.metaKey ? "toggle" : event.shiftKey ? "add" : "replace");
    }
  }

  private hitAt(event: MouseEvent): T | undefined {
    const { scene } = this;
    if (!scene) return undefined;
    const rect = this.canvas.getBoundingClientRect();
    const world = screenToWorld(this.camera, [event.clientX - rect.left, event.clientY - rect.top]);
    return scene.hits.pick(world, hitTolerance(this.camera.scale, scene.hitFloor), scene.pickable)?.data;
  }

  private onKeyDown(event: KeyboardEvent): void {
    // Home is KiCad's Zoom to Fit.
    if (event.key === "Home") {
      event.preventDefault();
      this.fit();
    } else if (event.key === "Escape") {
      this.events.onEscape?.();
    } else if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      // The browser keeps its own chords: Ctrl and Cmd with + and - zoom the page, Alt with an arrow goes back.
      const pan = PAN_KEYS[event.key];
      const zoom = ZOOM_KEYS[event.key];
      if (pan) {
        event.preventDefault();
        this.pan(pan[0], pan[1]);
      } else if (zoom) {
        event.preventDefault();
        this.zoom(zoom);
      }
    }
  }

  /**
   * Pans by a share of the view: an arrow key's step. The arrow names what
   * comes into view, so the picture moves the other way.
   */
  private pan(right: number, down: number): void {
    this.events.onHover?.(undefined, [0, 0]);
    this.move((camera) => panBy(camera, -right * camera.width * PAN_STEP, -down * camera.height * PAN_STEP));
  }
}
