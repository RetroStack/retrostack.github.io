/**
 * A recording 2D canvas for jsdom.
 *
 * jsdom implements no 2D context at all unless the optional native `canvas`
 * package is installed, which it is not here. `getContext("2d")` returns
 * `null`, and — more dangerously — `toBlob` calls `notImplemented()` and
 * **never invokes its callback**, so an exporter that awaits it hangs until
 * Jest's timeout with a message that points nowhere near the cause.
 *
 * This is a hand-written structural fake rather than `jest-canvas-mock` or the
 * native `canvas` package, following `src/core/screensaver/lib/types.ts`'s
 * `Canvas2D` and the recording fakes in
 * `src/core/screensaver/lib/__tests__/audioFakes.ts`. `plans/README.md` rules
 * out adding either dependency.
 *
 * It records rather than rasterises: what it captures is the **drawing
 * program** — the ordered calls and the state each was made under — which is
 * where the layout arithmetic of the PNG and reference-sheet exporters
 * actually lives. It does not claim to produce an image.
 *
 * The one place it goes further is `toBlob`/`toDataURL`, which emit a
 * structurally valid PNG (signature + IHDR carrying the real canvas
 * dimensions + IEND). That is deliberate and load-bearing:
 * `pngMetadata.embedGridMetadata` begins `if (!isPng(png)) return png`, so
 * against arbitrary stub bytes it silently writes nothing and a round-trip
 * test would pass while asserting nothing at all.
 *
 * Lives under `src/core/lib/__tests__/` because ten files across four tools
 * call `getContext("2d")`; and because Jest neither collects non-`.test` files
 * there as suites nor counts them as covered source.
 */

/** One recorded drawing call, with the context state it was made under. */
export interface CanvasOp {
  op: string;
  args: number[];
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
}

/** One recorded `fillText`, kept separately since glyphs are not rasterised. */
export interface TextOp {
  text: string;
  x: number;
  y: number;
  font: string;
  fillStyle: string;
  textAlign: string;
}

export interface FakeContext {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  font: string;
  textAlign: string;
  shadowColor: string;
  shadowBlur: number;
  globalAlpha: number;

  fillRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  stroke(): void;
  fill(): void;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  setLineDash(segments: number[]): void;
  fillText(text: string, x: number, y: number): void;
  drawImage(...args: unknown[]): void;

  /** Every recorded call, in order. */
  readonly ops: CanvasOp[];
  /** Every recorded `fillText`, in order. */
  readonly texts: TextOp[];
  /** How deep `save()`/`restore()` currently are. */
  readonly saveDepth: number;
}

export interface RecordedCanvas {
  element: HTMLCanvasElement;
  context: FakeContext;
  get width(): number;
  get height(): number;
}

/** `fillRect` calls only, which is how both exporters draw pixels. */
export function fillRects(context: FakeContext): CanvasOp[] {
  return context.ops.filter((op) => op.op === "fillRect");
}

/** The distinct fill colours used, in first-use order. */
export function fillColors(context: FakeContext): string[] {
  const seen: string[] = [];
  for (const op of context.ops) {
    if (op.op === "fillRect" && !seen.includes(op.fillStyle)) seen.push(op.fillStyle);
  }
  return seen;
}

// ---------------------------------------------------------------------------
// A minimal PNG encoder, enough to be a real PNG container.
// ---------------------------------------------------------------------------

let crcTable: Uint32Array | null = null;

function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const forCrc = out.subarray(4, 8 + data.length);
  view.setUint32(8 + data.length, crc32(forCrc));
  return out;
}

/**
 * A structurally valid PNG of the given size: signature, IHDR carrying the
 * real dimensions, a stub IDAT and IEND. The pixel data is not a real image —
 * nothing here decodes it — but the container is genuine, which is what
 * `embedGridMetadata` requires before it will write anything.
 */
