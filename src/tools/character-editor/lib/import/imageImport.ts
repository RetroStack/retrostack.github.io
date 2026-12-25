/**
 * Image Import Utilities
 *
 * Functions for importing character sets from PNG/image files
 */

import { NO_CANVAS } from "@/tools/character-editor/lib/messages";
import { Character } from "@/tools/character-editor/lib/types";
import { readGridMetadata, type PngGridMetadata } from "@/tools/character-editor/lib/export/pngMetadata";
import { loadImage } from "@/core/lib/canvas";

/**
 * Reading order for character extraction
 */
export type ReadingOrder =
  | "ltr-ttb" // Left to right, top to bottom (default)
  | "rtl-ttb" // Right to left, top to bottom
  | "ltr-btt" // Left to right, bottom to top
  | "rtl-btt" // Right to left, bottom to top
  | "ttb-ltr" // Top to bottom, left to right
  | "ttb-rtl" // Top to bottom, right to left
  | "btt-ltr" // Bottom to top, left to right
  | "btt-rtl"; // Bottom to top, right to left

/** Which way a reading order runs: along the rows or down the columns, and from which corner. */
function readingDirections(readingOrder: ReadingOrder) {
  return {
    rowMajor: readingOrder.startsWith("ltr") || readingOrder.startsWith("rtl"),
    leftToRight: readingOrder.includes("ltr"),
    topToBottom: readingOrder.includes("ttb"),
  };
}

/** The place in the reading of the cell at `row`, `col` of a grid of `rows` by `columns`. */
export function gridIndexFor(readingOrder: ReadingOrder, row: number, col: number, rows: number, columns: number): number {
  const { rowMajor, leftToRight, topToBottom } = readingDirections(readingOrder);
  const readRow = topToBottom ? row : rows - 1 - row;
  const readCol = leftToRight ? col : columns - 1 - col;
  return rowMajor ? readRow * columns + readCol : readCol * rows + readRow;
}

/** The cell that is read at `index`: what `gridIndexFor` undoes. */
export function gridCellAt(readingOrder: ReadingOrder, index: number, rows: number, columns: number): { row: number; col: number } {
  const { rowMajor, leftToRight, topToBottom } = readingDirections(readingOrder);
  const readRow = rowMajor ? Math.floor(index / columns) : index % rows;
  const readCol = rowMajor ? index % columns : Math.floor(index / rows);
  return { row: topToBottom ? readRow : rows - 1 - readRow, col: leftToRight ? readCol : columns - 1 - readCol };
}

/**
 * Options for importing from an image
 */
export interface ImageImportOptions {
  /** Character width in pixels */
  charWidth: number;
  /** Character height in pixels */
  charHeight: number;
  /** Grid offset X (starting position) */
  offsetX: number;
  /** Grid offset Y (starting position) */
  offsetY: number;
  /** Horizontal gap between characters in pixels */
  gapX: number;
  /** Vertical gap between characters in pixels */
  gapY: number;
  /** Force a specific number of columns (0 = auto-detect) */
  forceColumns: number;
  /** Force a specific number of rows (0 = auto-detect) */
  forceRows: number;
  /** Threshold for black/white conversion (0-255) */
  threshold: number;
  /** Whether to invert colors (treat dark as on) */
  invert: boolean;
  /** Maximum number of characters to import */
  maxCharacters?: number;
  /** Width of source pixels to average for each logical pixel (1-100) */
  pixelWidth: number;
  /** Height of source pixels to average for each logical pixel (1-100) */
  pixelHeight: number;
  /** Rotation angle in degrees (-5 to 5) */
  rotation: number;
  /** Reading order for character extraction */
  readingOrder: ReadingOrder;
}

/**
 * Default import options
 */
export function getDefaultImageImportOptions(): ImageImportOptions {
  return {
    charWidth: 8,
    charHeight: 8,
    offsetX: 0,
    offsetY: 0,
    gapX: 0,
    gapY: 0,
    forceColumns: 0,
    forceRows: 0,
    threshold: 128,
    invert: false,
    maxCharacters: MAX_IMAGE_CHARACTERS,
    pixelWidth: 1,
    pixelHeight: 1,
    rotation: 0,
    readingOrder: "ltr-ttb",
  };
}

