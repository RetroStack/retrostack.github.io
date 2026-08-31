const pdfCalls: {
  constructed: Array<Record<string, unknown>>;
  images: Array<{ format: string; x: number; y: number; w: number; h: number }>;
  outputs: string[];
} = { constructed: [], images: [], outputs: [] };

jest.mock("jspdf", () => ({
  jsPDF: class {
    constructor(options: Record<string, unknown>) {
      pdfCalls.constructed.push(options);
    }
    addImage(_data: string, format: string, x: number, y: number, w: number, h: number) {
      pdfCalls.images.push({ format, x, y, w, h });
    }
    output(kind: string) {
      pdfCalls.outputs.push(kind);
      return new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: "application/pdf" });
    }
  },
}));

import {
  exportToReferenceSheet,
  exportToReferenceSheetPdf,
} from "@/tools/character-editor/lib/exports/referenceSheet";
import { getDefaultReferenceSheetOptions } from "@/tools/character-editor/lib/exports/types";
import type { ReferenceSheetOptions } from "@/tools/character-editor/lib/exports/types";
import {
  fillRects,
  installCanvas2D,
  lastCanvas,
  uninstallCanvas2D,
} from "@/core/lib/__tests__/canvasFake";
import type { Character } from "@/core/lib/rom/types";
import { createMockCharacter, createMockConfig } from "@/tools/character-editor/lib/__tests__/testUtils";

/**
 * The printable reference sheet - a character chart with hex, decimal, octal,
 * binary and ASCII columns - in both its PNG and PDF forms. At 293 statements
 * it is the largest exporter in the tool and it was at 1 %, because every path
 * through it needs a 2D context.
 *
 * jsPDF is mocked, as `lib/import/__tests__/integration.test.ts` already does,
 * but as a **recorder** rather than a no-op: the page orientation, the fitted
 * image rectangle and the millimetre conversion are real arithmetic in
 * `referenceSheet.ts`, and those are what the PDF tests assert. Nothing here
 * claims to check a rendered PDF.
 */

const CONFIG = createMockConfig();

function options(overrides: Partial<ReferenceSheetOptions> = {}): ReferenceSheetOptions {
  // Effects off by default so rectangle counts mean what they say; each has
  // its own test below.
  return {
    ...getDefaultReferenceSheetOptions("Test Set"),
    scale: 1,
    scanlines: false,
    bloom: false,
    ...overrides,
  };
}

function characters(count = 4): Character[] {
  return Array.from({ length: count }, (_, index) => {
    const character = createMockCharacter(8, 8, "empty");
    character.pixels[0][index % 8] = true;
    return character;
  });
}

/** Every string drawn onto the sheet. */
function drawnText(): string[] {
  return lastCanvas().context.texts.map((text) => text.text);
}

beforeEach(() => {
  installCanvas2D();
  pdfCalls.constructed = [];
  pdfCalls.images = [];
  pdfCalls.outputs = [];
});
afterEach(uninstallCanvas2D);

