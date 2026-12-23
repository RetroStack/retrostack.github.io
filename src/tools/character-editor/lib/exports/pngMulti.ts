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
import { zipOfSetFiles, type SetFile } from "@/tools/character-editor/lib/exports/zipEntries";

/**
 * Export multiple character sets to a combined grid image
 *
 * One sheet of every set's characters, drawn as a sheet of one set is: by
 * `exportToPng`, grid description included. A cell is as large as the largest
 * set's characters, each drawn from its top left. In cells of the first set's
 * size, a taller or wider set lost its rows or columns.
 */
export async function exportToCombinedPng(
  characterSets: CharacterSet[],
  options: PngFormatOptions
): Promise<Blob> {
  const cells = {
    ...characterSets[0].config,
    width: Math.max(...characterSets.map((cs) => cs.config.width)),
    height: Math.max(...characterSets.map((cs) => cs.config.height)),
  };
  return exportToPng(characterSets.flatMap((cs) => cs.characters), cells, options.pngOptions);
}

/**
 * Export multiple character sets to separate PNG files in a ZIP archive
 */
export async function exportToPngZip(
  characterSets: CharacterSet[],
  options: PngFormatOptions
): Promise<Blob> {
  const files: SetFile[] = [];

  for (const cs of characterSets) {
    // Export individual PNG
    files.push({ setName: cs.metadata.name, suffix: ".png", data: await exportToPng(cs.characters, cs.config, options.pngOptions) });
  }

  return zipOfSetFiles(files);
}
