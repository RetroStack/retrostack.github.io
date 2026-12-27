/** @jest-environment node */
import { CanvasRenderer } from "@/tools/schematics/lib/render/core/canvasRenderer";
import type { Camera } from "@/tools/schematics/lib/render/core/camera";
import { DisplayListBuilder } from "@/tools/schematics/lib/render/core/displayList";
import type { RenderPolicy } from "@/tools/schematics/lib/render/core/frame";

function fakeCanvas() {
  const calls: string[] = [];
  const ctx = {
    set fillStyle(value: string) {
      calls.push(`fillStyle=${value}`);
    },
    set strokeStyle(value: string) {
      calls.push(`strokeStyle=${value}`);
    },
    set lineWidth(value: number) {
      calls.push(`lineWidth=${value}`);
    },
    set lineCap(value: string) {
      calls.push(`lineCap=${value}`);
    },
    set lineJoin(value: string) {
      calls.push(`lineJoin=${value}`);
    },
    setTransform: (...args: number[]) => calls.push(`setTransform(${args.join(",")})`),
    fillRect: (...args: number[]) => calls.push(`fillRect(${args.join(",")})`),
    strokeRect: (...args: number[]) => calls.push(`strokeRect(${args.join(",")})`),
    fill: (path: { id: number }, rule: string) => calls.push(`fill(path${path.id},${rule})`),
    stroke: (path: { id: number }) => calls.push(`stroke(path${path.id})`),
    drawImage: (image: { id?: string }, ...at: number[]) => calls.push(`drawImage(${image.id},${at.join(",")})`),
  };
  const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
  let paths = 0;
  const createPath = () => {
    const id = ++paths;
    return { id, moveTo() {}, lineTo() {}, arc: (...args: number[]) => calls.push(`path${id}.arc(${args.join(",")})`), closePath() {} } as unknown as Path2D;
  };
  return { canvas, calls, createPath, pathCount: () => paths };
}

const CAMERA: Camera = { center: [5, 5], scale: 10, flipX: false, width: 200, height: 100 };
const POLICY: RenderPolicy = {
  background: [245, 244, 239, 1],
  layerOrder: ["fill", "wire"],
  color: () => [0, 150, 0, 1],
};