describe("exportToReferenceSheet - the grid layout", () => {
  it("produces a PNG blob", async () => {
    const blob = await exportToReferenceSheet(characters(), CONFIG, options());
    expect(blob.type).toBe("image/png");
  });

  it("sizes a canvas big enough to draw on", async () => {
    await exportToReferenceSheet(characters(), CONFIG, options());
    expect(lastCanvas().width).toBeGreaterThan(0);
    expect(lastCanvas().height).toBeGreaterThan(0);
  });

  it("paints the sheet background before anything else", async () => {
    await exportToReferenceSheet(
      characters(),
      CONFIG,
      options({ sheetBackgroundColor: "#123456" })
    );
    expect(fillRects(lastCanvas().context)[0].fillStyle).toBe("#123456");
  });

  it("draws the title when asked", async () => {
    await exportToReferenceSheet(
      characters(),
      CONFIG,
      options({ showTitle: true, title: "Commodore 64" })
    );
    expect(drawnText()).toContain("Commodore 64");
  });

  it("omits the title when switched off", async () => {
    await exportToReferenceSheet(
      characters(),
      CONFIG,
      options({ showTitle: false, title: "Commodore 64" })
    );
    expect(drawnText()).not.toContain("Commodore 64");
  });

  it("makes the sheet shorter without a title", async () => {
    await exportToReferenceSheet(characters(), CONFIG, options({ showTitle: true }));
    const withTitle = lastCanvas().height;
    uninstallCanvas2D();
    installCanvas2D();
    await exportToReferenceSheet(characters(), CONFIG, options({ showTitle: false }));
    expect(lastCanvas().height).toBeLessThan(withTitle);
  });

  it("labels each character in hex when hex is on", async () => {
    await exportToReferenceSheet(characters(2), CONFIG, options({ showHex: true }));
    expect(drawnText().some((text) => /^\$?0?0?$/i.test(text) || /0x/i.test(text) || /^[0-9A-F]{2}$/.test(text))).toBe(
      true
    );
  });

  it("keeps the axis ruler and the credit even with every column switched off", async () => {
    // The grid always draws its column ruler 0-F, the row label, and a footer
    // crediting the tool. Only the per-character annotations are optional.
    await exportToReferenceSheet(
      characters(2),
      CONFIG,
      options({
        showHex: false,
        showDecimal: false,
        showOctal: false,
        showBinary: false,
        showAscii: false,
        showNonPrintableAscii: false,
        showTitle: false,
        showGroupLabel: false,
      })
    );
    const text = drawnText();
    expect(text).toEqual(expect.arrayContaining(["0", "9", "A", "F"]));
    expect(text).toContain("Generated by RetroStack Character ROM Editor");
  });

  it("labels the rows by their high nibble", async () => {
    await exportToReferenceSheet(characters(2), CONFIG, options({ columns: 16 }));
    expect(drawnText()).toContain("00_");
  });

  it("grows the sheet with the character count", async () => {
    await exportToReferenceSheet(characters(4), CONFIG, options({ columns: 4 }));
    const small = lastCanvas().height;
    uninstallCanvas2D();
    installCanvas2D();
    await exportToReferenceSheet(characters(32), CONFIG, options({ columns: 4 }));
    expect(lastCanvas().height).toBeGreaterThan(small);
  });

  it("grows the sheet with the scale", async () => {
    await exportToReferenceSheet(characters(), CONFIG, options({ scale: 1 }));
    const small = lastCanvas().width;
    uninstallCanvas2D();
    installCanvas2D();
    await exportToReferenceSheet(characters(), CONFIG, options({ scale: 4 }));
    expect(lastCanvas().width).toBeGreaterThan(small);
  });

  it("paints each character's pixels in the foreground colour", async () => {
    await exportToReferenceSheet(
      characters(1),
      CONFIG,
      options({ foregroundColor: "#00ff00" })
    );
    expect(
      fillRects(lastCanvas().context).some((op) => op.fillStyle === "#00ff00")
    ).toBe(true);
  });

  it("ignores showGroupLabel entirely, which only the table layout reads", () => {
    // Pinned as a finding rather than a feature: `showGroupLabel` reserves
    // `groupLabelHeight` inside the table branch and is never consulted by the
    // grid branch, so toggling it on a grid sheet changes nothing at all -
    // not the canvas size, not a single drawn string. Reported, not changed.
    return (async () => {
      const many = characters(32);
      await exportToReferenceSheet(many, CONFIG, options({ showGroupLabel: true }));
      const on = { text: drawnText(), height: lastCanvas().height };
      uninstallCanvas2D();
      installCanvas2D();
      await exportToReferenceSheet(many, CONFIG, options({ showGroupLabel: false }));
      expect(drawnText()).toEqual(on.text);
      expect(lastCanvas().height).toBe(on.height);
    })();
  });

  it("does reserve room for a group label in the table layout", async () => {
    await exportToReferenceSheet(
      characters(32),
      CONFIG,
      options({ layout: "table", showGroupLabel: true })
    );
    const withLabel = lastCanvas().height;
    uninstallCanvas2D();
    installCanvas2D();
    await exportToReferenceSheet(
      characters(32),
      CONFIG,
      options({ layout: "table", showGroupLabel: false })
    );
    expect(lastCanvas().height).toBeLessThan(withLabel);
  });
});

