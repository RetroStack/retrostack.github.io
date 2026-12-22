/**
 * BDF Font Import
 *
 * Parser for X11 Bitmap Distribution Format (BDF) fonts.
 * BDF is a text-based format commonly used for bitmap fonts on Unix systems.
 *
 * Format overview:
 * - STARTFONT version
 * - FONT name
 * - SIZE pointSize xRes yRes
 * - FONTBOUNDINGBOX width height xOffset yOffset
 * - STARTCHAR name
 * - ENCODING codePoint
 * - SWIDTH scalableWidth 0
 * - DWIDTH deviceWidth 0
 * - BBX width height xOffset yOffset
 * - BITMAP
 * - ... hex bytes (one per row) ...
 * - ENDCHAR
 *
 * @module lib/character-editor/import/bdfImport
 */

import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { clearCharacter } from "@/tools/character-editor/lib/transforms";
import { DEFAULT_BYTE_LAYOUT } from "@/core/lib/rom/types";

/**
 * A single glyph from a BDF font
 */
export interface BdfGlyph {
  /** Character encoding (code point) */
  encoding: number;
  /** Character name (e.g., "space", "A", etc.) */
  name: string;
  /** Glyph width in pixels */
  width: number;
  /** Glyph height in pixels */
  height: number;
  /** X offset from origin */
  xOffset: number;
  /** Y offset from baseline */
  yOffset: number;
  /** Device width (advance) */
  dwidth: number;
  /** Bitmap data as boolean[][] */
  bitmap: boolean[][];
}

/**
 * Parsed BDF font structure
 */
export interface BdfFont {
  /** Font name from FONT property */
  name: string;
  /** Point size */
  size: number;
  /** Font bounding box */
  boundingBox: {
    width: number;
    height: number;
    xOffset: number;
    yOffset: number;
  };
  /** Map of encoding -> glyph */
  glyphs: Map<number, BdfGlyph>;
  /** Additional properties */
  properties: Record<string, string | number>;
}

/**
 * BDF import options
 */
export interface BdfImportOptions {
  /** Target character width */
  charWidth: number;
  /** Target character height */
  charHeight: number;
  /** Starting code point to import */
  startCode: number;
  /** Ending code point to import (inclusive) */
  endCode: number;
  /** Center glyphs in character cell */
  centerGlyphs: boolean;
  /** Preserve glyph offsets (use BBX offsets) */
  preserveOffset: boolean;
}

/**
 * Default BDF import options
 */
export function getDefaultBdfImportOptions(font?: BdfFont): BdfImportOptions {
  return {
    charWidth: font?.boundingBox.width ?? 8,
    charHeight: font?.boundingBox.height ?? 8,
    startCode: 0,
    endCode: 255,
    centerGlyphs: true,
    preserveOffset: false,
  };
}

/** The most a BDF box may measure either way. */
const MAX_BDF_DIMENSION = 256;
/**
 * The most glyphs a font may declare, and the most pixels their boxes may add
 * up to. A box within range is not enough: a glyph takes forty bytes of text
 * to declare, so a 5 MB file can declare a hundred thousand boxes of 256x256.
 */
const MAX_BDF_GLYPHS = 65_536;
const MAX_BDF_PIXELS = 16_777_216;

/** What the glyphs read so far add up to. */
interface BdfBudget {
  glyphs: number;
  pixels: number;
}

/**
 * Refuse a box no font has. The parser builds every row of a glyph's box, so
 * a `BBX 100000 100000` line was ten billion cells before a pixel was read.
 */
function assertBdfBox(keyword: string, width: number, height: number, least: 0 | 1): void {
  const inRange = (value: number) => value >= least && value <= MAX_BDF_DIMENSION;
  if (!inRange(width) || !inRange(height)) {
    throw new Error(`Not a valid BDF font file: ${keyword} must measure between ${least} and ${MAX_BDF_DIMENSION} pixels each way (this one says ${width}x${height})`);
  }
}

/**
 * Parse a BDF font file content
 */
