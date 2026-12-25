/**
 * Character ROM Editor - Font Import Tests
 *
 * Comprehensive tests for font import utility functions including:
 * - getDefaultFontImportOptions
 * - isValidFontFile
 * - getSupportedFontExtensions
 * - getCharacterRangePreview
 * - FontParseController state management
 *
 * The Worker is constructed in fontImportWorkerFactory.ts so that the real
 * FontParseController can be exercised here: that factory is mocked (factory
 * form, so its import.meta.url is never compiled) and hands out a stub worker
 * the tests drive through the same postMessage/onmessage protocol as the real
 * one. Everything else under test is the shipped code.
 */

import type { WorkerResponse } from "@/tools/character-editor/lib/import/fontImportWorker";

interface StubWorker {
  postMessage: jest.Mock;
  terminate: jest.Mock;
  onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  emit: (data: WorkerResponse) => void;
}

const mockWorkers: StubWorker[] = [];

function mockCreateStubWorker(): StubWorker {
  const worker: StubWorker = {
    postMessage: jest.fn(),
    terminate: jest.fn(),
    onmessage: null,
    onerror: null,
    emit(data) {
      this.onmessage?.({ data } as MessageEvent<WorkerResponse>);
    },
  };
  mockWorkers.push(worker);
  return worker;
}

jest.mock("../fontImportWorkerFactory", () => ({
  createFontImportWorker: jest.fn(() => mockCreateStubWorker()),
}));

import {
  getDefaultFontImportOptions,
  isValidFontFile,
  getSupportedFontExtensions,
  getCharacterRangePreview,
} from "@/tools/character-editor/lib/import/fontImportUtils";
import { CHARACTER_RANGE_PRESETS } from "@/tools/character-editor/lib/presets";
import { FontParseController } from "@/tools/character-editor/lib/import/fontImport";

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create a mock File object for testing
 */
function createMockFile(name: string, type: string, size: number = 1024): File {
  const content = new ArrayBuffer(size);
  return new File([content], name, { type });
}

// ============================================================================
// getDefaultFontImportOptions Tests
// ============================================================================

describe("getDefaultFontImportOptions", () => {
  it("returns an object with all required properties", () => {
    const options = getDefaultFontImportOptions();

    expect(options).toHaveProperty("charWidth");
    expect(options).toHaveProperty("charHeight");
    expect(options).toHaveProperty("startCode");
    expect(options).toHaveProperty("endCode");
    expect(options).toHaveProperty("fontSize");
    expect(options).toHaveProperty("threshold");
    expect(options).toHaveProperty("centerGlyphs");
    expect(options).toHaveProperty("baselineOffset");
  });

  it("returns correct default charWidth", () => {
    const options = getDefaultFontImportOptions();
    expect(options.charWidth).toBe(8);
  });

  it("returns correct default charHeight", () => {
    const options = getDefaultFontImportOptions();
    expect(options.charHeight).toBe(8);
  });

  it("returns correct default startCode (ASCII space)", () => {
    const options = getDefaultFontImportOptions();
    expect(options.startCode).toBe(32);
  });

  it("returns correct default endCode (ASCII tilde)", () => {
    const options = getDefaultFontImportOptions();
    expect(options.endCode).toBe(126);
  });

  it("returns correct default fontSize", () => {
    const options = getDefaultFontImportOptions();
    expect(options.fontSize).toBe(8);
  });

  it("returns correct default threshold (midpoint 128)", () => {
    const options = getDefaultFontImportOptions();
    expect(options.threshold).toBe(128);
  });

  it("returns centerGlyphs as true by default", () => {
    const options = getDefaultFontImportOptions();
    expect(options.centerGlyphs).toBe(true);
  });

  it("returns baselineOffset as 0 by default", () => {
    const options = getDefaultFontImportOptions();
    expect(options.baselineOffset).toBe(0);
  });

  it("returns a new object on each call (not shared reference)", () => {
    const options1 = getDefaultFontImportOptions();
    const options2 = getDefaultFontImportOptions();

    expect(options1).not.toBe(options2);
    expect(options1).toEqual(options2);
  });

  it("returned options cover printable ASCII range", () => {
    const options = getDefaultFontImportOptions();
    const count = options.endCode - options.startCode + 1;

    // Printable ASCII: 32 (space) to 126 (~) = 95 characters
    expect(count).toBe(95);
  });
});

