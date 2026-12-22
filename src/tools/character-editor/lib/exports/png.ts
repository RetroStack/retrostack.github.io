/**
 * Character ROM Editor - PNG Export
 *
 * Generates PNG images from character set data.
 *
 * @module lib/character-editor/exports/png
 */

import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { embedGridMetadata } from "@/tools/character-editor/lib/exports/pngMetadata";
import type { PngOptions } from "./types";

/**
 * Generate PNG image as data URL
 * Returns a promise that resolves to a Blob
 */
export async function exportToPng(
  characters: Character[],
  config: CharacterSetConfig,
  options: PngOptions
): Promise<Blob> {
  const { columns, scale, showGrid, gridColor, foregroundColor, backgroundColor, transparent, scanlines, scanlinesIntensity, bloom, bloomIntensity } =
    options;

  const rows = Math.ceil(characters.length / columns);
  const charWidth = config.width;
  const charHeight = config.height;

  // Calculate canvas size
  const gridThickness = showGrid ? 1 : 0;
  const canvasWidth =
    columns * charWidth * scale + (showGrid ? (columns + 1) * gridThickness : 0);
  const canvasHeight =
    rows * charHeight * scale + (showGrid ? (rows + 1) * gridThickness : 0);

  // Create canvas
  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not create canvas context");
  }

  // Fill background
  if (transparent) {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  } else {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }

  // Set up bloom effect if enabled (only for character pixels)
  const hasBloom = bloom && bloomIntensity > 0;
  if (hasBloom) {
    ctx.shadowColor = foregroundColor;
    // Map intensity 0-100 to blur radius 0-2 (scaled by pixel size)
    ctx.shadowBlur = (bloomIntensity / 100) * scale * 2;
  }

  // Draw characters
  for (let i = 0; i < characters.length; i++) {
    const character = characters[i];
    const col = i % columns;
    const row = Math.floor(i / columns);

    const baseX = showGrid
      ? col * (charWidth * scale + gridThickness) + gridThickness
      : col * charWidth * scale;
    const baseY = showGrid
      ? row * (charHeight * scale + gridThickness) + gridThickness
      : row * charHeight * scale;

    // Draw character pixels
    ctx.fillStyle = foregroundColor;
    for (let py = 0; py < charHeight; py++) {
      for (let px = 0; px < charWidth; px++) {
        const isOn = character.pixels[py]?.[px] || false;

        if (isOn) {
          ctx.fillRect(baseX + px * scale, baseY + py * scale, scale, scale);
        } else if (!transparent && !hasBloom) {
          // Only draw background pixels if no bloom (bloom looks better without explicit bg pixels)
          ctx.save();
          ctx.shadowBlur = 0;
          ctx.fillStyle = backgroundColor;
          ctx.fillRect(baseX + px * scale, baseY + py * scale, scale, scale);
          ctx.restore();
          ctx.fillStyle = foregroundColor;
        }
      }
    }
  }

  // Reset bloom before drawing scanlines and grid
  if (hasBloom) {
    ctx.shadowBlur = 0;
  }

  // Draw scanlines overlay if enabled
  if (scanlines && scanlinesIntensity > 0) {
    // Map intensity 0-100 to opacity 0-0.5
    const opacity = (scanlinesIntensity / 100) * 0.5;
    ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;

    if (showGrid) {
      // When grid is shown, draw scanlines per character cell to avoid affecting grid lines
      for (let i = 0; i < characters.length; i++) {
        const col = i % columns;
        const row = Math.floor(i / columns);

        const baseX = col * (charWidth * scale + gridThickness) + gridThickness;
        const baseY = row * (charHeight * scale + gridThickness) + gridThickness;

        const cellW = charWidth * scale;
        const cellH = charHeight * scale;

        // Draw horizontal scanlines within this character cell
        for (let y = 0; y < cellH; y += 2) {
          ctx.fillRect(baseX, baseY + y, cellW, 1);
        }
      }
    } else {
      // No grid - draw scanlines across the entire canvas (full CRT effect)
      for (let y = 0; y < canvasHeight; y += 2) {
        ctx.fillRect(0, y, canvasWidth, 1);
      }
    }
  }

  // Draw grid lines LAST (on top of everything, no bloom)
  if (showGrid) {
    ctx.fillStyle = gridColor;

    // Vertical lines
    for (let col = 0; col <= columns; col++) {
      const x = col * (charWidth * scale + gridThickness);
      ctx.fillRect(x, 0, gridThickness, canvasHeight);
    }

    // Horizontal lines
    for (let row = 0; row <= rows; row++) {
      const y = row * (charHeight * scale + gridThickness);
      ctx.fillRect(0, y, canvasWidth, gridThickness);
    }
  }

  // Convert to blob, and write the grid geometry into it.
  //
  // Without this the importer has to be told the scale, the grid offsets, the
  // ink polarity and the column count by hand — seven settings, none of which
  // it can see — and getting any of them wrong produces a plausible-looking
  // character set rather than an error. See `pngMetadata.ts`.
  return sheetWithGridMetadata(canvas, options, { charWidth, charHeight, gridThickness, characterCount: characters.length });
}

/**
 * The PNG of a drawn sheet, with the grid it was drawn in written into it.
 * A sheet of one set and one of several are both made here, so that either
 * comes back in through the importer without being told how.
 */
export async function sheetWithGridMetadata(
  canvas: HTMLCanvasElement,
  options: Pick<PngOptions, "columns" | "scale" | "foregroundColor" | "backgroundColor" | "transparent">,
  cells: { charWidth: number; charHeight: number; gridThickness: number; characterCount: number },
): Promise<Blob> {
  const { columns, scale, foregroundColor, backgroundColor, transparent } = options;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Failed to create PNG blob"));
      },
      "image/png"
    );
  });

  const withMetadata = embedGridMetadata(new Uint8Array(await blob.arrayBuffer()), {
    charWidth: cells.charWidth,
    charHeight: cells.charHeight,
    columns,
    scale,
    gridThickness: cells.gridThickness,
    // The sheet is drawn with `foregroundColor` ink on `backgroundColor` paper,
    // so this is what the importer's `invert` has to match. A transparent sheet
    // has no paper: a reader that does not know the flag below lays it over
    // white, and that is what its ink is then light or dark against.
    lightOnDark: isLighter(foregroundColor, transparent ? "#ffffff" : backgroundColor),
    characterCount: cells.characterCount,
    ...(transparent ? { transparent: true } : {}),
  });

  // `new Uint8Array(...)` re-wraps into a plain ArrayBuffer, which is what
  // BlobPart wants — the same dance `persistence.downloadBinary` does.
  return new Blob([new Uint8Array(withMetadata)], { type: "image/png" });
}

/** Rough relative luminance, enough to tell ink from paper. */
function isLighter(foreground: string, background: string): boolean {
  return luminance(foreground) >= luminance(background);
}

function luminance(color: string): number {
  const hex = color.replace("#", "");
  if (hex.length !== 6) return 0;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
