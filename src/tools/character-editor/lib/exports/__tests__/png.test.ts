import { exportToPng } from "@/tools/character-editor/lib/exports/png";
import { getDefaultPngOptions } from "@/tools/character-editor/lib/exports/types";
import type { PngOptions } from "@/tools/character-editor/lib/exports/types";
import { readGridMetadata } from "@/tools/character-editor/lib/exports/pngMetadata";
import {
  parseImageToCharacters,
  readImportOptionsFromPng,
} from "@/tools/character-editor/lib/import/imageImport";
import {
  fillRects,
  installCanvas2D,
  lastCanvas,
  minimalPng as minimalPngBytes,
  readPngSize,
  uninstallCanvas2D,
} from "@/core/lib/__tests__/canvasFake";
import type { Character } from "@/core/lib/rom/types";
import { createMockCharacter, createMockConfig } from "@/tools/character-editor/lib/__tests__/testUtils";

/**
 * The PNG character-sheet exporter, and the geometry it hands the importer.
 *
 * jsdom has no 2D context, so this runs against the recording canvas in
 * `src/core/lib/__tests__/canvasFake.ts`. What that lets us assert is the
 * exporter's **drawing program** - the canvas it sized, the rectangles it
 * filled, in what colours and in what order - which is where the layout
 * arithmetic lives. The fake does not rasterise, so nothing here claims to
 * check what the image looks like.
 *
 * The byte-level "export a PNG and re-import it" round trip is not attempted:
 * it is impossible in jsdom (`URL.createObjectURL` does not exist, so
 * `loadImageData` cannot run) and it already exists for real, in Chromium, at
 * `e2e/import-export.spec.ts:219`. What is done instead is the two halves that
 * *are* reachable and are not duplicates: the metadata handshake, and a
 * character round trip through `parseImageToCharacters` on synthetic pixels.
 */

const CONFIG = createMockConfig();

/**
 * A deterministic base: the shipped defaults switch scanlines and bloom on,
 * which add rectangles of their own and would blur every assertion about pixel
 * placement. Each effect has its own describe block below where it is enabled
 * deliberately.
 */
function options(overrides: Partial<PngOptions> = {}): PngOptions {
  return {
    ...getDefaultPngOptions(),
    columns: 4,
    scale: 1,
    showGrid: false,
    scanlines: false,
    bloom: false,
    ...overrides,
  };
}

/** Two characters: one blank, one with a single lit pixel at (0,0). */
function twoCharacters(): Character[] {
  const marked = createMockCharacter(8, 8, "empty");
  marked.pixels[0][0] = true;
  return [marked, createMockCharacter(8, 8, "empty")];
}