export function parseBdfFont(content: string): BdfFont {
  const budget: BdfBudget = { glyphs: 0, pixels: 0 };
  const lines = content.split(/\r?\n/);
  let lineIndex = 0;

  const font: BdfFont = {
    name: "",
    size: 0,
    boundingBox: { width: 8, height: 8, xOffset: 0, yOffset: 0 },
    glyphs: new Map(),
    properties: {},
  };

  // Parse header
  while (lineIndex < lines.length) {
    const line = lines[lineIndex].trim();
    lineIndex++;

    if (line.startsWith("FONT ")) {
      font.name = line.substring(5).trim();
    } else if (line.startsWith("SIZE ")) {
      const parts = line.substring(5).trim().split(/\s+/);
      font.size = parseInt(parts[0], 10) || 0;
    } else if (line.startsWith("FONTBOUNDINGBOX ")) {
      const parts = line.substring(16).trim().split(/\s+/);
      font.boundingBox = {
        width: parseInt(parts[0], 10) || 8,
        height: parseInt(parts[1], 10) || 8,
        xOffset: parseInt(parts[2], 10) || 0,
        yOffset: parseInt(parts[3], 10) || 0,
      };
      assertBdfBox("FONTBOUNDINGBOX", font.boundingBox.width, font.boundingBox.height, 1);
    } else if (line === "STARTPROPERTIES") {
      // Parse properties
      while (lineIndex < lines.length) {
        const propLine = lines[lineIndex].trim();
        lineIndex++;
        if (propLine === "ENDPROPERTIES") break;

        const spaceIndex = propLine.indexOf(" ");
        if (spaceIndex > 0) {
          const key = propLine.substring(0, spaceIndex);
          let value: string | number = propLine.substring(spaceIndex + 1).trim();
          // Try to parse as number
          const numValue = parseInt(value, 10);
          if (!isNaN(numValue) && numValue.toString() === value) {
            value = numValue;
          }
          font.properties[key] = value;
        }
      }
    } else if (line === "CHARS") {
      // Skip chars count
      continue;
    } else if (line.startsWith("STARTCHAR ")) {
      // Parse glyph
      if (++budget.glyphs > MAX_BDF_GLYPHS) {
        throw new Error(`Not a valid BDF font file: a font can have ${MAX_BDF_GLYPHS.toLocaleString("en-US")} glyphs at most`);
      }
      const { glyph, nextLine } = parseGlyph(lines, lineIndex - 1, budget);
      if (glyph) font.glyphs.set(glyph.encoding, glyph);
      // Past what the glyph took, kept or not, so no line is read twice.
      lineIndex = nextLine;
    } else if (line === "ENDFONT") {
      break;
    }
  }

  return font;
}

/** Where a glyph's own lines end when it has no ENDCHAR: at the next glyph, or the end of the font. */
const startsAnother = (line: string) => line.startsWith("STARTCHAR ") || line === "ENDFONT";

/**
 * Parse a single glyph from BDF content.
 *
 * Returns the glyph (null when it has no usable encoding) and the line after
 * the last one it read. It reads its own lines and no further: up to its
 * ENDCHAR, or - when that is missing - up to the line that starts the next
 * glyph. It used to look for ENDCHAR to the end of the file, once for every
 * glyph, which is the square of the file for a font whose glyphs never end.
 */
