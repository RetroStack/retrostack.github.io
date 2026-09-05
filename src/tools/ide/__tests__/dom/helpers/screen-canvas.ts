/**
 * A 2D context for the emulator's screens.
 *
 * jsdom has no canvas, and the three character-cell screens (TRS-80, Apple-1)
 * and the C64 draw through `createImageData` / `putImageData` / `fillRect`.
 * The repo's shared fake in `@/core/lib/__tests__/canvasFake` records the
 * vector calls but has no ImageData at all, which is precisely what these
 * screens write their pixels into — so this is a separate, smaller fake rather
 * than an extension of that one.
 *
 * What it keeps is the last frame handed to `putImageData`, which is the whole
 * point: a screen test can then read the pixels back and assert that a known
 * display buffer produced lit pixels in the right cells.
 */

export interface ScreenCanvas {
  /** The last frame the component pushed to the canvas, if any. */
  frame: ImageData | null;
  /** Every `fillRect`, in order, with the colour in force at the time. */
  fills: { x: number; y: number; w: number; h: number; fillStyle: string }[];
  readonly width: number;
  readonly height: number;
}

const recorded: ScreenCanvas[] = [];
let original: PropertyDescriptor | undefined;

/**
 * Minimal stand-in for the browser's ImageData.
 *
 * Not declared `implements ImageData`: the lib type parameterises `data` by the
 * buffer kind, and a plain `Uint8ClampedArray` does not satisfy it. The cast at
 * the two construction sites is the whole of the difference.
 */
class FakeImageData {
  readonly colorSpace = "srgb" as const;
  readonly data: Uint8ClampedArray;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
  }
}

const imageData = (width: number, height: number) =>
  new FakeImageData(width, height) as unknown as ImageData;

/**
 * Give jsdom's canvases a 2D context. Safe to call twice; each canvas gets one
 * context and one recording, and `screens()` returns them in creation order.
 */
export function installScreenCanvas(): void {
  if (original) return;
  original = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext");

  const contexts = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();

  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    writable: true,
    value(this: HTMLCanvasElement, kind: string) {
      if (kind !== "2d") return null;
      const existing = contexts.get(this);
      if (existing) return existing;

      // The recording's width/height read through the element, so it has to be
      // captured before the object literal shadows `this`.
      const { width: readWidth, height: readHeight } = {
        width: () => this.width,
        height: () => this.height,
      };

      const record: ScreenCanvas = {
        frame: null,
        fills: [],
        get width() {
          return readWidth();
        },
        get height() {
          return readHeight();
        },
      };
      recorded.push(record);

      const context = {
        fillStyle: "#000000",
        strokeStyle: "#000000",
        lineWidth: 1,
        font: "10px sans-serif",
        textAlign: "start",
        imageSmoothingEnabled: true,
        globalAlpha: 1,
        createImageData: (width: number, height: number) => imageData(width, height),
        putImageData: (frame: ImageData) => {
          record.frame = frame;
        },
        getImageData: (x: number, y: number, width: number, height: number) => imageData(width, height),
        fillRect(this: { fillStyle: string }, x: number, y: number, w: number, h: number) {
          record.fills.push({ x, y, w, h, fillStyle: this.fillStyle });
        },
        clearRect: () => {},
        strokeRect: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        arc: () => {},
        rect: () => {},
        stroke: () => {},
        fill: () => {},
        save: () => {},
        restore: () => {},
        scale: () => {},
        translate: () => {},
        setTransform: () => {},
        setLineDash: () => {},
        fillText: () => {},
        strokeText: () => {},
        measureText: () => ({ width: 0 }),
        drawImage: () => {},
      } as unknown as CanvasRenderingContext2D;

      contexts.set(this, context);
      return context;
    },
  });
}

/** Put jsdom's own `getContext` back and forget every recording. */
export function uninstallScreenCanvas(): void {
  if (!original) return;
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", original);
  original = undefined;
  recorded.length = 0;
}

/** Every canvas that has taken a 2D context, in creation order. */
export function screens(): ScreenCanvas[] {
  return recorded;
}

/** The most recent one, which for a single-screen render is the only one. */
export function lastScreen(): ScreenCanvas {
  const screen = recorded[recorded.length - 1];
  if (!screen) throw new Error("No canvas took a 2D context — did the display render?");
  return screen;
}

/** How many pixels in `frame` are not opaque black. */
export function litPixels(frame: ImageData | null): number {
  if (!frame) return 0;
  let lit = 0;
  for (let i = 0; i < frame.data.length; i += 4) {
    if (frame.data[i] || frame.data[i + 1] || frame.data[i + 2]) lit += 1;
  }
  return lit;
}

/** The RGB of one pixel, which is how a phosphor colour is asserted. */
export function pixelAt(frame: ImageData, x: number, y: number): [number, number, number] {
  const offset = (y * frame.width + x) * 4;
  return [frame.data[offset], frame.data[offset + 1], frame.data[offset + 2]];
}
