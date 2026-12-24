/**
 * The font import Web Worker.
 *
 * It runs off the main thread, so nothing about it is visible from a component
 * test - a cancel that never lands, or a progress message that stops arriving,
 * shows up only as a wizard that sits there. What is asserted here is the
 * message protocol: what the worker posts back, in what order, and where each
 * of its four cancellation checks actually takes effect.
 *
 * `opentype.js` is mocked as a font whose glyphs are declared per code point,
 * and `OffscreenCanvas` is stubbed to report those glyphs as pixels, so the
 * imported/missing counts are driven by the fixture rather than by rendering.
 */
const drawnCodes: number[] = [];
let glyphCodes = new Set<number>();
/** The first four bytes of everything the parser was handed. */
const mockParsed: number[][] = [];

jest.mock("opentype.js", () => ({
  parse: (bytes: ArrayBuffer) => (mockParsed.push([...new Uint8Array(bytes).subarray(0, 4)]), {
    names: { fontFamily: { en: "Fixture Sans" } },
    unitsPerEm: 1000,
    ascender: 800,
    descender: -200,
    charToGlyph: (char: string) => {
      const code = char.charCodeAt(0);
      if (!glyphCodes.has(code)) return { index: 0 };
      return {
        index: 1,
        advanceWidth: 500,
        getPath: () => ({ fill: "", draw: () => drawnCodes.push(code) }),
      };
    },
  }),
}));

import { readFileSync } from "node:fs";
import path from "node:path";

type Posted = Record<string, unknown> & { type: string };

const posted: Posted[] = [];

/**
 * An `OffscreenCanvas` whose `getImageData` returns black wherever the mocked
 * font drew a glyph, so a code point present in `glyphCodes` reads as pixels
 * and one that is absent reads as blank.
 */
class OffscreenCanvasStub {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext() {
    return {
      fillStyle: "",
      fillRect: () => {},
      getImageData: (_x: number, _y: number, w: number, h: number) => {
        const drew = drawnCodes.length > 0;
        const data = new Uint8ClampedArray(w * h * 4).fill(drew ? 0 : 255);
        for (let i = 3; i < data.length; i += 4) data[i] = 255;
        drawnCodes.length = 0;
        return { data };
      },
    };
  }
}

// The import is what installs `self.onmessage`; it needs nothing from the
// stubs above, which are only read once a message is handled.
import "../fontImportWorker";

function request(overrides: Partial<{ id: string; startCode: number; endCode: number; fontData: ArrayBuffer }> = {}) {
  return {
    type: "parse" as const,
    id: overrides.id ?? "job-1",
    fontData: overrides.fontData ?? new ArrayBuffer(8),
    options: {
      charWidth: 4,
      charHeight: 4,
      startCode: overrides.startCode ?? 65,
      endCode: overrides.endCode ?? 66,
      fontSize: 8,
      threshold: 128,
      centerGlyphs: false,
      baselineOffset: 0,
    },
  };
}

/**
 * Let the worker's chunked loop run to completion.
 *
 * `self.onmessage` is an event-handler property, so jsdom hands back a wrapper
 * whose return value is not the handler's promise - awaiting the call returns
 * partway through the first chunk. Draining macrotasks is what actually waits
 * for the job, and it stops as soon as a terminal message has been posted.
 */
async function settle(maxTicks = 400) {
  for (let tick = 0; tick < maxTicks; tick++) {
    if (posted.some((message) => ["result", "error", "cancelled"].includes(message.type))) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** Deliver a message to the worker and let its async work settle. */
async function send(message: unknown) {
  sendConcurrently(message);
  await settle();
}

/** Deliver a message without awaiting, so a cancel can interleave. */
function sendConcurrently(message: unknown) {
  const handler = (self as unknown as { onmessage: (event: { data: unknown }) => unknown }).onmessage;
  return handler({ data: message });
}

beforeAll(() => {
  Object.defineProperty(globalThis, "OffscreenCanvas", {
    value: OffscreenCanvasStub,
    configurable: true,
    writable: true,
  });
  self.postMessage = ((message: Posted) => {
    posted.push(message);
  }) as typeof self.postMessage;
});

beforeEach(() => {
  posted.length = 0;
  mockParsed.length = 0;
  drawnCodes.length = 0;
  glyphCodes = new Set([65, 66]);
});

function ofType(type: string) {
  return posted.filter((message) => message.type === type);
}

describe("parsing a font", () => {
  it("posts a result carrying the font family", async () => {
    await send(request());

    const results = ofType("result");
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ id: "job-1", fontFamily: "Fixture Sans" });
  });

  it("returns one character per code point in the range", async () => {
    await send(request({ startCode: 65, endCode: 68 }));

    expect((ofType("result")[0].characters as unknown[]).length).toBe(4);
  });

  it("sizes each character to the requested dimensions", async () => {
    await send(request());

    const characters = ofType("result")[0].characters as { pixels: boolean[][] }[];
    expect(characters[0].pixels).toHaveLength(4);
    expect(characters[0].pixels[0]).toHaveLength(4);
  });

  it("counts a code point the font has as imported", async () => {
    await send(request({ startCode: 65, endCode: 65 }));

    expect(ofType("result")[0]).toMatchObject({ importedCount: 1, missingCount: 0 });
  });

  it("counts a printable code point the font lacks as missing", async () => {
    glyphCodes = new Set();

    await send(request({ startCode: 65, endCode: 66 }));

    expect(ofType("result")[0]).toMatchObject({ importedCount: 0, missingCount: 2 });
  });

  it("does not count a missing control character against the font", async () => {
    glyphCodes = new Set();

    await send(request({ startCode: 0, endCode: 31 }));

    // Nothing below 33 is expected to have a glyph, so counting those as
    // missing would report every font as incomplete.
    expect(ofType("result")[0]).toMatchObject({ missingCount: 0 });
  });

  it("reports progress as it goes", async () => {
    await send(request({ startCode: 32, endCode: 79 }));

    const progress = ofType("progress");
    expect(progress.length).toBeGreaterThan(1);
    expect(progress[0]).toMatchObject({ id: "job-1", total: 48 });
    expect(progress[progress.length - 1].processed).toBe(48);
  });

  it("posts an error rather than throwing when the font will not parse", async () => {
    const opentype = jest.requireMock("opentype.js");
    const parse = opentype.parse;
    opentype.parse = () => {
      throw new Error("not a font");
    };

    await send(request());

    // In the site's words, and marked as the file's fault: reading it again on the page's own thread would not help.
    expect(ofType("error")).toEqual([{ type: "error", id: "job-1", error: "This font file could not be read.", unreadable: true }]);
    expect(ofType("result")).toHaveLength(0);
    opentype.parse = parse;
  });
});

