/**
 * PSF Font Import
 *
 * Parser for Linux PC Screen Font (PSF) files.
 * Supports both PSF1 (legacy) and PSF2 (modern) formats.
 *
 * PSF1 Format (4-byte header):
 * - Magic: 0x36, 0x04
 * - Mode: bit 0 = 512 glyphs (else 256), bit 1 = has unicode table
 * - Charsize: bytes per glyph (height for 8-wide fonts)
 *
 * PSF2 Format (32-byte header):
 * - Magic: 0x72, 0xb5, 0x4a, 0x86
 * - Version: 0
 * - Header size: 32
 * - Flags: bit 0 = has unicode table
 * - Number of glyphs
 * - Bytes per glyph
 * - Height
 * - Width
 *
 * @module lib/character-editor/import/psfImport
 */

import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { clearCharacter } from "@/tools/character-editor/lib/transforms";
import { DEFAULT_BYTE_LAYOUT } from "@/core/lib/rom/types";

/** PSF version identifier */
export type PsfVersion = 1 | 2;

/** PSF1 magic bytes */
const PSF1_MAGIC0 = 0x36;
const PSF1_MAGIC1 = 0x04;

/** PSF2 magic bytes */
const PSF2_MAGIC = [0x72, 0xb5, 0x4a, 0x86];

/** PSF1 mode flags */
const PSF1_MODE512 = 0x01;
const PSF1_MODEHASTAB = 0x02;

/** PSF2 flags */
const PSF2_HAS_UNICODE_TABLE = 0x01;

/**
 * PSF header information
 */
export interface PsfHeader {
  /** PSF version (1 or 2) */
  version: PsfVersion;
  /** Number of glyphs in the font */
  glyphCount: number;
  /** Bytes per glyph */
  bytesPerGlyph: number;
  /** Glyph height in pixels */
  height: number;
  /** Glyph width in pixels */
  width: number;
  /** Whether font has unicode table */
  hasUnicodeTable: boolean;
  /** Header size in bytes */
  headerSize: number;
}

/**
 * Parsed PSF font structure
 */
export interface PsfFont {
  /** Header information */
  header: PsfHeader;
  /** Raw glyph data (array of Uint8Arrays) */
  glyphs: Uint8Array[];
  /** Unicode mapping (codepoint -> glyph index) */
  unicodeMap?: Map<number, number>;
}

/** How a PSF font's glyphs are placed in the set. */
export type PsfMapping = "glyph-index" | "unicode";

/**
 * PSF import options
 */
export interface PsfImportOptions {
  /** Target character width */
  targetWidth: number;
  /** Target character height */
  targetHeight: number;
  /**
   * The first of the range to import: a glyph's place in the font, or a
   * Unicode code where `mapping` is "unicode".
   */
  startGlyph: number;
  /** The last of the range to import (inclusive) */
  endGlyph: number;
  /**
   * What the range counts, and so where each glyph lands in the set.
   * - "glyph-index" (the default): the font's own order, glyph n at n.
   * - "unicode": the font's Unicode table, each glyph at the code it is for.
   *   A code the table does not have is left blank.
   */
  mapping?: PsfMapping;
  /** Anchor point for resize if dimensions differ */
  anchor: "top-left" | "top-center" | "top-right" | "middle-left" | "middle-center" | "middle-right" | "bottom-left" | "bottom-center" | "bottom-right";
}

/**
 * Default PSF import options
 */
export function getDefaultPsfImportOptions(font?: PsfFont): PsfImportOptions {
  return {
    targetWidth: font?.header.width ?? 8,
    targetHeight: font?.header.height ?? 16,
    startGlyph: 0,
    endGlyph: font ? font.header.glyphCount - 1 : 255,
    anchor: "top-left",
  };
}

/**
 * Detect PSF version from magic bytes
 */
export function detectPsfVersion(data: ArrayBuffer): PsfVersion | null {
  const bytes = new Uint8Array(data);

  if (bytes.length < 4) {
    return null;
  }

  // Check PSF2 magic (4 bytes)
  if (
    bytes[0] === PSF2_MAGIC[0] &&
    bytes[1] === PSF2_MAGIC[1] &&
    bytes[2] === PSF2_MAGIC[2] &&
    bytes[3] === PSF2_MAGIC[3]
  ) {
    return 2;
  }

  // Check PSF1 magic (2 bytes)
  if (bytes[0] === PSF1_MAGIC0 && bytes[1] === PSF1_MAGIC1) {
    return 1;
  }

  return null;
}