describe("CanvasRenderer", () => {
  it("sizes the backing store to CSS pixels times the device pixel ratio", () => {
    const { canvas, createPath } = fakeCanvas();
    new CanvasRenderer(canvas, createPath).resize(200.4, 100, 2);
    expect([canvas.width, canvas.height]).toEqual([401, 200]);
  });

  it("clears to the background, applies the camera and paints batches with round joins", () => {
    const fake = fakeCanvas();
    const builder = new DisplayListBuilder();
    builder.fill({ layer: "fill", role: "fill" }, { kind: "polygon", rings: [[[0, 0], [1, 0], [1, 1]]] });
    builder.stroke({ layer: "wire", role: "wire" }, 0.5, { kind: "polyline", points: [[0, 5], [10, 5]] });
    const renderer = new CanvasRenderer(fake.canvas, fake.createPath);
    renderer.resize(200, 100, 2);
    renderer.render(builder.build(), CAMERA, POLICY, new Set());
    expect(fake.calls).toEqual([
      "setTransform(1,0,0,1,0,0)",
      "fillStyle=rgba(245, 244, 239, 1)",
      "fillRect(0,0,400,200)",
      "setTransform(20,0,0,20,100,0)",
      "lineCap=round",
      "lineJoin=round",
      "fillStyle=rgba(0, 150, 0, 1)",
      "fill(path1,nonzero)",
      "strokeStyle=rgba(0, 150, 0, 1)",
      "lineWidth=0.5",
      "stroke(path2)",
    ]);
  });

  it("builds each batch's path once across frames", () => {
    const fake = fakeCanvas();
    const builder = new DisplayListBuilder();
    builder.stroke({ layer: "wire", role: "wire" }, 0.5, { kind: "polyline", points: [[0, 5], [10, 5]] });
    const list = builder.build();
    const renderer = new CanvasRenderer(fake.canvas, fake.createPath);
    renderer.render(list, CAMERA, POLICY, new Set());
    renderer.render(list, { ...CAMERA, scale: 20 }, POLICY, new Set([3]));
    expect(fake.pathCount()).toBe(1);
  });

  it("draws overlay boxes above the scene with a 2 px outline", () => {
    const fake = fakeCanvas();
    const renderer = new CanvasRenderer(fake.canvas, fake.createPath);
    renderer.render(new DisplayListBuilder().build(), CAMERA, POLICY, new Set(), [{ kind: "box", bounds: { minX: 1, minY: 2, maxX: 4, maxY: 3 }, stroke: [255, 0, 255, 1], fill: [255, 0, 255, 0.1] }]);
    expect(fake.calls.slice(-5)).toEqual(["fillStyle=rgba(255, 0, 255, 0.1)", "strokeStyle=rgba(255, 0, 255, 1)", "lineWidth=0.2", "fillRect(1,2,3,1)", "strokeRect(1,2,3,1)"]);
  });

  it("gives a box its own outline width in CSS pixels where it says so", () => {
    const fake = fakeCanvas();
    const renderer = new CanvasRenderer(fake.canvas, fake.createPath);
    renderer.render(new DisplayListBuilder().build(), CAMERA, POLICY, new Set(), [{ kind: "box", bounds: { minX: 1, minY: 2, maxX: 4, maxY: 3 }, stroke: [255, 40, 40, 1], fill: [255, 40, 40, 0.4], lineWidth: 3 }]);
    expect(fake.calls.slice(-3)).toEqual(["lineWidth=0.3", "fillRect(1,2,3,1)", "strokeRect(1,2,3,1)"]);
  });

  it("previews a held picture moved and scaled for a new camera, without drawing the scene", () => {
    const fake = fakeCanvas();
    const copied: unknown[] = [];
    const copy = { id: "copy", width: 0, height: 0, getContext: () => ({ drawImage: (source: unknown) => copied.push(source) }) } as unknown as HTMLCanvasElement;
    const builder = new DisplayListBuilder();
    builder.stroke({ layer: "wire", role: "wire" }, 0.5, { kind: "polyline", points: [[0, 5], [10, 5]] });
    const renderer = new CanvasRenderer(fake.canvas, fake.createPath, () => copy);
    renderer.resize(200, 100, 1);
    expect(renderer.preview(CAMERA, POLICY.background)).toBe(false);
    renderer.render(builder.build(), CAMERA, POLICY, new Set());
    renderer.hold(CAMERA);
    expect(copied).toEqual([fake.canvas]);
    expect([copy.width, copy.height]).toEqual([200, 100]);
    fake.calls.length = 0;
    // Twice the zoom about the view centre, (100, 50) on screen.
    expect(renderer.preview({ ...CAMERA, scale: 20 }, POLICY.background)).toBe(true);
    expect(fake.calls).toEqual(["setTransform(1,0,0,1,0,0)", "fillStyle=rgba(245, 244, 239, 1)", "fillRect(0,0,200,100)", "setTransform(2,0,0,2,-100,-50)", "drawImage(copy,0,0)"]);
    renderer.release();
    expect(renderer.preview(CAMERA, POLICY.background)).toBe(false);
  });

  it("draws probe markers at a fixed screen size: 5 px radius with a 1.5 px outline", () => {
    const fake = fakeCanvas();
    const renderer = new CanvasRenderer(fake.canvas, fake.createPath);
    renderer.render(new DisplayListBuilder().build(), CAMERA, POLICY, new Set(), [{ kind: "marker", at: [3, 4], stroke: [20, 20, 20, 0.9], fill: [242, 227, 59, 1] }]);
    expect(fake.calls.slice(-6)).toEqual([
      "fillStyle=rgba(242, 227, 59, 1)",
      "strokeStyle=rgba(20, 20, 20, 0.9)",
      `path1.arc(3,4,0.5,0,${2 * Math.PI})`,
      "lineWidth=0.15",
      "fill(path1,undefined)",
      "stroke(path1)",
    ]);
  });

  /*
   * A schematic's embedded pictures were read and never drawn. They lie
   * under everything else, at the place and size the painter gives them.
   */
  describe("an embedded picture", () => {
    /** Past every step of a decode: a task of its own, after the promises have run. */
    const decoded = () => new Promise((resolve) => setTimeout(resolve, 0));
    const withImage = () => {
      const builder = new DisplayListBuilder();
      builder.stroke({ layer: "wire", role: "wire" }, 0.15, { kind: "polyline", points: [[0, 0], [10, 0]] });
      builder.image("AAAA", { minX: 2, minY: 3, maxX: 12, maxY: 8 });
      return builder.build();
    };

    it("is drawn at its bounds once it is decoded, under the wiring, and the view is asked to paint again", async () => {
      const { canvas, calls, createPath } = fakeCanvas();
      const decode = jest.fn(async (data: string) => ({ id: `bitmap:${data}` }) as unknown as CanvasImageSource);
      const renderer = new CanvasRenderer(canvas, createPath, undefined, decode);
      const onImage = jest.fn();
      renderer.onImage = onImage;
      const list = withImage();

      // The first picture of the sheet: the picture is not ready, and its outline marks where it lies.
      renderer.render(list, CAMERA, POLICY, new Set());
      expect(calls).toContain("strokeRect(2,3,10,5)");
      expect(calls.some((call) => call.startsWith("drawImage"))).toBe(false);
      expect(onImage).not.toHaveBeenCalled();

      await decoded();
      expect(onImage).toHaveBeenCalledTimes(1);

      calls.length = 0;
      renderer.render(list, CAMERA, POLICY, new Set());
      expect(calls).toContain("drawImage(bitmap:AAAA,2,3,10,5)");
      expect(calls).not.toContain("strokeRect(2,3,10,5)");
      // Under the wiring: the picture goes down before the first path is stroked.
      expect(calls.indexOf("drawImage(bitmap:AAAA,2,3,10,5)")).toBeLessThan(calls.findIndex((call) => call.startsWith("stroke(")));
      // Decoded once, however often the sheet is painted.
      renderer.render(list, { ...CAMERA, scale: 20 }, POLICY, new Set());
      expect(decode).toHaveBeenCalledTimes(1);
    });

    it("keeps its outline where it cannot be decoded, and asks for no repaint", async () => {
      const { canvas, calls, createPath } = fakeCanvas();
      const renderer = new CanvasRenderer(canvas, createPath, undefined, async () => Promise.reject(new Error("not a picture")));
      const onImage = jest.fn();
      renderer.onImage = onImage;
      const list = withImage();

      renderer.render(list, CAMERA, POLICY, new Set());
      await decoded();
      calls.length = 0;
      renderer.render(list, CAMERA, POLICY, new Set());

      expect(calls).toContain("strokeRect(2,3,10,5)");
      expect(calls.some((call) => call.startsWith("drawImage"))).toBe(false);
      expect(onImage).not.toHaveBeenCalled();
    });

    it("draws a sheet with no picture exactly as before", () => {
      const { canvas, calls, createPath } = fakeCanvas();
      const decode = jest.fn();
      const builder = new DisplayListBuilder();
      builder.stroke({ layer: "wire", role: "wire" }, 0.15, { kind: "polyline", points: [[0, 0], [10, 0]] });

      new CanvasRenderer(canvas, createPath, undefined, decode).render(builder.build(), CAMERA, POLICY, new Set());

      expect(decode).not.toHaveBeenCalled();
      expect(calls.some((call) => call.startsWith("strokeRect") || call.startsWith("drawImage"))).toBe(false);
    });
  });
});