/**
 * Result of parsing an image
 */
export interface ImageParseResult {
  /** Parsed characters */
  characters: Character[];
  /** Number of columns in the grid */
  columns: number;
  /** Number of rows in the grid */
  rows: number;
  /** Image width */
  imageWidth: number;
  /** Image height */
  imageHeight: number;
  /** Cells of the grid past the character limit, which were not read. */
  skippedCells: number;
  /** Why the settings describe no grid at all, when they do not. */
  error?: string;
}

/** The most characters an image import takes, unless the sheet itself says how many it holds. */
export const MAX_IMAGE_CHARACTERS = 256;

/** The most columns, and rows, a sheet is read in: what a sheet this tool exports may say it has. */
const MAX_GRID_LINES = 1024;

/**
 * Load an image file and return its ImageData
 */
/**
 * Import settings taken from a PNG this tool exported, or null.
 *
 * The exporter writes its grid geometry into a `tEXt` chunk, so a sheet that
 * came from here needs no settings at all. Everything else — a screenshot,
 * someone else's font sheet — returns null and gets the manual pickers, exactly
 * as before.
 *
 * Without this the round trip needed seven corrections the user has no way to
 * know: the exporter draws white on black at 4x with 1px grid lines, and the
 * importer assumed dark ink at 1x with no grid. Re-importing the tool's own
 * export of a 128-glyph set produced 256 glyphs of mostly-wrong data and
 * reported success.
 */
export async function readImportOptionsFromPng(file: File): Promise<ImageImportOptions | null> {
  const metadata = await exportedGrid(file);
  if (!metadata) return null;

  return {
    ...getDefaultImageImportOptions(),
    charWidth: metadata.charWidth,
    charHeight: metadata.charHeight,
    // Each glyph occupies `scale` device pixels per glyph pixel, and the grid
    // lines sit between cells — so the first cell starts one line in, and each
    // cell is followed by another.
    pixelWidth: metadata.scale,
    pixelHeight: metadata.scale,
    offsetX: metadata.gridThickness,
    offsetY: metadata.gridThickness,
    gapX: metadata.gridThickness,
    gapY: metadata.gridThickness,
    forceColumns: metadata.columns,
    forceRows: Math.ceil(metadata.characterCount / metadata.columns),
    maxCharacters: metadata.characterCount,
    // `invert` means "light pixels are on"; the exporter drew light ink on dark
    // paper, so it has to be set for those sheets and not for the reverse. A
    // sheet without paper is loaded with its ink dark on white, whatever colour
    // the ink was drawn in.
    invert: metadata.transparent ? false : metadata.lightOnDark,
  };
}

/** The grid a PNG this tool exported says it holds, or null for any other file. */
async function exportedGrid(file: File): Promise<PngGridMetadata | null> {
  try {
    return readGridMetadata(new Uint8Array(await file.arrayBuffer()));
  } catch {
    // Unreadable file: the caller falls back to the manual pickers, and
    // whatever is actually wrong with it surfaces there.
    return null;
  }
}

/**
 * A sheet's ink, read from its alpha: black where a pixel is more opaque than
 * not, white elsewhere. For a sheet exported without paper, whose ink may be
 * any colour: laid over white, white ink is gone and the glyphs with it.
 */
export function inkFromAlpha<T extends { data: Uint8ClampedArray }>(image: T): T {
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    const shade = data[i + 3]! >= 128 ? 0 : 255;
    data[i] = shade;
    data[i + 1] = shade;
    data[i + 2] = shade;
    data[i + 3] = 255;
  }
  return image;
}

/**
 * Whether the grid `options` describe is one `image` has room for.
 *
 * A sheet this tool exported is exactly as large as its grid, so settings read
 * out of a PNG that describe more cells than the image holds were not written
 * by the export that made the image. Each number can be in range and the grid
 * still be absurd - 65,536 characters of 256x256 - and the importer would
 * build every one of them out of an image with room for a handful.
 */