function parseGlyph(lines: string[], startLine: number, budget: BdfBudget): { glyph: BdfGlyph | null; nextLine: number } {
  let lineIndex = startLine;
  const line = lines[lineIndex].trim();

  if (!line.startsWith("STARTCHAR ")) {
    return { glyph: null, nextLine: startLine + 1 };
  }

  const glyph: BdfGlyph = {
    name: line.substring(10).trim(),
    encoding: -1,
    width: 0,
    height: 0,
    xOffset: 0,
    yOffset: 0,
    dwidth: 0,
    bitmap: [],
  };

  lineIndex++;

  // Parse glyph header
  while (lineIndex < lines.length) {
    const glyphLine = lines[lineIndex].trim();
    // The next glyph's first line is the next glyph's to read.
    if (startsAnother(glyphLine)) break;
    lineIndex++;

    if (glyphLine.startsWith("ENCODING ")) {
      glyph.encoding = parseInt(glyphLine.substring(9).trim(), 10);
    } else if (glyphLine.startsWith("DWIDTH ")) {
      const parts = glyphLine.substring(7).trim().split(/\s+/);
      glyph.dwidth = parseInt(parts[0], 10) || 0;
    } else if (glyphLine.startsWith("BBX ")) {
      const parts = glyphLine.substring(4).trim().split(/\s+/);
      glyph.width = parseInt(parts[0], 10) || 0;
      glyph.height = parseInt(parts[1], 10) || 0;
      glyph.xOffset = parseInt(parts[2], 10) || 0;
      glyph.yOffset = parseInt(parts[3], 10) || 0;
      // 0 is a glyph with nothing drawn, as a space has.
      assertBdfBox("BBX", glyph.width, glyph.height, 0);
    } else if (glyphLine === "BITMAP") {
      // Every row of the box is built, drawn in the file or not: counted first.
      budget.pixels += glyph.width * glyph.height;
      if (budget.pixels > MAX_BDF_PIXELS) {
        throw new Error(`Not a valid BDF font file: its glyphs add up to more than ${MAX_BDF_PIXELS.toLocaleString("en-US")} pixels in all`);
      }
      // A row is as many hex digits as the glyph is wide, and no more are
      // read: what is built is what the budget above was charged for.
      const digits = Math.ceil(glyph.width / 4);
      const bitmap: boolean[][] = [];
      let drawn = true;
      for (let row = 0; row < glyph.height; row++) {
        const bitmapLine = drawn ? lines[lineIndex]?.trim() : undefined;
        // The bitmap is shorter than the box: the rest is blank. The lines
        // that follow belong to whatever comes next, and stay unread.
        if (bitmapLine === undefined || bitmapLine === "" || bitmapLine === "ENDCHAR" || startsAnother(bitmapLine)) {
          if (bitmapLine === "") lineIndex++;
          else drawn = false;
          bitmap.push(Array(glyph.width).fill(false));
          continue;
        }
        lineIndex++;

        // Parse hex string to bits
        const rowBits: boolean[] = [];
        for (let i = 0; i < bitmapLine.length && i < digits; i++) {
          const nibble = parseInt(bitmapLine[i], 16);
          if (!isNaN(nibble)) {
            rowBits.push((nibble & 0x8) !== 0);
            rowBits.push((nibble & 0x4) !== 0);
            rowBits.push((nibble & 0x2) !== 0);
            rowBits.push((nibble & 0x1) !== 0);
          }
        }

        // Trim or pad to glyph width
        if (rowBits.length > glyph.width) {
          bitmap.push(rowBits.slice(0, glyph.width));
        } else {
          while (rowBits.length < glyph.width) {
            rowBits.push(false);
          }
          bitmap.push(rowBits);
        }
      }

      glyph.bitmap = bitmap;
      // On to this glyph's ENDCHAR, and past it.
      while (lineIndex < lines.length) {
        const rest = lines[lineIndex].trim();
        if (startsAnother(rest)) break;
        lineIndex++;
        if (rest === "ENDCHAR") break;
      }
      break;
    } else if (glyphLine === "ENDCHAR") {
      break;
    }
  }

  return { glyph: glyph.encoding >= 0 ? glyph : null, nextLine: lineIndex };
}

/**
 * Convert BDF font glyphs to Character array
 */
