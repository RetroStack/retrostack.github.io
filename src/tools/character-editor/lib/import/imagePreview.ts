/**
 * Showing the image importer's sheet and its result: the sheet as the options
 * turn it, and the scale the result is previewed at.
 *
 * @module tools/character-editor/lib/import/imagePreview
 */
import { rotateImageData, type ImageParseResult } from "@/tools/character-editor/lib/import/imageImport";

/** The sheet as it is shown, and an address to show it by. */
export interface ShownSheet {
  imageData: ImageData | null;
  url: string | null;
}

/**
 * The sheet turned by `rotation` degrees, with a data URL of the turned image.
 * Unturned, or where there is no canvas to draw it on, it is the file as it
 * came, at `url`.
 */
export function rotatedPreview(imageData: ImageData | null, rotation: number, url: string | null): ShownSheet {
  if (!imageData || rotation === 0) return { imageData, url };

  const rotated = rotateImageData(imageData, rotation);
  const canvas = document.createElement("canvas");
  canvas.width = rotated.width;
  canvas.height = rotated.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { imageData, url };

  ctx.putImageData(rotated, 0, 0);
  return { imageData: rotated, url: canvas.toDataURL() };
}

/** The room kept clear around the preview inside its box, in pixels. */
const PREVIEW_PADDING = 16;

/**
 * The whole scale, from one to four, at which the parsed grid fits the box it
 * is previewed in, and the room it has there. A box not yet measured is taken
 * to be 400 by 500; with nothing parsed the scale is two.
 */
export function previewFit(
  box: { width: number; height: number },
  result: Pick<ImageParseResult, "characters" | "columns" | "rows"> | null,
  charWidth: number,
  charHeight: number,
): { scale: number; maxWidth: number; maxHeight: number } {
  const maxWidth = (box.width || 400) - PREVIEW_PADDING;
  const maxHeight = (box.height || 500) - PREVIEW_PADDING;

  if (!result || result.characters.length === 0) return { scale: 2, maxWidth, maxHeight };

  const fits = Math.min(maxWidth / (result.columns * charWidth), maxHeight / (result.rows * charHeight));
  return { scale: Math.max(1, Math.min(4, Math.floor(fits))), maxWidth, maxHeight };
}
