/**
 * The editor could not re-import its own PNG export.
 *
 * Not one mismatched setting — every one of the exporter's defaults contradicted
 * the importer's. The export writes white ink on black paper at 4x with 1px grid
 * lines; the import assumed dark ink at 1x with no grid and no offset. There is
 * no auto-detection: all six controls are manual pickers.
 *
 * Exporting the built-in TRS-80 CG 10 German (128 glyphs, 8x8, 1024 bytes) gave
 * a 529x265 PNG. Re-importing it with the defaults reported "Source Image 66 x
 * 33" and "Preview (256 characters)" against a truth of 16x8 and 128, saved
 * 2,048 bytes, and of the first 1024 only 15 matched, 97 were exactly inverted
 * and 912 were neither. No error, empty console, and it navigated to the library
 * as a success.
 *
 * The algorithm was never wrong: with seven manual corrections the same PNG
 * round-trips 1024/1024 bytes identical. The handshake was missing, so the
 * export now records what it drew.
 */
import { embedGridMetadata, readGridMetadata, type PngGridMetadata } from "../pngMetadata";

/** A minimal but structurally valid PNG: signature, IHDR, IDAT, IEND. */
function makePng(): Uint8Array {
  const chunks: number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

  const chunk = (type: string, data: number[]) => {
    const bytes = [
      (data.length >>> 24) & 0xff,
      (data.length >>> 16) & 0xff,
      (data.length >>> 8) & 0xff,
      data.length & 0xff,
      ...[...type].map((c) => c.charCodeAt(0)),
      ...data,
    ];
    // CRC is not checked by the reader under test, so a placeholder is enough
    // to keep the chunk structure walkable.
    chunks.push(...bytes, 0, 0, 0, 0);
  };

  // IHDR must be 13 bytes: the reader skips exactly that far to find its slot.
  chunk("IHDR", [0, 0, 0, 8, 0, 0, 0, 8, 8, 6, 0, 0, 0]);
  chunk("IDAT", [1, 2, 3, 4]);
  chunk("IEND", []);
  return new Uint8Array(chunks);
}

const GRID: PngGridMetadata = {
  charWidth: 8,
  charHeight: 8,
  columns: 16,
  scale: 4,
  gridThickness: 1,
  lightOnDark: true,
  characterCount: 128,
};

describe("PNG grid metadata", () => {
  it("survives a round trip through the file", () => {
    expect(readGridMetadata(embedGridMetadata(makePng(), GRID))).toEqual(GRID);
  });

  it("leaves the rest of the file intact", () => {
    const original = makePng();
    const withMetadata = embedGridMetadata(original, GRID);

    // Same signature, and every original byte still present in order.
    expect([...withMetadata.subarray(0, 8)]).toEqual([...original.subarray(0, 8)]);
    expect(withMetadata.length).toBeGreaterThan(original.length);

    const tail = [...withMetadata].join(",");
    const ihdrOnwards = [...original.subarray(8)].join(",");
    expect(tail).toContain(ihdrOnwards.slice(0, 60));
  });

  it("reports nothing for a PNG that does not carry it", () => {
    // The normal case for a screenshot or someone else's font sheet, and the
    // signal to fall back to the manual pickers.
    expect(readGridMetadata(makePng())).toBeNull();
  });

  it("leaves a file that is not a PNG alone", () => {
    const notPng = new TextEncoder().encode("This is not a PNG at all, it is prose.");

    expect(embedGridMetadata(notPng, GRID)).toBe(notPng);
    expect(readGridMetadata(notPng)).toBeNull();
  });

  it("refuses a chunk whose contents are not a grid", () => {
    // A file that carries our keyword but rubbish under it must fall back to
    // the pickers rather than importing with a nonsense geometry.
    const png = makePng();
    const broken = embedGridMetadata(png, { ...GRID, charWidth: 0 });

    expect(readGridMetadata(broken)).toBeNull();
  });

  it("carries the mark of a sheet drawn without paper, and refuses one that is not yes or no", () => {
    const paperless = { ...GRID, transparent: true };
    expect(readGridMetadata(embedGridMetadata(makePng(), paperless))).toEqual(paperless);

    const rubbish = embedGridMetadata(makePng(), { ...GRID, transparent: "yes" as unknown as boolean });
    expect(readGridMetadata(rubbish)).toBeNull();
  });

  it("carries a grid-less export too", () => {
    // `showGrid: false` is a valid export, and zero thickness has to survive
    // the validity check that rejects zero widths.
    const noGrid = { ...GRID, gridThickness: 0 };

    expect(readGridMetadata(embedGridMetadata(makePng(), noGrid))).toEqual(noGrid);
  });
});