export function bdfToCharacters(
  font: BdfFont,
  options: BdfImportOptions
): {
  characters: Character[];
  config: CharacterSetConfig;
  importedCount: number;
  missingCount: number;
} {
  const { charWidth, charHeight, startCode, endCode, centerGlyphs, preserveOffset } = options;

  const config: CharacterSetConfig = {
    width: charWidth,
    height: charHeight,
    ...DEFAULT_BYTE_LAYOUT,
  };

  const characters: Character[] = [];
  let importedCount = 0;
  let missingCount = 0;

  for (let code = startCode; code <= endCode; code++) {
    const glyph = font.glyphs.get(code);

    if (!glyph) {
      // Create empty character for missing glyph
      characters.push(clearCharacter(charWidth, charHeight));
      missingCount++;
      continue;
    }

    // Create character from glyph
    const character = glyphToCharacter(glyph, font.boundingBox, charWidth, charHeight, centerGlyphs, preserveOffset);
    characters.push(character);
    importedCount++;
  }

  return { characters, config, importedCount, missingCount };
}

/**
 * Convert a single BDF glyph to a Character
 */
function glyphToCharacter(
  glyph: BdfGlyph,
  fontBoundingBox: BdfFont["boundingBox"],
  targetWidth: number,
  targetHeight: number,
  center: boolean,
  preserveOffset: boolean
): Character {
  const pixels: boolean[][] = Array.from({ length: targetHeight }, () =>
    Array(targetWidth).fill(false)
  );

  // Calculate position
  let startX = 0;
  let startY = 0;

  if (preserveOffset) {
    // Use BBX offsets relative to the baseline. The font bounding box's
    // (negative) y offset is the descent below the baseline, so the baseline
    // sits that many rows above the bottom of the cell; a glyph with a
    // negative BBX y offset reaches below it.
    const baselineRow = targetHeight + fontBoundingBox.yOffset;
    // Across, as down: from the font box's own edge. A box that starts left of the origin
    // (a negative x offset) put a glyph at that edge in column -1, and cut its first column.
    startX = glyph.xOffset - fontBoundingBox.xOffset;
    startY = baselineRow - glyph.height - glyph.yOffset;
  } else if (center) {
    // Center the glyph
    startX = Math.floor((targetWidth - glyph.width) / 2);
    startY = Math.floor((targetHeight - glyph.height) / 2);
  }

  // Copy glyph pixels
  for (let y = 0; y < glyph.height; y++) {
    for (let x = 0; x < glyph.width; x++) {
      const targetX = startX + x;
      const targetY = startY + y;

      if (targetX >= 0 && targetX < targetWidth && targetY >= 0 && targetY < targetHeight) {
        pixels[targetY][targetX] = glyph.bitmap[y]?.[x] ?? false;
      }
    }
  }

  return { pixels };
}

/**
 * Check if a file is a valid BDF font
 */
export function isValidBdfFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith(".bdf");
}

/**
 * Validate BDF font content
 */
export async function validateBdfContent(file: File): Promise<{
  valid: boolean;
  error?: string;
  font?: BdfFont;
}> {
  try {
    const content = await file.text();

    // Quick validation: check for STARTFONT
    if (!content.includes("STARTFONT")) {
      return { valid: false, error: "Not a valid BDF file: missing STARTFONT" };
    }

    const font = parseBdfFont(content);

    if (font.glyphs.size === 0) {
      return { valid: false, error: "No glyphs found in BDF file" };
    }

    return { valid: true, font };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Failed to parse BDF file",
    };
  }
}

/**
 * Get available code point range from a BDF font
 */
export function getBdfCodeRange(font: BdfFont): {
  min: number;
  max: number;
  count: number;
} {
  let min = Infinity;
  let max = -Infinity;

  for (const encoding of font.glyphs.keys()) {
    if (encoding < min) min = encoding;
    if (encoding > max) max = encoding;
  }

  return {
    min: min === Infinity ? 0 : min,
    max: max === -Infinity ? 0 : max,
    count: font.glyphs.size,
  };
}

/**
 * Get suggested dimensions from BDF font
 */
export function getSuggestedBdfDimensions(font: BdfFont): {
  width: number;
  height: number;
} {
  // Use font bounding box as default
  return {
    width: font.boundingBox.width,
    height: font.boundingBox.height,
  };
}