export function gridFitsImage(
  options: Pick<ImageImportOptions, "charWidth" | "charHeight" | "pixelWidth" | "pixelHeight" | "offsetX" | "offsetY" | "gapX" | "gapY" | "forceColumns" | "forceRows">,
  image: { width: number; height: number },
): boolean {
  const neededWidth = options.offsetX + options.forceColumns * (options.charWidth * options.pixelWidth + options.gapX);
  const neededHeight = options.offsetY + options.forceRows * (options.charHeight * options.pixelHeight + options.gapY);
  return neededWidth <= image.width && neededHeight <= image.height;
}

/**
 * The most pixels an image may decode to. The file size limit does not bound
 * this: a PNG of one colour packs tens of thousands of pixels into a byte,
 * and every pixel costs four bytes once it is copied out of a canvas.
 */
export const MAX_IMAGE_PIXELS = 16_777_216;

export async function loadImageData(file: File): Promise<ImageData> {
  // Said by the sheet itself, in the chunk this tool's export writes.
  const withoutPaper = (await exportedGrid(file))?.transparent === true;
  const url = URL.createObjectURL(file);
  // The URL is let go of once the image has loaded or failed to.
  const img = await loadImage(url).finally(() => URL.revokeObjectURL(url));

  if (img.width * img.height > MAX_IMAGE_PIXELS) {
    const count = (value: number) => value.toLocaleString("en-US");
    throw new Error(`The image is ${count(img.width)}x${count(img.height)} pixels. The largest that can be imported is ${count(MAX_IMAGE_PIXELS)} pixels in all.`);
  }

  // Create canvas and draw image
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(NO_CANVAS);

  if (withoutPaper) {
    ctx.drawImage(img, 0, 0);
    return inkFromAlpha(ctx.getImageData(0, 0, canvas.width, canvas.height));
  }

  // Draw with white background (for transparent images)
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);

  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Rotate image data by a given angle in degrees around the top-left corner
 * Returns a new ImageData with the rotated image
 *
 * For positive angles: the image rotates counter-clockwise, keeping top-left fixed
 * For negative angles: the image rotates clockwise, keeping top-left fixed
 */
export function rotateImageData(imageData: ImageData, angleDegrees: number): ImageData {
  if (angleDegrees === 0) {
    return imageData;
  }

  // Negate the angle so positive = counter-clockwise visually (top-right moves up)
  // This makes it intuitive: positive angle tilts the top of the image to the left
  const angleRadians = (-angleDegrees * Math.PI) / 180;
  const cos = Math.cos(angleRadians);
  const sin = Math.sin(angleRadians);

  const { width, height } = imageData;

  // Calculate the bounding box for rotation around top-left corner (0,0)
  // The four corners after rotation:
  // (0,0) stays at (0,0)
  // (w,0) -> (w*cos, -w*sin)
  // (0,h) -> (h*sin, h*cos)
  // (w,h) -> (w*cos + h*sin, -w*sin + h*cos)
  const corners = [
    { x: 0, y: 0 },
    { x: width * cos, y: -width * sin },
    { x: height * sin, y: height * cos },
    { x: width * cos + height * sin, y: -width * sin + height * cos },
  ];

  const minX = Math.min(...corners.map((c) => c.x));
  const maxX = Math.max(...corners.map((c) => c.x));
  const minY = Math.min(...corners.map((c) => c.y));
  const maxY = Math.max(...corners.map((c) => c.y));

  const newWidth = Math.ceil(maxX - minX);
  const newHeight = Math.ceil(maxY - minY);

  // Create canvas for rotation
  const canvas = document.createElement("canvas");
  canvas.width = newWidth;
  canvas.height = newHeight;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return imageData;
  }

  // Create a temporary canvas with the original image
  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = width;
  srcCanvas.height = height;
  const srcCtx = srcCanvas.getContext("2d");

  if (!srcCtx) {
    return imageData;
  }

  srcCtx.putImageData(imageData, 0, 0);

  // Fill with white background
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, newWidth, newHeight);

  // Translate to compensate for negative coordinates, then rotate around origin
  ctx.translate(-minX, -minY);
  ctx.rotate(angleRadians);
  ctx.drawImage(srcCanvas, 0, 0);

  return ctx.getImageData(0, 0, newWidth, newHeight);
}

/**
 * Get brightness of a pixel (0-255)
 */