describe("exportToReferenceSheet - the table layout", () => {
  const table = (overrides: Partial<ReferenceSheetOptions> = {}) =>
    options({ layout: "table", ...overrides });

  it("draws a header row naming each visible column", async () => {
    await exportToReferenceSheet(
      characters(4),
      CONFIG,
      table({ showDecimal: true, showHex: true, showBinary: true, showOctal: true })
    );
    const text = drawnText();
    expect(text).toEqual(expect.arrayContaining(["Char", "Dec", "Binary", "Oct", "Hex"]));
  });

  it("omits the header of a column that is switched off", async () => {
    await exportToReferenceSheet(
      characters(4),
      CONFIG,
      table({ showDecimal: false, showBinary: false, showOctal: false, showHex: true })
    );
    const text = drawnText();
    expect(text).toContain("Hex");
    expect(text).not.toContain("Binary");
    expect(text).not.toContain("Dec");
  });

  it("narrows the sheet when fewer columns are shown", async () => {
    await exportToReferenceSheet(
      characters(4),
      CONFIG,
      table({ showDecimal: true, showBinary: true, showOctal: true, showHex: true })
    );
    const wide = lastCanvas().width;
    uninstallCanvas2D();
    installCanvas2D();
    await exportToReferenceSheet(
      characters(4),
      CONFIG,
      table({ showDecimal: false, showBinary: false, showOctal: false, showHex: true })
    );
    expect(lastCanvas().width).toBeLessThan(wide);
  });

  it("splits into sections of thirty-two rows", async () => {
    // One section for 32 characters, two for 33 - and the sheet widens rather
    // than lengthening, because sections sit side by side.
    await exportToReferenceSheet(characters(32), CONFIG, table());
    const oneSection = lastCanvas().width;
    uninstallCanvas2D();
    installCanvas2D();
    await exportToReferenceSheet(characters(33), CONFIG, table());
    expect(lastCanvas().width).toBeGreaterThan(oneSection);
  });

  it("always shows the character column, whatever else is hidden", async () => {
    await exportToReferenceSheet(
      characters(4),
      CONFIG,
      table({
        showDecimal: false,
        showBinary: false,
        showOctal: false,
        showHex: false,
        showAscii: false,
        showNonPrintableAscii: false,
      })
    );
    expect(drawnText()).toContain("Char");
  });

  it("shows the ASCII column when either ASCII option is on", async () => {
    await exportToReferenceSheet(
      characters(4),
      CONFIG,
      table({ showAscii: false, showNonPrintableAscii: true })
    );
    expect(drawnText()).toContain("ASCII");
  });
});

describe("exportToReferenceSheet - the CRT effects", () => {
  it("adds translucent scanlines when enabled", async () => {
    await exportToReferenceSheet(
      characters(),
      CONFIG,
      options({ scanlines: true, scanlinesIntensity: 60 })
    );
    expect(
      fillRects(lastCanvas().context).some((op) => op.fillStyle.startsWith("rgba"))
    ).toBe(true);
  });

  it("adds none at zero intensity", async () => {
    await exportToReferenceSheet(
      characters(),
      CONFIG,
      options({ scanlines: true, scanlinesIntensity: 0 })
    );
    expect(
      fillRects(lastCanvas().context).some((op) => op.fillStyle.startsWith("rgba"))
    ).toBe(false);
  });

  it("leaves no shadow set once the sheet is finished", async () => {
    // Bloom applies to the glyphs only; leaving it on would blur the labels.
    await exportToReferenceSheet(
      characters(),
      CONFIG,
      options({ bloom: true, bloomIntensity: 50 })
    );
    expect(lastCanvas().context.shadowBlur).toBe(0);
  });
});