// ============================================================================
// isValidFontFile Tests
// ============================================================================

describe("isValidFontFile", () => {
  describe("valid font types by MIME type", () => {
    it("accepts TTF file with font/ttf MIME type", () => {
      const file = createMockFile("font.ttf", "font/ttf");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts OTF file with font/otf MIME type", () => {
      const file = createMockFile("font.otf", "font/otf");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts WOFF file with font/woff MIME type", () => {
      const file = createMockFile("font.woff", "font/woff");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts WOFF2 file with font/woff2 MIME type", () => {
      const file = createMockFile("font.woff2", "font/woff2");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts TTF file with application/x-font-ttf MIME type", () => {
      const file = createMockFile("font.ttf", "application/x-font-ttf");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts OTF file with application/x-font-otf MIME type", () => {
      const file = createMockFile("font.otf", "application/x-font-otf");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts WOFF file with application/font-woff MIME type", () => {
      const file = createMockFile("font.woff", "application/font-woff");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts WOFF2 file with application/font-woff2 MIME type", () => {
      const file = createMockFile("font.woff2", "application/font-woff2");
      expect(isValidFontFile(file)).toBe(true);
    });
  });

  describe("valid font types by extension fallback", () => {
    it("accepts TTF file by extension when MIME type is empty", () => {
      const file = createMockFile("myfont.ttf", "");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts OTF file by extension when MIME type is empty", () => {
      const file = createMockFile("myfont.otf", "");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts WOFF file by extension when MIME type is empty", () => {
      const file = createMockFile("myfont.woff", "");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts WOFF2 file by extension when MIME type is empty", () => {
      const file = createMockFile("myfont.woff2", "");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts uppercase extension", () => {
      const file = createMockFile("MYFONT.TTF", "");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts mixed case extension", () => {
      const file = createMockFile("MyFont.Otf", "");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("accepts extension with unknown MIME type", () => {
      const file = createMockFile("font.ttf", "application/octet-stream");
      expect(isValidFontFile(file)).toBe(true);
    });
  });

  describe("invalid font types", () => {
    it("rejects PNG image file", () => {
      const file = createMockFile("image.png", "image/png");
      expect(isValidFontFile(file)).toBe(false);
    });

    it("rejects JPEG image file", () => {
      const file = createMockFile("photo.jpg", "image/jpeg");
      expect(isValidFontFile(file)).toBe(false);
    });

    it("rejects plain text file", () => {
      const file = createMockFile("document.txt", "text/plain");
      expect(isValidFontFile(file)).toBe(false);
    });

    it("rejects PDF file", () => {
      const file = createMockFile("document.pdf", "application/pdf");
      expect(isValidFontFile(file)).toBe(false);
    });

    it("rejects JavaScript file", () => {
      const file = createMockFile("script.js", "application/javascript");
      expect(isValidFontFile(file)).toBe(false);
    });

    it("rejects ZIP file", () => {
      const file = createMockFile("archive.zip", "application/zip");
      expect(isValidFontFile(file)).toBe(false);
    });

    it("rejects file with no extension and unknown MIME type", () => {
      const file = createMockFile("noextension", "application/octet-stream");
      expect(isValidFontFile(file)).toBe(false);
    });

    it("rejects file with invalid extension", () => {
      const file = createMockFile("font.abc", "");
      expect(isValidFontFile(file)).toBe(false);
    });
  });

  describe("EOT edge case (legacy format)", () => {
    it("rejects EOT file (not in supported formats)", () => {
      const file = createMockFile("font.eot", "application/vnd.ms-fontobject");
      expect(isValidFontFile(file)).toBe(false);
    });

    it("rejects EOT file by extension", () => {
      const file = createMockFile("font.eot", "");
      expect(isValidFontFile(file)).toBe(false);
    });
  });

  describe("edge cases", () => {
    it("handles file with multiple dots in name", () => {
      const file = createMockFile("my.custom.font.ttf", "");
      expect(isValidFontFile(file)).toBe(true);
    });

    it("handles file with dot but no extension", () => {
      const file = createMockFile("font.", "");
      expect(isValidFontFile(file)).toBe(false);
    });

    it("handles very long filename", () => {
      const longName = "a".repeat(200) + ".ttf";
      const file = createMockFile(longName, "font/ttf");
      expect(isValidFontFile(file)).toBe(true);
    });
  });
});

// ============================================================================
// getSupportedFontExtensions Tests
// ============================================================================

describe("getSupportedFontExtensions", () => {
  it("returns a string", () => {
    const result = getSupportedFontExtensions();
    expect(typeof result).toBe("string");
  });

  it("includes .ttf extension", () => {
    const result = getSupportedFontExtensions();
    expect(result).toContain(".ttf");
  });

  it("includes .otf extension", () => {
    const result = getSupportedFontExtensions();
    expect(result).toContain(".otf");
  });

  it("includes .woff extension", () => {
    const result = getSupportedFontExtensions();
    expect(result).toContain(".woff");
  });

  it("includes .woff2 extension", () => {
    const result = getSupportedFontExtensions();
    expect(result).toContain(".woff2");
  });

  it("does not include .eot (legacy format)", () => {
    const result = getSupportedFontExtensions();
    expect(result).not.toContain(".eot");
  });

  it("returns formatted string suitable for file input accept", () => {
    const result = getSupportedFontExtensions();
    // Should be comma-separated with extensions starting with dot
    expect(result).toMatch(/^\.[a-z0-9]+(\s*,\s*\.[a-z0-9]+)*$/);
  });

  it("returns exactly 4 extensions", () => {
    const result = getSupportedFontExtensions();
    const extensions = result.split(",").map((s) => s.trim());
    expect(extensions).toHaveLength(4);
  });
});

// ============================================================================
// getCharacterRangePreview Tests
// ============================================================================

describe("getCharacterRangePreview", () => {
  describe("printable ASCII characters", () => {
    it("returns correct preview for printable ASCII range start", () => {
      const preview = getCharacterRangePreview(32, 50);

      // Space (32) and subsequent printable chars
      expect(preview).toContain(" "); // space
      expect(preview).toContain("!"); // 33
      expect(preview).toContain('"'); // 34
    });

    it("returns correct preview for uppercase letters (truncated with ellipsis)", () => {
      const preview = getCharacterRangePreview(65, 90);

      // A-Z is 26 characters, preview is truncated to 20 + "..."
      expect(preview[0]).toBe("A");
      expect(preview).toContain("B");
      expect(preview).toContain("T"); // 20th character from A is T (index 19)
      expect(preview[preview.length - 1]).toBe("..."); // Truncated with ellipsis
      expect(preview).toHaveLength(21); // 20 chars + "..."
    });

    it("returns correct preview for lowercase letters", () => {
      const preview = getCharacterRangePreview(97, 122);

      expect(preview[0]).toBe("a");
      expect(preview).toContain("b");
    });

    it("returns correct preview for digits", () => {
      const preview = getCharacterRangePreview(48, 57);

      expect(preview).toHaveLength(10);
      expect(preview[0]).toBe("0");
      expect(preview[9]).toBe("9");
    });
  });

  describe("control characters", () => {
    it("uses placeholder for control characters (code < 32)", () => {
      const preview = getCharacterRangePreview(0, 10);

      // All should be placeholder characters (middle dot)
      expect(preview.every((char) => char === "\u00B7")).toBe(true);
    });

    it("uses placeholder dot for null character", () => {
      const preview = getCharacterRangePreview(0, 0);

      expect(preview).toHaveLength(1);
      expect(preview[0]).toBe("\u00B7"); // middle dot placeholder
    });

    it("uses placeholder for tab character", () => {
      const preview = getCharacterRangePreview(9, 9);

      expect(preview[0]).toBe("\u00B7");
    });

    it("uses placeholder for newline character", () => {
      const preview = getCharacterRangePreview(10, 10);

      expect(preview[0]).toBe("\u00B7");
    });
  });

  describe("extended ASCII range", () => {
    it("includes extended ASCII characters (code > 126)", () => {
      const preview = getCharacterRangePreview(127, 140);

      // Should include actual characters, not placeholders
      expect(preview.length).toBeGreaterThan(0);
    });

    it("handles high extended ASCII (200-255)", () => {
      const preview = getCharacterRangePreview(200, 210);

      expect(preview.length).toBeGreaterThan(0);
      // Should be actual character codes
      expect(preview[0]).toBe(String.fromCharCode(200));
    });
  });

  describe("preview truncation", () => {
    it("limits preview to 20 characters maximum", () => {
      const preview = getCharacterRangePreview(32, 126);

      // Should be 20 characters + "..."
      expect(preview).toHaveLength(21);
    });

    it("adds ellipsis when range exceeds 20 characters", () => {
      const preview = getCharacterRangePreview(65, 90);

      expect(preview).toContain("...");
      expect(preview[preview.length - 1]).toBe("...");
    });

    it("does not add ellipsis for small ranges", () => {
      const preview = getCharacterRangePreview(65, 70);

      expect(preview).not.toContain("...");
      expect(preview).toHaveLength(6);
    });

    it("returns exactly range size for ranges <= 20", () => {
      const preview = getCharacterRangePreview(65, 84); // 20 characters

      expect(preview).toHaveLength(20);
      expect(preview).not.toContain("...");
    });
  });

  describe("edge cases", () => {
    it("handles single character range", () => {
      const preview = getCharacterRangePreview(65, 65);

      expect(preview).toHaveLength(1);
      expect(preview[0]).toBe("A");
    });

    it("handles empty range (start > end)", () => {
      const preview = getCharacterRangePreview(100, 50);

      expect(preview).toHaveLength(0);
    });

    it("handles full 256 character range", () => {
      const preview = getCharacterRangePreview(0, 255);

      expect(preview).toHaveLength(21); // 20 + "..."
      expect(preview[preview.length - 1]).toBe("...");
    });

    it("returns array of strings", () => {
      const preview = getCharacterRangePreview(65, 70);

      expect(Array.isArray(preview)).toBe(true);
      preview.forEach((item) => {
        expect(typeof item).toBe("string");
      });
    });
  });
});

// ============================================================================
// FontParseController Tests
// ============================================================================

describe("FontParseController", () => {
  describe("initial state", () => {
    it("creates controller in non-cancelled state", () => {
      const controller = new FontParseController();
      expect(controller.isCancelled()).toBe(false);
    });

    it("creates controller in non-active state", () => {
      const controller = new FontParseController();
      expect(controller.isActive()).toBe(false);
    });
  });

  describe("cancel()", () => {
    it("sets cancelled state to true", () => {
      const controller = new FontParseController();

      controller.cancel();

      expect(controller.isCancelled()).toBe(true);
    });

    it("can be called multiple times without error", () => {
      const controller = new FontParseController();

      expect(() => {
        controller.cancel();
        controller.cancel();
        controller.cancel();
      }).not.toThrow();

      expect(controller.isCancelled()).toBe(true);
    });

    it("sets cancelled state immediately", () => {
      const controller = new FontParseController();

      const beforeCancel = controller.isCancelled();
      controller.cancel();
      const afterCancel = controller.isCancelled();

      expect(beforeCancel).toBe(false);
      expect(afterCancel).toBe(true);
    });
  });

  describe("isCancelled()", () => {
    it("returns false initially", () => {
      const controller = new FontParseController();
      expect(controller.isCancelled()).toBe(false);
    });

    it("returns true after cancel() is called", () => {
      const controller = new FontParseController();
      controller.cancel();
      expect(controller.isCancelled()).toBe(true);
    });

    it("can be called multiple times", () => {
      const controller = new FontParseController();

      expect(controller.isCancelled()).toBe(false);
      expect(controller.isCancelled()).toBe(false);

      controller.cancel();

      expect(controller.isCancelled()).toBe(true);
      expect(controller.isCancelled()).toBe(true);
    });
  });

  describe("isActive()", () => {
    it("returns false when no operation is in progress", () => {
      const controller = new FontParseController();
      expect(controller.isActive()).toBe(false);
    });

    it("returns false after cancellation when no operation started", () => {
      const controller = new FontParseController();
      controller.cancel();
      expect(controller.isActive()).toBe(false);
    });
  });

  describe("multiple controllers", () => {
    it("controllers are independent", () => {
      const controller1 = new FontParseController();
      const controller2 = new FontParseController();

      controller1.cancel();

      expect(controller1.isCancelled()).toBe(true);
      expect(controller2.isCancelled()).toBe(false);
    });

    it("cancelling one does not affect others", () => {
      const controllers = [new FontParseController(), new FontParseController(), new FontParseController()];

      controllers[1].cancel();

      expect(controllers[0].isCancelled()).toBe(false);
      expect(controllers[1].isCancelled()).toBe(true);
      expect(controllers[2].isCancelled()).toBe(false);
    });
  });
});

describe("FontParseController with the real worker protocol", () => {
  const options = getDefaultFontImportOptions();
  const fontFile = () => new File([new Uint8Array(16)], "font.ttf", { type: "font/ttf" });

  // The manager keeps a single worker for the module's lifetime, so every test
  // shares the first stub and must wait for ITS OWN parse request to be posted.
  const latestWorker = () => mockWorkers[mockWorkers.length - 1];
  const postedParseRequests = () => {
    const worker = latestWorker();
    return worker ? worker.postMessage.mock.calls.map((call) => call[0]).filter((m) => m?.type === "parse") : [];
  };

  /** Polls with real timers until the condition holds (file reads are async). */
  async function until(condition: () => boolean): Promise<void> {
    for (let i = 0; i < 400 && !condition(); i++) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    expect(condition()).toBe(true);
  }

  async function startParse(controller: FontParseController, onProgress?: (processed: number, total: number) => void) {
    const before = postedParseRequests().length;
    const pending = controller.parse(fontFile(), options, onProgress);
    await until(() => postedParseRequests().length > before);
    return { pending, worker: latestWorker(), request: postedParseRequests()[before] };
  }

  const result = (id: string): WorkerResponse => ({
    type: "result",
    id,
    characters: [],
    fontFamily: "Stub Font",
    importedCount: 0,
    missingCount: 0,
  });

  beforeAll(() => {
    // The controller only uses the worker when these exist; jsdom has neither.
    const g = globalThis as unknown as Record<string, unknown>;
    g.Worker ??= class {};
    g.OffscreenCanvas ??= class {};
  });

  beforeEach(() => {
    jest.useRealTimers();
  });

  it("hands the font bytes and options to the worker and resolves with its result", async () => {
    const controller = new FontParseController();
    const onProgress = jest.fn();

    const { pending, worker, request } = await startParse(controller, onProgress);

    expect(request.options).toEqual(options);
    expect(request.fontData).toBeInstanceOf(ArrayBuffer);
    expect(controller.isActive()).toBe(true);

    worker.emit({ type: "progress", id: request.id, processed: 4, total: 95 });
    expect(onProgress).toHaveBeenCalledWith(4, 95);

    worker.emit(result(request.id));
    await expect(pending).resolves.toEqual({
      characters: [],
      fontFamily: "Stub Font",
      importedCount: 0,
      missingCount: 0,
    });
    expect(controller.isActive()).toBe(false);
  });

  it("cancel() during a worker parse tells the worker and rejects with Cancelled", async () => {
    const controller = new FontParseController();
    const { pending, worker, request } = await startParse(controller);

    controller.cancel();

    expect(worker.postMessage).toHaveBeenLastCalledWith({ type: "cancel", id: request.id });
    await expect(pending).rejects.toThrow("Cancelled");
    expect(controller.isCancelled()).toBe(true);
    expect(controller.isActive()).toBe(false);
  });

  it("parse() clears an earlier cancellation", async () => {
    const controller = new FontParseController();
    controller.cancel();

    const { pending, worker, request } = await startParse(controller);
    expect(controller.isCancelled()).toBe(false);

    worker.emit(result(request.id));
    await expect(pending).resolves.toBeDefined();
  });

  it("is idle again after a parse fails", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const controller = new FontParseController();
    const { pending, worker, request } = await startParse(controller);

    // The worker gives up; the main-thread fallback cannot parse 16 zero bytes either.
    worker.emit({ type: "error", id: request.id, error: "worker exploded" });
    await expect(pending).rejects.toThrow();

    expect(controller.isActive()).toBe(false);
    warn.mockRestore();
  });

  /*
   * A worker that says the font cannot be read has read it. The controller
   * read the same file again on the page's own thread all the same, which
   * for a font built to be slow to refuse froze the page a second time.
   */
  it("does not read a font again on the page's thread once the worker has found it unreadable", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const reads = jest.spyOn(FileReader.prototype, "readAsArrayBuffer");
    const controller = new FontParseController();
    const { pending, worker, request } = await startParse(controller);
    const readsForTheWorker = reads.mock.calls.length;

    worker.emit({ type: "error", id: request.id, error: "This WOFF2 font is damaged and could not be read.", unreadable: true });

    await expect(pending).rejects.toThrow("This WOFF2 font is damaged and could not be read.");
    expect(reads.mock.calls.length).toBe(readsForTheWorker);
    expect(warn).not.toHaveBeenCalled();
    expect(controller.isActive()).toBe(false);
    reads.mockRestore();
    warn.mockRestore();
  });

  it("still falls back to the page's thread when the worker itself fails", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const reads = jest.spyOn(FileReader.prototype, "readAsArrayBuffer");
    const controller = new FontParseController();
    const { pending, worker, request } = await startParse(controller);
    const readsForTheWorker = reads.mock.calls.length;

    worker.emit({ type: "error", id: request.id, error: "worker exploded" });

    await expect(pending).rejects.toThrow("This font file could not be read.");
    expect(reads.mock.calls.length).toBe(readsForTheWorker + 1);
    reads.mockRestore();
    warn.mockRestore();
  });

  it("says once that the worker is switched off when the worker itself errors, and reads on the page's thread", async () => {
    // The handler turned the worker off for the session and said nothing of it.
    // Last in this block: with the worker off, no later test here would be given one.
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const controller = new FontParseController();
    const { pending, worker } = await startParse(controller);

    worker.onerror?.({ message: "script failed to load" } as ErrorEvent);
    await expect(pending).rejects.toThrow();

    // The parse it was doing is warned of too, as any failed worker parse is; this is the line about the worker itself.
    const said = warn.mock.calls.filter(([message]) => /switched off/.test(String(message)));
    expect(said).toEqual([
      ["[character-editor] the font worker failed and is switched off for this session; fonts are read on the page's thread:", "script failed to load"],
    ]);
    warn.mockRestore();
  });
});