async function bytesOf(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

describe("exportToPng - canvas geometry", () => {
  it("sizes the canvas to the grid it is about to draw", async () => {
    // 4 columns of 8px at scale 2 across, one row of 8px at scale 2 down.
    await exportToPng(twoCharacters(), CONFIG, options({ columns: 4, scale: 2 }));
    expect(lastCanvas()).toMatchObject({ width: 4 * 8 * 2, height: 1 * 8 * 2 });
  });

  it("adds a row for every group of `columns` characters", async () => {
    const nine = Array.from({ length: 9 }, () => createMockCharacter(8, 8, "empty"));
    await exportToPng(nine, CONFIG, options({ columns: 4, scale: 1 }));
    // Nine characters over four columns is three rows.
    expect(lastCanvas().height).toBe(3 * 8);
  });

  it("widens the canvas by one pixel per grid line when the grid is shown", async () => {
    await exportToPng(twoCharacters(), CONFIG, options({ columns: 4, scale: 1, showGrid: true }));
    expect(lastCanvas().width).toBe(4 * 8 + 5);
  });

  it("scales the canvas with the scale factor", async () => {
    await exportToPng(twoCharacters(), CONFIG, options({ columns: 2, scale: 4 }));
    expect(lastCanvas().width).toBe(2 * 8 * 4);
  });

  it("reports the same size in the exported bytes as on the canvas", async () => {
    const blob = await exportToPng(twoCharacters(), CONFIG, options({ columns: 2, scale: 3 }));
    const { width, height } = readPngSize(await bytesOf(blob));
    expect({ width, height }).toEqual({ width: lastCanvas().width, height: lastCanvas().height });
  });
});

describe("exportToPng - the background", () => {
  it("paints the whole canvas with the background colour first", async () => {
    await exportToPng(twoCharacters(), CONFIG, options({ backgroundColor: "#123456" }));
    const [first] = fillRects(lastCanvas().context);
    expect(first).toMatchObject({ args: [0, 0, 32, 8], fillStyle: "#123456" });
  });

  it("clears rather than fills when the background is transparent", async () => {
    await exportToPng(twoCharacters(), CONFIG, options({ transparent: true }));
    expect(lastCanvas().context.ops[0].op).toBe("clearRect");
  });

  it("draws no background pixels behind unlit cells when transparent", async () => {
    await exportToPng(twoCharacters(), CONFIG, options({ transparent: true }));
    const rects = fillRects(lastCanvas().context);
    // Only the one lit pixel is painted.
    expect(rects).toHaveLength(1);
  });
});

describe("exportToPng - drawing the characters", () => {
  it("paints a rectangle per lit pixel in the foreground colour", async () => {
    await exportToPng(twoCharacters(), CONFIG, options({ foregroundColor: "#00ff00", transparent: true }));
    expect(fillRects(lastCanvas().context)).toEqual([
      expect.objectContaining({ args: [0, 0, 1, 1], fillStyle: "#00ff00" }),
    ]);
  });

  it("places each character in its own grid cell", async () => {
    const marked = createMockCharacter(8, 8, "empty");
    marked.pixels[0][0] = true;
    const blank = createMockCharacter(8, 8, "empty");
    await exportToPng([blank, marked], CONFIG, options({ columns: 4, scale: 1, transparent: true }));
    // The second character starts one character-width to the right.
    expect(fillRects(lastCanvas().context)[0].args).toEqual([8, 0, 1, 1]);
  });

  it("wraps onto the next row past the column count", async () => {
    const marked = createMockCharacter(8, 8, "empty");
    marked.pixels[0][0] = true;
    const blank = createMockCharacter(8, 8, "empty");
    await exportToPng(
      [blank, blank, marked],
      CONFIG,
      options({ columns: 2, scale: 1, transparent: true })
    );
    // Third character: column 0 of row 1.
    expect(fillRects(lastCanvas().context)[0].args).toEqual([0, 8, 1, 1]);
  });

  it("scales each pixel into a block of the scale's size", async () => {
    await exportToPng(twoCharacters(), CONFIG, options({ scale: 3, transparent: true }));
    expect(fillRects(lastCanvas().context)[0].args).toEqual([0, 0, 3, 3]);
  });

  it("paints unlit pixels in the background colour when not transparent", async () => {
    await exportToPng(twoCharacters(), CONFIG, options({ transparent: false, backgroundColor: "#222222" }));
    const rects = fillRects(lastCanvas().context);
    // One page fill, plus one rect per pixel of both characters.
    expect(rects.length).toBe(1 + 2 * 64);
  });
});

describe("exportToPng - the CRT effects", () => {
  it("sets a shadow when bloom is on, and clears it before the grid", async () => {
    await exportToPng(
      twoCharacters(),
      CONFIG,
      options({ bloom: true, bloomIntensity: 50, showGrid: true })
    );
    expect(lastCanvas().context.shadowBlur).toBe(0);
  });

  it("skips the per-pixel background when bloom is on, which would dull it", async () => {
    const withBloom = await exportToPng(
      twoCharacters(),
      CONFIG,
      options({ bloom: true, bloomIntensity: 50, transparent: false })
    );
    const bloomRects = fillRects(lastCanvas().context).length;
    uninstallCanvas2D();
    installCanvas2D();
    await exportToPng(twoCharacters(), CONFIG, options({ bloom: false, transparent: false }));
    expect(bloomRects).toBeLessThan(fillRects(lastCanvas().context).length);
    expect(withBloom).toBeInstanceOf(Blob);
  });

  it("draws no bloom shadow when the intensity is zero", async () => {
    await exportToPng(twoCharacters(), CONFIG, options({ bloom: true, bloomIntensity: 0 }));
    expect(lastCanvas().context.shadowBlur).toBe(0);
  });

  it("overlays translucent scanlines every other row", async () => {
    await exportToPng(
      twoCharacters(),
      CONFIG,
      options({ scanlines: true, scanlinesIntensity: 100, transparent: true })
    );
    const scanRects = fillRects(lastCanvas().context).filter((op) =>
      op.fillStyle.startsWith("rgba(0, 0, 0,")
    );
    // An 8px-tall canvas takes four scanlines at every second row.
    expect(scanRects).toHaveLength(4);
  });

  it("draws no scanlines at zero intensity", async () => {
    await exportToPng(
      twoCharacters(),
      CONFIG,
      options({ scanlines: true, scanlinesIntensity: 0, transparent: true })
    );
    expect(
      fillRects(lastCanvas().context).filter((op) => op.fillStyle.startsWith("rgba"))
    ).toHaveLength(0);
  });
});

describe("exportToPng - the grid", () => {
  it("draws the grid lines last, on top of everything else", async () => {
    // Otherwise the scanline overlay tints them and the sheet looks dirty.
    await exportToPng(
      twoCharacters(),
      CONFIG,
      options({ showGrid: true, gridColor: "#ff00ff", scanlines: true, scanlinesIntensity: 50 })
    );
    const rects = fillRects(lastCanvas().context);
    const lastGrid = rects.map((op) => op.fillStyle).lastIndexOf("#ff00ff");
    const lastScan = rects.map((op) => op.fillStyle.startsWith("rgba")).lastIndexOf(true);
    expect(lastGrid).toBeGreaterThan(lastScan);
  });

  it("draws one line per column boundary and one per row boundary", async () => {
    await exportToPng(
      twoCharacters(),
      CONFIG,
      options({ columns: 4, showGrid: true, gridColor: "#ff00ff", transparent: true })
    );
    const gridRects = fillRects(lastCanvas().context).filter((op) => op.fillStyle === "#ff00ff");
    // Five verticals for four columns, two horizontals for one row.
    expect(gridRects).toHaveLength(5 + 2);
  });

  it("draws no grid when it is switched off", async () => {
    await exportToPng(
      twoCharacters(),
      CONFIG,
      options({ showGrid: false, gridColor: "#ff00ff", transparent: true })
    );
    expect(
      fillRects(lastCanvas().context).filter((op) => op.fillStyle === "#ff00ff")
    ).toHaveLength(0);
  });
});

describe("exportToPng - the geometry handed to the importer", () => {
  it("writes the grid metadata into the exported bytes", async () => {
    // Without this the importer must be told the scale, the offsets, the ink
    // polarity and the column count by hand - seven settings it cannot see,
    // and getting any wrong produces a plausible character set, not an error.
    const blob = await exportToPng(
      twoCharacters(),
      CONFIG,
      options({ columns: 4, scale: 2, showGrid: true })
    );
    expect(readGridMetadata(await bytesOf(blob))).toEqual({
      charWidth: 8,
      charHeight: 8,
      columns: 4,
      scale: 2,
      gridThickness: 1,
      lightOnDark: true,
      characterCount: 2,
    });
  });

  it("records a grid thickness of zero when no grid was drawn", async () => {
    const blob = await exportToPng(twoCharacters(), CONFIG, options({ showGrid: false }));
    expect(readGridMetadata(await bytesOf(blob))?.gridThickness).toBe(0);
  });

  it("records light-on-dark from the actual colours, not from a flag", async () => {
    const dark = await exportToPng(
      twoCharacters(),
      CONFIG,
      options({ foregroundColor: "#ffffff", backgroundColor: "#000000" })
    );
    expect(readGridMetadata(await bytesOf(dark))?.lightOnDark).toBe(true);

    const light = await exportToPng(
      twoCharacters(),
      CONFIG,
      options({ foregroundColor: "#000000", backgroundColor: "#ffffff" })
    );
    expect(readGridMetadata(await bytesOf(light))?.lightOnDark).toBe(false);
  });

  it("marks a sheet drawn without paper, and says nothing of it otherwise", async () => {
    const withPaper = await exportToPng(twoCharacters(), CONFIG, options({ transparent: false }));
    expect(readGridMetadata(await bytesOf(withPaper))).not.toHaveProperty("transparent");

    const paperless = await exportToPng(twoCharacters(), CONFIG, options({ transparent: true }));
    expect(readGridMetadata(await bytesOf(paperless))?.transparent).toBe(true);
  });

  it("calls a paperless sheet's ink light or dark against white, which a reader lays it over, and not against a background it does not have", async () => {
    // Dark grey on a black that is never drawn: lighter than the setting, and dark on the page.
    const grey = await exportToPng(twoCharacters(), CONFIG, options({ transparent: true, foregroundColor: "#202020", backgroundColor: "#000000" }));
    expect(readGridMetadata(await bytesOf(grey))?.lightOnDark).toBe(false);

    // With its paper drawn the same pair is light on dark, as it was.
    const drawn = await exportToPng(twoCharacters(), CONFIG, options({ transparent: false, foregroundColor: "#202020", backgroundColor: "#000000" }));
    expect(readGridMetadata(await bytesOf(drawn))?.lightOnDark).toBe(true);
  });

  it("records the character count, so a partial last row can be trimmed", async () => {
    const five = Array.from({ length: 5 }, () => createMockCharacter(8, 8, "empty"));
    const blob = await exportToPng(five, CONFIG, options({ columns: 4 }));
    expect(readGridMetadata(await bytesOf(blob))?.characterCount).toBe(5);
  });

  it("returns a PNG blob", async () => {
    const blob = await exportToPng(twoCharacters(), CONFIG, options());
    expect(blob.type).toBe("image/png");
  });

  it("produces bytes the metadata writer recognises as a PNG", async () => {
    // This is what makes every metadata assertion above meaningful rather than
    // vacuous. `embedGridMetadata` opens with `if (!isPng(png)) return png`, so
    // if the canvas fake emitted arbitrary stub bytes it would write nothing,
    // `readGridMetadata` would return null, and the tests would still pass by
    // asserting on an absence. The check belongs here rather than in the
    // fake's own suite, because `src/core/` may not import from `src/tools/`.
    const blob = await exportToPng(twoCharacters(), CONFIG, options());
    const bytes = await bytesOf(blob);
    const plain = minimalPngBytes(1, 1);
    expect(bytes.length).toBeGreaterThan(plain.length);
    expect(readGridMetadata(bytes)).not.toBeNull();
  });

  it("reads nothing back from a PNG the exporter did not write", () => {
    expect(readGridMetadata(minimalPngBytes(8, 8))).toBeNull();
  });
});

describe("the character round trip, without the codec", () => {
  it("reads back the characters the exporter drew", async () => {
    // The byte-level round trip needs a real PNG encoder and decoder and lives
    // in Playwright. This covers the half that is reachable here and is the
    // part that actually carries the risk: the exporter's pixel placement and
    // the importer's reading of it agreeing on the same grid.
    const source = [
      patterned([[0, 0], [1, 1], [2, 2]]),
      patterned([[7, 7], [0, 7]]),
    ];
    // Not transparent: a real sheet paints its background, and replaying both
    // ink and paper is what makes the importer's threshold meaningful.
    const opts = options({
      columns: 2,
      scale: 1,
      showGrid: false,
      transparent: false,
      foregroundColor: "#ffffff",
      backgroundColor: "#000000",
    });

    const blob = await exportToPng(source, CONFIG, opts);

    // The importer derives all seven settings from the embedded chunk. Going
    // through that rather than hand-building the options is the point: it is
    // the path a user takes when they re-open their own export.
    const file = new File([new Uint8Array(await bytesOf(blob))], "sheet.png", { type: "image/png" });
    const derived = (await readImportOptionsFromPng(file))!;
    expect(derived).toMatchObject({ charWidth: 8, charHeight: 8, pixelWidth: 1 });

    // Replay what the exporter drew into a synthetic image of the same size,
    // standing in for the codec that jsdom cannot run.
    const image = imageFromDrawing(lastCanvas().width, lastCanvas().height);
    const { characters } = parseImageToCharacters(image, derived);

    expect(characters).toHaveLength(2);
    expect(characters[0].pixels[0][0]).toBe(true);
    expect(characters[0].pixels[1][1]).toBe(true);
    expect(characters[0].pixels[2][2]).toBe(true);
    expect(characters[0].pixels[3][3]).toBe(false);
    expect(characters[1].pixels[7][7]).toBe(true);
    expect(characters[1].pixels[0][7]).toBe(true);
  });

  it("derives nothing from a PNG the exporter did not write", async () => {
    const plain = new File([new Uint8Array(minimalPngBytes(16, 8))], "other.png", {
      type: "image/png",
    });
    expect(await readImportOptionsFromPng(plain)).toBeNull();
  });
});

/** A character with exactly the listed `[row, col]` pixels lit. */
function patterned(points: Array<[number, number]>): Character {
  const character = createMockCharacter(8, 8, "empty");
  for (const [row, col] of points) character.pixels[row][col] = true;
  return character;
}

/**
 * Replays the rectangles the exporter just filled into an ImageData, honouring
 * each one's colour. This stands in for the PNG codec, which jsdom cannot run;
 * everything either side of it - the exporter's placement and the importer's
 * reading - is the real code.
 */
function imageFromDrawing(width: number, height: number): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const op of fillRects(lastCanvas().context)) {
    const [x, y, w, h] = op.args;
    const [r, g, b] = parseHex(op.fillStyle);
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        const index = (py * width + px) * 4;
        data[index] = r;
        data[index + 1] = g;
        data[index + 2] = b;
        data[index + 3] = 255;
      }
    }
  }
  return { data, width, height, colorSpace: "srgb" } as ImageData;
}

function parseHex(color: string): [number, number, number] {
  const hex = color.replace("#", "");
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}