/** The most a glyph may measure either way, and the most glyphs a font may declare. */
const MAX_GLYPH_DIMENSION = 256;
const MAX_GLYPH_COUNT = 65_536;

/**
 * Refuse a header whose numbers cannot be a font's.
 *
 * Every field is read from the file and was trusted. A 32-byte file could
 * declare four billion glyphs of no bytes each, and the loop that collects
 * them never reached the end of the file because it never moved.
 */
function assertPlausibleHeader(header: PsfHeader, fileLength: number): void {
  const count = (value: number) => value.toLocaleString("en-US");
  const inRange = (value: number) => value >= 1 && value <= MAX_GLYPH_DIMENSION;
  if (header.headerSize > fileLength) {
    throw new Error(`Not a valid PSF font file: its header says it is ${count(header.headerSize)} bytes long, and the file has ${count(fileLength)}`);
  }
  if (!inRange(header.width) || !inRange(header.height)) {
    throw new Error(
      `Not a valid PSF font file: glyphs must measure between 1 and ${MAX_GLYPH_DIMENSION} pixels each way (this one says ${header.width}x${header.height})`,
    );
  }
  if (header.glyphCount > MAX_GLYPH_COUNT) {
    throw new Error(`Not a valid PSF font file: it declares ${count(header.glyphCount)} glyphs, and a font can have ${count(MAX_GLYPH_COUNT)} at most`);
  }
  const needed = Math.ceil(header.width / 8) * header.height;
  if (header.bytesPerGlyph < needed) {
    throw new Error(
      `Not a valid PSF font file: a ${header.width}x${header.height} glyph takes ${needed} bytes, and the file gives each glyph ${header.bytesPerGlyph}`,
    );
  }
}

/** A PSF2 header's fixed fields end here; the format lets a header be longer, never shorter. */
const PSF2_HEADER_BYTES = 32;

/**
 * Parse PSF1 header
 */
function parsePsf1Header(data: ArrayBuffer): PsfHeader {
  const bytes = new Uint8Array(data);
  const mode = bytes[2];
  const charsize = bytes[3];

  return {
    version: 1,
    glyphCount: (mode & PSF1_MODE512) ? 512 : 256,
    bytesPerGlyph: charsize,
    height: charsize,
    width: 8, // PSF1 is always 8 pixels wide
    hasUnicodeTable: (mode & PSF1_MODEHASTAB) !== 0,
    headerSize: 4,
  };
}

/**
 * Parse PSF2 header
 */
function parsePsf2Header(data: ArrayBuffer): PsfHeader {
  if (data.byteLength < PSF2_HEADER_BYTES) {
    throw new Error(`Not a valid PSF font file: it ends inside its ${PSF2_HEADER_BYTES}-byte header`);
  }
  const view = new DataView(data);

  // PSF2 header is little-endian
  const version = view.getUint32(4, true);
  const headerSize = view.getUint32(8, true);
  const flags = view.getUint32(12, true);
  const numGlyphs = view.getUint32(16, true);
  const bytesPerGlyph = view.getUint32(20, true);
  const height = view.getUint32(24, true);
  const width = view.getUint32(28, true);

  return {
    version: 2,
    glyphCount: numGlyphs,
    bytesPerGlyph,
    height,
    width,
    hasUnicodeTable: (flags & PSF2_HAS_UNICODE_TABLE) !== 0,
    headerSize,
  };

  // Note: version should be 0, but we don't strictly enforce it
  void version;
}

/**
 * Parse PSF font from binary data
 */
export function parsePsfFont(data: ArrayBuffer): PsfFont {
  const version = detectPsfVersion(data);

  if (!version) {
    throw new Error("Not a valid PSF font file");
  }

  const header = version === 1 ? parsePsf1Header(data) : parsePsf2Header(data);
  if (version === 2 && header.headerSize < PSF2_HEADER_BYTES) {
    throw new Error(`Not a valid PSF font file: its header says it is ${header.headerSize} bytes long, and a PSF2 header is at least ${PSF2_HEADER_BYTES}`);
  }
  assertPlausibleHeader(header, data.byteLength);
  const bytes = new Uint8Array(data);

  // Extract glyphs
  const glyphs: Uint8Array[] = [];
  let offset = header.headerSize;

  for (let i = 0; i < header.glyphCount && offset + header.bytesPerGlyph <= bytes.length; i++) {
    glyphs.push(bytes.slice(offset, offset + header.bytesPerGlyph));
    offset += header.bytesPerGlyph;
  }

  // Parse unicode table if present
  let unicodeMap: Map<number, number> | undefined;
  if (header.hasUnicodeTable && offset < bytes.length) {
    unicodeMap = parseUnicodeTable(bytes, offset, version, header.glyphCount);
  }

  return { header, glyphs, unicodeMap };
}