function getPixelBrightness(imageData: ImageData, x: number, y: number): number {
  const index = (y * imageData.width + x) * 4;
  const r = imageData.data[index];
  const g = imageData.data[index + 1];
  const b = imageData.data[index + 2];
  const a = imageData.data[index + 3];

  // If fully transparent, treat as white (background)
  if (a === 0) return 255;

  // Use perceived brightness formula
  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
}

/**
 * Get average brightness of a pixel area
 * When pixelWidth or pixelHeight > 1, samples multiple source pixels and averages them
 */
function getAreaBrightness(
  imageData: ImageData,
  startX: number,
  startY: number,
  pixelWidth: number,
  pixelHeight: number,
): number {
  let totalBrightness = 0;
  let validPixels = 0;

  for (let dy = 0; dy < pixelHeight; dy++) {
    for (let dx = 0; dx < pixelWidth; dx++) {
      const x = startX + dx;
      const y = startY + dy;

      // Check bounds - out of bounds pixels are treated as white (255)
      if (x < 0 || x >= imageData.width || y < 0 || y >= imageData.height) {
        totalBrightness += 255;
        validPixels++;
        continue;
      }

      totalBrightness += getPixelBrightness(imageData, x, y);
      validPixels++;
    }
  }

  if (validPixels === 0) return 255;
  return Math.round(totalBrightness / validPixels);
}

/**
 * Extract a single character from an image
 */
function extractCharacter(
  imageData: ImageData,
  startX: number,
  startY: number,
  charWidth: number,
  charHeight: number,
  threshold: number,
  invert: boolean,
  pixelWidth: number = 1,
  pixelHeight: number = 1,
): Character {
  const pixels: boolean[][] = [];

  for (let y = 0; y < charHeight; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < charWidth; x++) {
      // Calculate the starting position of this pixel area in the source image
      const imgX = startX + x * pixelWidth;
      const imgY = startY + y * pixelHeight;

      // Get average brightness of the pixel area
      const brightness = getAreaBrightness(imageData, imgX, imgY, pixelWidth, pixelHeight);

      // Dark pixels (below threshold) are "on" by default
      let isOn = brightness < threshold;
      if (invert) isOn = !isOn;
      row.push(isOn);
    }
    pixels.push(row);
  }

  return { pixels };
}

/**
 * Parse an image into characters
 */
export function parseImageToCharacters(imageData: ImageData, options: ImageImportOptions): ImageParseResult {
  const {
    charWidth,
    charHeight,
    offsetX,
    offsetY,
    gapX,
    gapY,
    forceColumns,
    forceRows,
    threshold,
    invert,
    maxCharacters = MAX_IMAGE_CHARACTERS,
    pixelWidth = 1,
    pixelHeight = 1,
    rotation = 0,
    readingOrder = "ltr-ttb",
  } = options;

  // Apply rotation if needed
  const processedImageData = rotation !== 0 ? rotateImageData(imageData, rotation) : imageData;

  // Calculate grid dimensions
  const availableWidth = processedImageData.width - offsetX;
  const availableHeight = processedImageData.height - offsetY;

  // Cell size in source image pixels (character dimensions * pixel size + gap)
  const cellWidth = charWidth * pixelWidth + gapX;
  const cellHeight = charHeight * pixelHeight + gapY;

  // A gap below zero can leave cells of no size, of which any sheet holds any number:
  // the count came to Infinity, and laying that many columns out threw.
  if (!(cellWidth > 0) || !(cellHeight > 0)) {
    return {
      characters: [],
      columns: 0,
      rows: 0,
      imageWidth: processedImageData.width,
      imageHeight: processedImageData.height,
      skippedCells: 0,
      error: "The character size and the gap leave cells of no size. Give a gap of zero or more.",
    };
  }

  // Use forced dimensions if provided, otherwise auto-detect. Only the gaps
  // between cells exist in the image - the last cell has no trailing gap - so
  // n cells need n * cell - gap pixels, not n * cell.
  // Held to what a sheet can have: every column and row is laid out before any is read.
  const lines = (forced: number, fit: number) => Math.max(0, Math.min(MAX_GRID_LINES, forced > 0 ? forced : fit));
  const columns = lines(forceColumns, Math.floor((availableWidth + gapX) / cellWidth));
  const rows = lines(forceRows, Math.floor((availableHeight + gapY) / cellHeight));

  const characters: Character[] = [];

  // Read the cells in reading order, as far as the character limit.
  for (let index = 0; index < rows * columns; index++) {
    if (characters.length >= maxCharacters) break;
    const { row, col } = gridCellAt(readingOrder, index, rows, columns);

    characters.push(
      extractCharacter(
        processedImageData,
        offsetX + col * cellWidth,
        offsetY + row * cellHeight,
        charWidth,
        charHeight,
        threshold,
        invert,
        pixelWidth,
        pixelHeight,
      ),
    );
  }

  return {
    characters,
    columns,
    rows,
    imageWidth: processedImageData.width,
    imageHeight: processedImageData.height,
    skippedCells: rows * columns - characters.length,
  };
}