// ============================================================================
// Integration Tests
// ============================================================================

describe("font import integration", () => {
  it("default options match Printable ASCII range", () => {
    const options = getDefaultFontImportOptions();
    const printableRange = CHARACTER_RANGE_PRESETS.find((r) => r.name === "Printable ASCII");

    expect(options.startCode).toBe(printableRange!.startCode);
    expect(options.endCode).toBe(printableRange!.endCode);
  });

  it("getCharacterRangePreview works with the ranges the page offers", () => {
    CHARACTER_RANGE_PRESETS.forEach((range) => {
      const preview = getCharacterRangePreview(range.startCode, range.endCode);

      expect(Array.isArray(preview)).toBe(true);
      expect(preview.length).toBeGreaterThan(0);
      expect(preview.length).toBeLessThanOrEqual(21); // max 20 + "..."
    });
  });

  it("supported extensions match validation function", () => {
    const extensions = getSupportedFontExtensions()
      .split(",")
      .map((ext) => ext.trim());

    extensions.forEach((ext) => {
      const filename = `font${ext}`;
      const file = createMockFile(filename, "");
      expect(isValidFontFile(file)).toBe(true);
    });
  });

  it("FontParseController can be created and cancelled without parse operation", () => {
    const controller = new FontParseController();

    expect(controller.isCancelled()).toBe(false);
    expect(controller.isActive()).toBe(false);

    controller.cancel();

    expect(controller.isCancelled()).toBe(true);
    expect(controller.isActive()).toBe(false);
  });
});