/**
 * Parse PSF unicode table
 */
function parseUnicodeTable(
  bytes: Uint8Array,
  offset: number,
  version: PsfVersion,
  glyphCount: number
): Map<number, number> {
  const unicodeMap = new Map<number, number>();

  if (version === 1) {
    // PSF1 unicode table: UTF-16LE sequences terminated by 0xFFFF
    let glyphIndex = 0;
    while (offset + 1 < bytes.length && glyphIndex < glyphCount) {
      while (offset + 1 < bytes.length) {
        const codepoint = bytes[offset] | (bytes[offset + 1] << 8);
        offset += 2;

        if (codepoint === 0xffff) {
          // Sequence separator
          break;
        } else if (codepoint === 0xfffe) {
          // Combining sequences follow, up to the glyph's 0xFFFF terminator.
          // Their code points describe the glyph only in combination, so
          // none of them maps to it on its own.
          while (offset + 1 < bytes.length) {
            const next = bytes[offset] | (bytes[offset + 1] << 8);
            offset += 2;
            if (next === 0xffff) break;
          }
          break;
        } else {
          unicodeMap.set(codepoint, glyphIndex);
        }
      }
      glyphIndex++;
    }
  } else {
    // PSF2 unicode table: UTF-8 sequences terminated by 0xFF
    let glyphIndex = 0;
    while (offset < bytes.length && glyphIndex < glyphCount) {
      while (offset < bytes.length) {
        const byte = bytes[offset];

        if (byte === 0xff) {
          // Sequence separator
          offset++;
          break;
        } else if (byte === 0xfe) {
          // Start combining sequence (skip until 0xFF)
          offset++;
          while (offset < bytes.length && bytes[offset] !== 0xff) {
            offset++;
          }
        } else {
          // Decode UTF-8
          const { codepoint, bytesRead } = decodeUtf8Char(bytes, offset);
          offset += bytesRead;

          if (codepoint !== null) {
            unicodeMap.set(codepoint, glyphIndex);
          }
        }
      }
      glyphIndex++;
    }
  }

  return unicodeMap;
}

/**
 * Decode a single UTF-8 character
 */
function decodeUtf8Char(bytes: Uint8Array, offset: number): { codepoint: number | null; bytesRead: number } {
  const byte = bytes[offset];

  if ((byte & 0x80) === 0) {
    // ASCII
    return { codepoint: byte, bytesRead: 1 };
  } else if ((byte & 0xe0) === 0xc0) {
    // 2-byte sequence
    if (offset + 1 < bytes.length) {
      const codepoint = ((byte & 0x1f) << 6) | (bytes[offset + 1] & 0x3f);
      return { codepoint, bytesRead: 2 };
    }
  } else if ((byte & 0xf0) === 0xe0) {
    // 3-byte sequence
    if (offset + 2 < bytes.length) {
      const codepoint =
        ((byte & 0x0f) << 12) |
        ((bytes[offset + 1] & 0x3f) << 6) |
        (bytes[offset + 2] & 0x3f);
      return { codepoint, bytesRead: 3 };
    }
  } else if ((byte & 0xf8) === 0xf0) {
    // 4-byte sequence
    if (offset + 3 < bytes.length) {
      const codepoint =
        ((byte & 0x07) << 18) |
        ((bytes[offset + 1] & 0x3f) << 12) |
        ((bytes[offset + 2] & 0x3f) << 6) |
        (bytes[offset + 3] & 0x3f);
      return { codepoint, bytesRead: 4 };
    }
  }

  return { codepoint: null, bytesRead: 1 };
}

/**
 * Convert PSF glyph data to Character
 */