/**
 * Auto-detect character dimensions from an image
 * Looks for common grid patterns based on image dimensions
 */
export function detectCharacterDimensions(
  imageWidth: number,
  imageHeight: number,
): { width: number; height: number; columns: number; rows: number }[] {
  const suggestions: {
    width: number;
    height: number;
    columns: number;
    rows: number;
  }[] = [];

  // Common character sizes
  const commonSizes = [
    [8, 8],
    [8, 16],
    [6, 8],
    [8, 10],
    [8, 12],
    [16, 16],
  ];

  for (const [w, h] of commonSizes) {
    const cols = Math.floor(imageWidth / w);
    const rows = Math.floor(imageHeight / h);

    if (cols > 0 && rows > 0) {
      const totalChars = cols * rows;
      // Prefer sizes that result in common character counts
      if (totalChars === 128 || totalChars === 256 || totalChars === 96 || totalChars === 64 || totalChars === 16) {
        suggestions.unshift({ width: w, height: h, columns: cols, rows });
      } else if (totalChars >= 16 && totalChars <= 512) {
        suggestions.push({ width: w, height: h, columns: cols, rows });
      }
    }
  }

  // If no good matches, just provide 8x8 as default
  if (suggestions.length === 0) {
    const cols = Math.floor(imageWidth / 8);
    const rows = Math.floor(imageHeight / 8);
    suggestions.push({ width: 8, height: 8, columns: cols, rows });
  }

  return suggestions;
}

/**
 * Create a preview image showing the grid overlay
 */
export function createGridOverlayImage(imageData: ImageData, options: ImageImportOptions): ImageData {
  const { charWidth, charHeight, offsetX, offsetY, pixelWidth = 1, pixelHeight = 1 } = options;

  // Create a copy of the image data
  const result = new ImageData(new Uint8ClampedArray(imageData.data), imageData.width, imageData.height);

  // Draw grid lines (semi-transparent cyan)
  const gridColor = { r: 0, g: 255, b: 255, a: 128 };

  // Cell size in source image pixels
  const cellWidth = charWidth * pixelWidth;
  const cellHeight = charHeight * pixelHeight;

  // Draw vertical lines
  for (let x = offsetX; x < imageData.width; x += cellWidth) {
    for (let y = 0; y < imageData.height; y++) {
      const index = (y * imageData.width + x) * 4;
      result.data[index] = gridColor.r;
      result.data[index + 1] = gridColor.g;
      result.data[index + 2] = gridColor.b;
      result.data[index + 3] = gridColor.a;
    }
  }

  // Draw horizontal lines
  for (let y = offsetY; y < imageData.height; y += cellHeight) {
    for (let x = 0; x < imageData.width; x++) {
      const index = (y * imageData.width + x) * 4;
      result.data[index] = gridColor.r;
      result.data[index + 1] = gridColor.g;
      result.data[index + 2] = gridColor.b;
      result.data[index + 3] = gridColor.a;
    }
  }

  return result;
}

/**
 * Check if a file is a valid image file
 */
export function isValidImageFile(file: File): boolean {
  const validTypes = ["image/png", "image/jpeg", "image/gif", "image/webp"];
  return validTypes.includes(file.type);
}

/**
 * Get supported image file extensions
 */
export function getSupportedImageExtensions(): string {
  return ".png, .jpg, .jpeg, .gif, .webp";
}
