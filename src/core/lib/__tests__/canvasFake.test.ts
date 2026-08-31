import {
  canvases,
  fillColors,
  fillRects,
  installCanvas2D,
  lastCanvas,
  minimalPng,
  readPngSize,
  uninstallCanvas2D,
} from "./canvasFake";

/**
 * The canvas fake's own suite.
 *
 * It exists because the fake is about to be trusted for roughly nine hundred
 * statements across the PNG and reference-sheet exporters and the editor's
 * canvas components. A fake that quietly records the wrong thing turns all of
 * that green while proving nothing, so the fake is tested before it is used.
 *
 * What matters most is that `toBlob` emits a real PNG *container*. The
 * character editor's metadata writer opens with `if (!isPng(png)) return png`,
 * so against arbitrary stub bytes it silently writes nothing and every
 * round-trip assertion downstream would pass vacuously. That interaction is
 * asserted on the tool side, in
 * `src/tools/character-editor/lib/exports/__tests__/png.test.ts`; core cannot
 * import from a tool, so what is checked here is the container itself.
 */

describe("installCanvas2D", () => {
  afterEach(uninstallCanvas2D);

  it("gives jsdom a 2D context where it has none", () => {
    expect(document.createElement("canvas").getContext("2d")).toBeNull();
    installCanvas2D();
    expect(document.createElement("canvas").getContext("2d")).not.toBeNull();
  });

  it("restores the original behaviour on uninstall", () => {
    installCanvas2D();
    uninstallCanvas2D();
    expect(document.createElement("canvas").getContext("2d")).toBeNull();
  });

  it("is safe to install twice", () => {
    installCanvas2D();
    installCanvas2D();
    uninstallCanvas2D();
    expect(document.createElement("canvas").getContext("2d")).toBeNull();
  });

  it("is safe to uninstall without installing", () => {
    expect(() => uninstallCanvas2D()).not.toThrow();
  });

  it("returns null for context kinds it does not fake", () => {
    installCanvas2D();
    expect(document.createElement("canvas").getContext("webgl")).toBeNull();
  });

  it("hands the same context back for repeated calls on one canvas", () => {
    installCanvas2D();
    const canvas = document.createElement("canvas");
    expect(canvas.getContext("2d")).toBe(canvas.getContext("2d"));
  });
});

describe("the recording context", () => {
  beforeEach(installCanvas2D);
  afterEach(uninstallCanvas2D);

  function freshContext() {
    const canvas = document.createElement("canvas");
    canvas.width = 100;
    canvas.height = 50;
    canvas.getContext("2d");
    return lastCanvas().context;
  }

  it("records a fillRect with its coordinates", () => {
    const ctx = freshContext();
    ctx.fillRect(1, 2, 3, 4);
    expect(fillRects(ctx)).toEqual([
      expect.objectContaining({ op: "fillRect", args: [1, 2, 3, 4] }),
    ]);
  });

  it("records the fill colour in force at the time of the call", () => {
    // Not the colour at the end: an exporter sets the style repeatedly as it
    // draws, and attributing every rect to the last one would be useless.
    const ctx = freshContext();
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(1, 1, 1, 1);
    expect(fillRects(ctx).map((op) => op.fillStyle)).toEqual(["#ff0000", "#00ff00"]);
  });

  it("keeps every call in order", () => {
    const ctx = freshContext();
    ctx.clearRect(0, 0, 1, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(5, 5);
    ctx.stroke();
    expect(ctx.ops.map((op) => op.op)).toEqual([
      "clearRect",
      "beginPath",
      "moveTo",
      "lineTo",
      "stroke",
    ]);
  });

  it("lists the distinct fill colours in first-use order", () => {
    const ctx = freshContext();
    ctx.fillStyle = "#111111";
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillRect(1, 0, 1, 1);
    ctx.fillStyle = "#222222";
    ctx.fillRect(2, 0, 1, 1);
    expect(fillColors(ctx)).toEqual(["#111111", "#222222"]);
  });

  it("records text separately from the drawing calls", () => {
    // Glyphs are not rasterised, and nobody should assert their shape; what
    // matters is that a label was drawn, where, and in what style.
    const ctx = freshContext();
    ctx.font = "12px monospace";
    ctx.fillStyle = "#abcdef";
    ctx.fillText("0x41", 10, 20);
    expect(ctx.texts).toEqual([
      { text: "0x41", x: 10, y: 20, font: "12px monospace", fillStyle: "#abcdef", textAlign: "start" },
    ]);
    expect(ctx.ops).toEqual([]);
  });

  it("restores the style stack on restore()", () => {
    const ctx = freshContext();
    ctx.fillStyle = "#111111";
    ctx.save();
    ctx.fillStyle = "#222222";
    expect(ctx.saveDepth).toBe(1);
    ctx.restore();
    expect(ctx.fillStyle).toBe("#111111");
    expect(ctx.saveDepth).toBe(0);
  });

  it("ignores a restore with nothing saved, as the real context does", () => {
    const ctx = freshContext();
    ctx.restore();
    expect(ctx.saveDepth).toBe(0);
  });

  it("restores the shadow settings, which the bloom effect relies on", () => {
    const ctx = freshContext();
    ctx.save();
    ctx.shadowBlur = 8;
    ctx.shadowColor = "#00ff00";
    ctx.restore();
    expect(ctx.shadowBlur).toBe(0);
  });

  it("keeps each canvas's recording separate", () => {
    const first = document.createElement("canvas");
    first.getContext("2d");
    const second = document.createElement("canvas");
    second.getContext("2d");
    canvases()[0].context.fillRect(0, 0, 1, 1);
    expect(canvases()[0].context.ops).toHaveLength(1);
    expect(canvases()[1].context.ops).toHaveLength(0);
  });

  it("reports each canvas's live dimensions", () => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 200;
    canvas.getContext("2d");
    expect(lastCanvas()).toMatchObject({ width: 320, height: 200 });
  });

  it("throws a useful message when no canvas was created", () => {
    expect(() => lastCanvas()).toThrow(/did the code under test run/);
  });
});