/*
 * The parser reads TrueType, OpenType and WOFF. A WOFF2 file reached it as it
 * was, and the worker posted the parser's refusal: "WOFF2 require an external
 * decompressor library, see examples at: …".
 */
describe("a WOFF2 font", () => {
  const woff2 = () => {
    const bytes = readFileSync(path.join(process.cwd(), "test-fixtures", "character-editor", "OpenDyslexic3-Regular.woff2"));
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  };

  it("is unpacked before the parser sees it: a TrueType font, not the packed file", async () => {
    await send(request({ fontData: woff2() }));

    expect(mockParsed).toEqual([[0, 1, 0, 0]]);
    expect(ofType("result")).toHaveLength(1);
  });

  it("that is cut short is reported as damaged, and nothing is parsed", async () => {
    await send(request({ fontData: woff2().slice(0, 4000) }));

    expect(ofType("error")).toEqual([{ type: "error", id: "job-1", error: "This WOFF2 font is damaged and could not be read.", unreadable: true }]);
    expect(mockParsed).toEqual([]);
  });

  it("leaves any other font as it came", async () => {
    await send(request({ fontData: new Uint8Array([0, 1, 0, 0, 9, 9, 9, 9]).buffer }));

    expect(mockParsed).toEqual([[0, 1, 0, 0]]);
  });
});

describe("cancelling", () => {
  it("cancels a job that has not started yet", async () => {
    sendConcurrently({ type: "cancel", id: "job-2" });
    await send(request({ id: "job-2" }));

    expect(ofType("cancelled")).toHaveLength(1);
    expect(ofType("result")).toHaveLength(0);
  });

  it("stops a job that is already running", async () => {
    // A range wide enough to span several chunks, and the cancel is held back
    // until progress has been posted - otherwise it lands while the dynamic
    // import is still resolving and exercises the wrong check.
    sendConcurrently(request({ id: "job-3", startCode: 32, endCode: 200 }));
    while (ofType("progress").length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const progressBefore = ofType("progress").length;
    sendConcurrently({ type: "cancel", id: "job-3" });
    await settle();

    expect(ofType("cancelled")).toHaveLength(1);
    expect(ofType("result")).toHaveLength(0);
    // It stopped where it was rather than running the remaining chunks: the
    // range is 169 code points, which is eleven chunks.
    expect(ofType("progress").length).toBeLessThan(progressBefore + 3);
  });

  it("leaves other jobs alone", async () => {
    sendConcurrently({ type: "cancel", id: "someone-else" });

    await send(request({ id: "job-4" }));

    expect(ofType("result")[0]).toMatchObject({ id: "job-4" });
  });

  it("forgets a cancellation once it has been acted on", async () => {
    sendConcurrently({ type: "cancel", id: "job-5" });
    await send(request({ id: "job-5" }));
    posted.length = 0;

    // Re-running the same id must not be cancelled by the earlier request:
    // ids are reused across retries, and a sticky cancel would make the
    // wizard unusable after one abort.
    await send(request({ id: "job-5" }));

    expect(ofType("result")).toHaveLength(1);
    expect(ofType("cancelled")).toHaveLength(0);
  });

  it("acknowledges a cancel without posting anything of its own", async () => {
    sendConcurrently({ type: "cancel", id: "job-6" });

    expect(posted).toEqual([]);
  });
});
