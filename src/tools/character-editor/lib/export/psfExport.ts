/**
 * PSF2 export
 *
 * A character set written as a PC Screen Font, version 2: the Linux console's
 * font format, which `psfImport.ts` reads. A 32-byte little-endian header,
 * then every glyph as rows of whole bytes, leftmost pixel in the high bit and
 * the row padded on the right, then an optional Unicode table.
 *
 * The file has as many glyphs as the set has characters, in the set's order.
 *
 * @module tools/character-editor/lib/export/psfExport
 */

import type { Character } from "@/tools/character-editor/lib/types";

const PSF2_MAGIC = [0x72, 0xb5, 0x4a, 0x86];
const PSF2_HEADER_BYTES = 32;
const PSF2_HAS_UNICODE_TABLE = 0x01;
/** Ends a glyph's entry in the Unicode table. */
const PSF2_SEPARATOR = 0xff;

export interface PsfExportOptions {
  /**
   * Write a Unicode table that gives each glyph the code of its place in the
   * set: glyph 65 is U+0041. Off by default, because it is a claim about the
   * set, and a ROM's own order is often not Unicode's.
   */
  unicodeTable?: boolean;
}

/** A row of pixels as whole bytes, leftmost pixel in the high bit, padded on the right. */
export function packRow(row: readonly boolean[] | undefined, width: number): number[] {
  const bytes = new Array<number>(Math.ceil(width / 8)).fill(0);
  for (let x = 0; x < width; x++) {
    if (row?.[x]) bytes[x >> 3] |= 0x80 >> (x & 7);
  }
  return bytes;
}

/** The code of a glyph's place as UTF-8, or nothing for a place no single code has (a surrogate). */
function utf8(code: number): number[] {
  if (code >= 0xd800 && code <= 0xdfff) return [];
  return [...new TextEncoder().encode(String.fromCodePoint(code))];
}

/**
 * A character set as a PSF2 font file.
 *
 * @throws for a set with no characters: a font of no glyphs is not one.
 */
export function exportToPsf2(characters: readonly Character[], config: { width: number; height: number }, options: PsfExportOptions = {}): Uint8Array {
  if (characters.length === 0) throw new Error("There are no characters to write.");
  const { width, height } = config;
  const bytesPerGlyph = Math.ceil(width / 8) * height;

  const table: number[] = [];
  if (options.unicodeTable) {
    characters.forEach((_, index) => table.push(...utf8(index), PSF2_SEPARATOR));
  }

  const file = new Uint8Array(PSF2_HEADER_BYTES + characters.length * bytesPerGlyph + table.length);
  const view = new DataView(file.buffer);
  file.set(PSF2_MAGIC, 0);
  view.setUint32(4, 0, true); // version
  view.setUint32(8, PSF2_HEADER_BYTES, true);
  view.setUint32(12, options.unicodeTable ? PSF2_HAS_UNICODE_TABLE : 0, true);
  view.setUint32(16, characters.length, true);
  view.setUint32(20, bytesPerGlyph, true);
  view.setUint32(24, height, true);
  view.setUint32(28, width, true);

  let at = PSF2_HEADER_BYTES;
  for (const character of characters) {
    for (let y = 0; y < height; y++) {
      const row = packRow(character.pixels[y], width);
      file.set(row, at);
      at += row.length;
    }
  }
  file.set(table, at);
  return file;
}