function glyphToCharacter(
  glyphData: Uint8Array,
  srcWidth: number,
  srcHeight: number,
  targetWidth: number,
  targetHeight: number,
  anchor: PsfImportOptions["anchor"]
): Character {
  // Parse source bitmap (MSB first, row-major)
  const bytesPerRow = Math.ceil(srcWidth / 8);
  const srcPixels: boolean[][] = [];

  for (let y = 0; y < srcHeight; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < srcWidth; x++) {
      const byteIndex = y * bytesPerRow + Math.floor(x / 8);
      const bitIndex = 7 - (x % 8);

      const byte = glyphData[byteIndex] ?? 0;
      row.push((byte & (1 << bitIndex)) !== 0);
    }
    srcPixels.push(row);
  }

  // Create target pixels
  const pixels: boolean[][] = Array.from({ length: targetHeight }, () =>
    Array(targetWidth).fill(false)
  );

  // Calculate offset based on anchor
  let offsetX = 0;
  let offsetY = 0;

  switch (anchor) {
    case "top-left":
      break;
    case "top-center":
      offsetX = Math.floor((targetWidth - srcWidth) / 2);
      break;
    case "top-right":
      offsetX = targetWidth - srcWidth;
      break;
    case "middle-left":
      offsetY = Math.floor((targetHeight - srcHeight) / 2);
      break;
    case "middle-center":
      offsetX = Math.floor((targetWidth - srcWidth) / 2);
      offsetY = Math.floor((targetHeight - srcHeight) / 2);
      break;
    case "middle-right":
      offsetX = targetWidth - srcWidth;
      offsetY = Math.floor((targetHeight - srcHeight) / 2);
      break;
    case "bottom-left":
      offsetY = targetHeight - srcHeight;
      break;
    case "bottom-center":
      offsetX = Math.floor((targetWidth - srcWidth) / 2);
      offsetY = targetHeight - srcHeight;
      break;
    case "bottom-right":
      offsetX = targetWidth - srcWidth;
      offsetY = targetHeight - srcHeight;
      break;
  }

  // Copy pixels
  for (let y = 0; y < srcHeight; y++) {
    for (let x = 0; x < srcWidth; x++) {
      const targetX = offsetX + x;
      const targetY = offsetY + y;

      if (targetX >= 0 && targetX < targetWidth && targetY >= 0 && targetY < targetHeight) {
        pixels[targetY][targetX] = srcPixels[y][x];
      }
    }
  }

  return { pixels };
}

/**
 * Convert PSF font to Character array
 */
export function psfToCharacters(
  font: PsfFont,
  options: PsfImportOptions
): {
  characters: Character[];
  config: CharacterSetConfig;
  importedCount: number;
  /** Codes of the range the font's Unicode table has no glyph for, left blank. None when going by glyph order. */
  missingCount: number;
} {
  const { targetWidth, targetHeight, startGlyph, endGlyph, anchor } = options;

  const config: CharacterSetConfig = {
    width: targetWidth,
    height: targetHeight,
    ...DEFAULT_BYTE_LAYOUT,
  };

  const characters: Character[] = [];
  let importedCount = 0;

  if (options.mapping === "unicode") {
    // The range is of codes: each takes the glyph the font's table gives it,
    // wherever that glyph is in the font. A console font's order is its
    // maker's, and going by it put letters at the wrong codes.
    let missingCount = 0;
    for (let code = startGlyph; code <= endGlyph; code++) {
      const glyphData = font.glyphs[font.unicodeMap?.get(code) ?? -1];
      if (!glyphData) {
        characters.push(clearCharacter(targetWidth, targetHeight));
        missingCount++;
        continue;
      }
      characters.push(glyphToCharacter(glyphData, font.header.width, font.header.height, targetWidth, targetHeight, anchor));
      importedCount++;
    }
    return { characters, config, importedCount, missingCount };
  }

  for (let i = startGlyph; i <= endGlyph && i < font.glyphs.length; i++) {
    const glyphData = font.glyphs[i];

    if (!glyphData) {
      characters.push(clearCharacter(targetWidth, targetHeight));
      continue;
    }

    const character = glyphToCharacter(
      glyphData,
      font.header.width,
      font.header.height,
      targetWidth,
      targetHeight,
      anchor
    );

    characters.push(character);
    importedCount++;
  }

  // Pad with empty characters if needed
  const expectedCount = endGlyph - startGlyph + 1;
  while (characters.length < expectedCount) {
    characters.push(clearCharacter(targetWidth, targetHeight));
  }

  return { characters, config, importedCount, missingCount: 0 };
}

/**
 * Check if a file is a valid PSF font
 */
export function isValidPsfFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return /\.(psf|psfu)(\.gz)?$/.test(name);
}

/**
 * Get PSF font information summary
 */
export function getPsfFontInfo(font: PsfFont): {
  version: PsfVersion;
  dimensions: string;
  glyphCount: number;
  hasUnicode: boolean;
} {
  return {
    version: font.header.version,
    dimensions: `${font.header.width}x${font.header.height}`,
    glyphCount: font.header.glyphCount,
    hasUnicode: font.header.hasUnicodeTable,
  };
}
