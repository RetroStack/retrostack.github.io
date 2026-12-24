/**
 * loadImage, canvasToBlob and rasteriseSvg: the three steps between a
 * drawing and a PNG file that five places each wrote out, two of them
 * without the failing half.
 */
import { canvasToBlob, loadImage, rasteriseSvg } from "../canvas";

type Outcome = "load" | "error";

/** Images that load or fail as told, and remember what they were pointed at. */
function fakeImages(outcome: Outcome) {
  const made: { src: string }[] = [];
  class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    width = 240;
    height = 240;
    private url = "";
    get src() {
      return this.url;
    }
    set src(value: string) {
      this.url = value;
      made.push(this);
      queueMicrotask(() => (outcome === "load" ? this.onload?.() : this.onerror?.()));
    }
  }
  Object.defineProperty(globalThis, "Image", { configurable: true, writable: true, value: FakeImage });
  return made;
}

/** A canvas that records what is done to it. */
function fakeCanvas(context: "2d" | "none" = "2d") {
  const calls: string[] = [];
  const ctx = {
    set fillStyle(value: string) {
      calls.push(`fillStyle ${value}`);
    },
    fillRect: (...args: number[]) => calls.push(`fillRect ${args.join(" ")}`),
    scale: (...args: number[]) => calls.push(`scale ${args.join(" ")}`),
    drawImage: (_image: unknown, ...args: number[]) => calls.push(`drawImage ${args.join(" ")}`),
  };
  const canvas = { width: 0, height: 0, getContext: () => (context === "2d" ? ctx : null) };
  const create = jest.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    if (tag !== "canvas") throw new Error(`unexpected element: ${tag}`);
    return canvas;
  }) as never);
  return { canvas, calls, restore: () => create.mockRestore() };
}

const RealImage = globalThis.Image;
const createObjectURL = jest.fn(() => "blob:made");
const revokeObjectURL = jest.fn();
beforeEach(() => {
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
  Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: createObjectURL });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: revokeObjectURL });
});
afterEach(() => {
  Object.defineProperty(globalThis, "Image", { configurable: true, writable: true, value: RealImage });
});

describe("loadImage", () => {
  it("gives the image once it has loaded", async () => {
    const made = fakeImages("load");

    const image = await loadImage("blob:picture");

    expect(image).toBe(made[0]);
    expect(image.src).toBe("blob:picture");
  });

  it("rejects when the image does not load, in the caller's words where it has them", async () => {
    fakeImages("error");

    await expect(loadImage("blob:broken")).rejects.toThrow("Failed to load image");
    await expect(loadImage("blob:broken", "Failed to load SVG image")).rejects.toThrow("Failed to load SVG image");
  });
});

describe("canvasToBlob", () => {
  const canvasGiving = (blob: Blob | null) => ({ toBlob: (done: (blob: Blob | null) => void, type?: string) => done(blob && new Blob([blob], { type })) }) as HTMLCanvasElement;

  it("gives the canvas as a PNG unless told otherwise", async () => {
    const png = await canvasToBlob(canvasGiving(new Blob(["pixels"])));
    const jpeg = await canvasToBlob(canvasGiving(new Blob(["pixels"])), "image/jpeg");

    expect(png.type).toBe("image/png");
    expect(jpeg.type).toBe("image/jpeg");
  });

  it("rejects where the browser gives no file, which it does for a canvas too large to encode", async () => {
    await expect(canvasToBlob(canvasGiving(null))).rejects.toThrow("Failed to create PNG blob");
    await expect(canvasToBlob(canvasGiving(null), "image/png", "Could not create PNG blob")).rejects.toThrow("Could not create PNG blob");
  });
});

describe("rasteriseSvg", () => {
  const svg = () => document.createElementNS("http://www.w3.org/2000/svg", "svg");

  it("draws the SVG at the scale asked for, and lets go of the URL it made", async () => {
    fakeImages("load");
    const { canvas, calls, restore } = fakeCanvas();

    const result = await rasteriseSvg(svg(), 240, 120, 2);
    restore();

    expect(result).toBe(canvas);
    expect([canvas.width, canvas.height]).toEqual([480, 240]);
    expect(calls).toEqual(["scale 2 2", "drawImage 0 0"]);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:made");
  });

  it("paints the background first, over the whole canvas, when one is given", async () => {
    fakeImages("load");
    const { calls, restore } = fakeCanvas();

    await rasteriseSvg(svg(), 240, 240, 2, "#0a0a1a");
    restore();

    expect(calls).toEqual(["fillStyle #0a0a1a", "fillRect 0 0 480 480", "scale 2 2", "drawImage 0 0"]);
  });

  it("lets go of the URL when the image does not load", async () => {
    fakeImages("error");
    const { restore } = fakeCanvas();

    await expect(rasteriseSvg(svg(), 240, 240, 2)).rejects.toThrow("Failed to load SVG image");
    restore();

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:made");
  });

  it("lets go of the URL when the browser gives no drawing context", async () => {
    fakeImages("load");
    const { restore } = fakeCanvas("none");

    await expect(rasteriseSvg(svg(), 240, 240, 2)).rejects.toThrow("Could not get canvas context");
    restore();

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:made");
  });
});
