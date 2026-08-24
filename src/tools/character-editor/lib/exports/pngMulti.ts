/**
 * Character ROM Editor - Multi-ROM PNG Export
 *
 * Generates PNG images for multiple character sets.
 * Supports combined grid or separate files in a ZIP archive.
 *
 * @module lib/character-editor/exports/pngMulti
 */

import type { CharacterSet } from "@/tools/character-editor/lib/types";
import type { PngFormatOptions } from "./wizardTypes";
import { exportToPng } from "./png";
import JSZip from "jszip";

/**
 * Export multiple character sets to a combined grid image
 */
export async function exportToCombinedPng(
  characterSets: CharacterSet[],
  options: PngFormatOptions
): Promise<Blob> {
  const { pngOptions } = options;
  const {
    columns,
    scale,
    showGrid,
    gridColor,
    foregroundColor,
    backgroundColor,
    transparent,
    scanlines,
    scanlinesIntensity,
    bloom,
    bloomIntensity,
  } = pngOptions;

  // Calculate total characters and layout
  const allCharacters = characterSets.flatMap(cs => cs.characters);

  // Use first character set's config (assumes all have same dimensions)
  const config = characterSets[0].config;
  const charWidth = config.width;
  const charHeight = config.height;

  const rows = Math.ceil(allCharacters.length / columns);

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

  // Set up bloom effect if enabled
  const hasBloom = bloom && bloomIntensity > 0;
  if (hasBloom) {
    ctx.shadowColor = foregroundColor;
    ctx.shadowBlur = (bloomIntensity / 100) * scale * 2;
  }

  // Draw all characters
  for (let i = 0; i < allCharacters.length; i++) {
    const character = allCharacters[i];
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
    const opacity = (scanlinesIntensity / 100) * 0.5;
    ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;

    if (showGrid) {
      // Draw scanlines per character cell
      for (let i = 0; i < allCharacters.length; i++) {
        const col = i % columns;
        const row = Math.floor(i / columns);

        const baseX = col * (charWidth * scale + gridThickness) + gridThickness;
        const baseY = row * (charHeight * scale + gridThickness) + gridThickness;

        const cellW = charWidth * scale;
        const cellH = charHeight * scale;

        for (let y = 0; y < cellH; y += 2) {
          ctx.fillRect(baseX, baseY + y, cellW, 1);
        }
      }
    } else {
      for (let y = 0; y < canvasHeight; y += 2) {
        ctx.fillRect(0, y, canvasWidth, 1);
      }
    }
  }

  // Draw grid lines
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

  // Convert to blob
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Failed to create PNG blob"));
        }
      },
      "image/png"
    );
  });
}

/**
 * Export multiple character sets to separate PNG files in a ZIP archive
 */
export async function exportToPngZip(
  characterSets: CharacterSet[],
  options: PngFormatOptions
): Promise<Blob> {
  const zip = new JSZip();

  for (const cs of characterSets) {
    const safeName = cs.metadata.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

    const filename = `${safeName}.png`;

    // Export individual PNG
    const blob = await exportToPng(cs.characters, cs.config, options.pngOptions);
    zip.file(filename, blob);
  }

  return await zip.generateAsync({ type: "blob" });
}