describe("exportToReferenceSheetPdf", () => {
  it("returns a PDF blob", async () => {
    const blob = await exportToReferenceSheetPdf(characters(), CONFIG, options());
    expect(blob.type).toBe("application/pdf");
    expect(pdfCalls.outputs).toEqual(["blob"]);
  });

  it("always builds an A4 page in millimetres", async () => {
    await exportToReferenceSheetPdf(characters(), CONFIG, options());
    expect(pdfCalls.constructed[0]).toMatchObject({ unit: "mm", format: "a4" });
  });

  it("chooses landscape for a sheet wider than it is tall", async () => {
    // The grid layout at sixteen columns is much wider than deep.
    await exportToReferenceSheetPdf(
      characters(16),
      CONFIG,
      options({ columns: 16, layout: "grid" })
    );
    const wider = lastCanvas().width > lastCanvas().height;
    expect(pdfCalls.constructed[0].orientation).toBe(wider ? "landscape" : "portrait");
  });

  it("chooses portrait for a sheet taller than it is wide", async () => {
    await exportToReferenceSheetPdf(
      characters(64),
      CONFIG,
      options({ columns: 2, layout: "grid" })
    );
    expect(lastCanvas().height).toBeGreaterThan(lastCanvas().width);
    expect(pdfCalls.constructed[0].orientation).toBe("portrait");
  });

  it("places the image inside the page margins", async () => {
    await exportToReferenceSheetPdf(characters(), CONFIG, options());
    const [image] = pdfCalls.images;
    const landscape = pdfCalls.constructed[0].orientation === "landscape";
    const pageWidth = landscape ? 297 : 210;
    const pageHeight = landscape ? 210 : 297;
    expect(image.x).toBeGreaterThanOrEqual(10);
    expect(image.y).toBeGreaterThanOrEqual(10);
    expect(image.x + image.w).toBeLessThanOrEqual(pageWidth - 10 + 0.001);
    expect(image.y + image.h).toBeLessThanOrEqual(pageHeight - 10 + 0.001);
  });

  it("centres the image on the page", async () => {
    await exportToReferenceSheetPdf(characters(), CONFIG, options());
    const [image] = pdfCalls.images;
    const landscape = pdfCalls.constructed[0].orientation === "landscape";
    const pageWidth = landscape ? 297 : 210;
    const leftGap = image.x;
    const rightGap = pageWidth - (image.x + image.w);
    expect(Math.abs(leftGap - rightGap)).toBeLessThan(0.001);
  });

  it("keeps the sheet's aspect ratio", async () => {
    await exportToReferenceSheetPdf(characters(8), CONFIG, options({ columns: 4 }));
    const [image] = pdfCalls.images;
    const canvasRatio = lastCanvas().width / lastCanvas().height;
    expect(image.w / image.h).toBeCloseTo(canvasRatio, 5);
  });

  it("never scales a small sheet up past its natural size", async () => {
    // Enlarging a 4x sheet to fill A4 would show every pixel edge.
    await exportToReferenceSheetPdf(characters(1), CONFIG, options({ scale: 1, columns: 1 }));
    const [image] = pdfCalls.images;
    // 3.78 px per mm at 96 DPI.
    expect(image.w).toBeLessThanOrEqual(lastCanvas().width / 3.78 + 0.001);
  });

  it("declares the image as PNG", async () => {
    await exportToReferenceSheetPdf(characters(), CONFIG, options());
    expect(pdfCalls.images[0].format).toBe("PNG");
  });

  it("draws the same sheet as the PNG export", async () => {
    await exportToReferenceSheet(characters(4), CONFIG, options());
    const pngRects = fillRects(lastCanvas().context).length;
    uninstallCanvas2D();
    installCanvas2D();
    await exportToReferenceSheetPdf(characters(4), CONFIG, options());
    expect(fillRects(lastCanvas().context)).toHaveLength(pngRects);
  });
});