describe("minimalPng", () => {
  it("starts with the PNG signature", () => {
    const png = minimalPng(4, 4);
    expect([...png.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  });

  it("declares the requested dimensions in its IHDR", () => {
    expect(readPngSize(minimalPng(320, 200))).toEqual({ width: 320, height: 200 });
  });

  it("names IHDR as its first chunk", () => {
    const png = minimalPng(1, 1);
    expect(String.fromCharCode(...png.slice(12, 16))).toBe("IHDR");
  });

  it("ends with IEND", () => {
    const png = minimalPng(1, 1);
    expect(String.fromCharCode(...png.slice(-8, -4))).toBe("IEND");
  });
});

describe("toBlob and toDataURL", () => {
  beforeEach(installCanvas2D);
  afterEach(uninstallCanvas2D);

  it("invokes the toBlob callback, which jsdom's own never does", () => {
    // The whole reason this fake patches toBlob: jsdom calls notImplemented()
    // and drops the callback, so an exporter awaiting it hangs to the timeout.
    const canvas = document.createElement("canvas");
    canvas.width = 8;
    canvas.height = 8;
    return new Promise<void>((resolve) => {
      canvas.toBlob((blob) => {
        expect(blob).toBeInstanceOf(Blob);
        resolve();
      });
    });
  });

  it("produces a blob of the requested type", async () => {
    const canvas = document.createElement("canvas");
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    expect(blob?.type).toBe("image/png");
  });

  it("produces bytes carrying the canvas's own dimensions", async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 32;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    const bytes = new Uint8Array(await blob!.arrayBuffer());
    expect(readPngSize(bytes)).toEqual({ width: 64, height: 32 });
  });

  it("produces a base64 PNG data URL", () => {
    const canvas = document.createElement("canvas");
    canvas.width = 2;
    canvas.height = 2;
    expect(canvas.toDataURL()).toMatch(/^data:image\/png;base64,/);
  });
});

describe("the Image stub", () => {
  beforeEach(installCanvas2D);
  afterEach(uninstallCanvas2D);

  it("reports a data URL loaded, which jsdom never does", async () => {
    // Anything that measures an image - the multi-page PDF exporter, the image
    // import wizard - waits on onload forever without this.
    const image = new Image();
    const loaded = new Promise<void>((resolve) => {
      image.onload = () => resolve();
    });
    image.src = "data:image/png;base64," + btoa(String.fromCharCode(...minimalPng(4, 4)));
    await expect(loaded).resolves.toBeUndefined();
  });

  it("reads the real dimensions out of the PNG it was given", async () => {
    const image = new Image();
    const loaded = new Promise<void>((resolve) => {
      image.onload = () => resolve();
    });
    image.src = "data:image/png;base64," + btoa(String.fromCharCode(...minimalPng(320, 200)));
    await loaded;
    expect({ width: image.width, height: image.height }).toEqual({ width: 320, height: 200 });
  });

  it("reports an error rather than hanging on something that is not a data URL", async () => {
    const image = new Image();
    const failed = new Promise<void>((resolve) => {
      image.onerror = () => resolve();
    });
    image.src = "https://example.com/sheet.png";
    await expect(failed).resolves.toBeUndefined();
  });

  it("restores the original Image on uninstall", () => {
    const patched = globalThis.Image;
    uninstallCanvas2D();
    expect(globalThis.Image).not.toBe(patched);
    installCanvas2D();
  });
});