export function minimalPng(width: number, height: number): Uint8Array {
  const signature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdrData = new Uint8Array(13);
  const ihdrView = new DataView(ihdrData.buffer);
  ihdrView.setUint32(0, width);
  ihdrView.setUint32(4, height);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // colour type: RGBA
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace

  const parts = [signature, chunk("IHDR", ihdrData), chunk("IDAT", new Uint8Array([0])), chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const png = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
}

/** The width and height an IHDR declares, for asserting on exported bytes. */
export function readPngSize(bytes: Uint8Array): { width: number; height: number } {
  const uint32At = (offset: number) =>
    ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>>
    0;
  // IHDR data begins at byte 16: 8 signature + 4 length + 4 type.
  return { width: uint32At(16), height: uint32At(20) };
}

// ---------------------------------------------------------------------------
// Installation
// ---------------------------------------------------------------------------

function createContext(): FakeContext {
  const ops: CanvasOp[] = [];
  const texts: TextOp[] = [];
  let depth = 0;
  const stack: Array<Partial<FakeContext>> = [];

  const record = (op: string, ...args: number[]) => {
    ops.push({
      op,
      args,
      fillStyle: context.fillStyle,
      strokeStyle: context.strokeStyle,
      lineWidth: context.lineWidth,
    });
  };

  const context: FakeContext = {
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    font: "10px sans-serif",
    textAlign: "start",
    shadowColor: "rgba(0, 0, 0, 0)",
    shadowBlur: 0,
    globalAlpha: 1,

    fillRect: (x, y, w, h) => record("fillRect", x, y, w, h),
    clearRect: (x, y, w, h) => record("clearRect", x, y, w, h),
    strokeRect: (x, y, w, h) => record("strokeRect", x, y, w, h),
    beginPath: () => record("beginPath"),
    closePath: () => record("closePath"),
    moveTo: (x, y) => record("moveTo", x, y),
    lineTo: (x, y) => record("lineTo", x, y),
    stroke: () => record("stroke"),
    fill: () => record("fill"),
    translate: (x, y) => record("translate", x, y),
    setLineDash: () => record("setLineDash"),
    drawImage: () => record("drawImage"),

    save: () => {
      depth++;
      stack.push({
        fillStyle: context.fillStyle,
        strokeStyle: context.strokeStyle,
        lineWidth: context.lineWidth,
        shadowBlur: context.shadowBlur,
        shadowColor: context.shadowColor,
        globalAlpha: context.globalAlpha,
      });
      record("save");
    },
    restore: () => {
      const saved = stack.pop();
      if (saved) {
        depth--;
        Object.assign(context, saved);
      }
      record("restore");
    },

    fillText: (text, x, y) => {
      texts.push({
        text,
        x,
        y,
        font: context.font,
        fillStyle: context.fillStyle,
        textAlign: context.textAlign,
      });
    },

    get ops() {
      return ops;
    },
    get texts() {
      return texts;
    },
    get saveDepth() {
      return depth;
    },
  };

  return context;
}

type PatchedCanvas = {
  getContext: HTMLCanvasElement["getContext"];
  toBlob: HTMLCanvasElement["toBlob"];
  toDataURL: HTMLCanvasElement["toDataURL"];
};

type Patched = {
  canvas: PatchedCanvas;
  Image: typeof globalThis.Image;
};

let original: Patched | null = null;
let recorded: RecordedCanvas[] = [];

/**
 * Patch `HTMLCanvasElement` so `getContext("2d")` returns a recording context
 * and `toBlob`/`toDataURL` produce a valid PNG container.
 *
 * Call in `beforeEach` and pair with `uninstallCanvas2D()` in `afterEach`, so
 * nothing leaks into suites that expect jsdom's own behaviour.
 */
export function installCanvas2D(): void {
  if (original) return;
  const proto = HTMLCanvasElement.prototype;
  original = {
    canvas: {
      getContext: proto.getContext,
      toBlob: proto.toBlob,
      toDataURL: proto.toDataURL,
    },
    Image: globalThis.Image,
  };
  recorded = [];

  const contexts = new WeakMap<HTMLCanvasElement, FakeContext>();

  const registerCanvas = (element: HTMLCanvasElement): FakeContext => {
    const existing = contexts.get(element);
    if (existing) return existing;
    const context = createContext();
    contexts.set(element, context);
    recorded.push({
      element,
      context,
      get width() {
        return element.width;
      },
      get height() {
        return element.height;
      },
    });
    return context;
  };

  proto.getContext = function (this: HTMLCanvasElement, kind: string) {
    if (kind !== "2d") return null;
    return registerCanvas(this) as unknown as CanvasRenderingContext2D;
  } as HTMLCanvasElement["getContext"];

  proto.toBlob = function (
    this: HTMLCanvasElement,
    callback: BlobCallback,
    type?: string
  ) {
    const png = minimalPng(this.width, this.height);
    // Asynchronously, as the real one is: an exporter that awaits the callback
    // must not depend on it having already run.
    // Re-wrapped into a plain ArrayBuffer, which is what BlobPart wants - the
    // same dance `png.ts` does with its own bytes.
    queueMicrotask(() => callback(new Blob([new Uint8Array(png)], { type: type ?? "image/png" })));
  } as HTMLCanvasElement["toBlob"];

  proto.toDataURL = function (this: HTMLCanvasElement, type?: string) {
    const png = minimalPng(this.width, this.height);
    let binary = "";
    for (const byte of png) binary += String.fromCharCode(byte);
    return `data:${type ?? "image/png"};base64,${btoa(binary)}`;
  } as HTMLCanvasElement["toDataURL"];

  globalThis.Image = FakeImage as unknown as typeof globalThis.Image;
}

/**
 * An `Image` that reads its size from a PNG data URL and reports it loaded.
 *
 * jsdom never fires `onload` for a `data:` or `blob:` URL, so anything that
 * measures an image - `referenceSheetMulti.getImageDimensions`, the image
 * import wizard - waits forever rather than failing. The width and height come
 * from the IHDR, so they are the real dimensions of whatever was encoded.
 */
class FakeImage {
  onload: (() => void) | null = null;
  onerror: ((error?: unknown) => void) | null = null;
  width = 0;
  height = 0;
  naturalWidth = 0;
  naturalHeight = 0;

  set src(value: string) {
    const base64 = value.split(",")[1];
    if (!base64) {
      queueMicrotask(() => this.onerror?.(new Error("not a data URL")));
      return;
    }
    try {
      const binary = atob(base64);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const { width, height } = readPngSize(bytes);
      this.width = this.naturalWidth = width;
      this.height = this.naturalHeight = height;
      queueMicrotask(() => this.onload?.());
    } catch (error) {
      queueMicrotask(() => this.onerror?.(error));
    }
  }
}

export function uninstallCanvas2D(): void {
  if (!original) return;
  // The canvas members and `Image` restore to different objects; assigning the
  // whole record onto the prototype would leave `FakeImage` installed globally
  // and put a stray `Image` property on `HTMLCanvasElement.prototype`.
  Object.assign(HTMLCanvasElement.prototype, original.canvas);
  globalThis.Image = original.Image;
  original = null;
  recorded = [];
}

/** Every canvas a 2D context was taken from since install, in order. */
export function canvases(): RecordedCanvas[] {
  return recorded;
}

/** The most recently created canvas, which is usually the one under test. */
export function lastCanvas(): RecordedCanvas {
  const last = recorded[recorded.length - 1];
  if (!last) throw new Error("No canvas was created; did the code under test run?");
  return last;
}
