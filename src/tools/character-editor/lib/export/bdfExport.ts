/**
 * BDF export
 *
 * A character set written as a Glyph Bitmap Distribution Format font,
 * version 2.1: X11's text format for bitmap fonts, which `bdfImport.ts`
 * reads. Every character is written with a box the size of the whole cell at
 * the origin, so nothing has to be known of a baseline the set never had: the
 * font's ascent is its height and its descent is none.
 *
 * A character's ENCODING is its place in the set.
 *
 * @module tools/character-editor/lib/export/bdfExport
 */

import type { Character } from "@/tools/character-editor/lib/types";
import { packRow } from "@/tools/character-editor/lib/export/psfExport";

/** The resolution the font's sizes are given for, as X11's bitmap fonts give them. */
const RESOLUTION = 75;

export interface BdfExportOptions {
  /** The font's name, for its FONT line. */
  fontName: string;
}

/**
 * A name as a FONT line can hold it: one line, with nothing a reader could
 * take for the start of another. Line breaks and control characters become
 * spaces, and runs of spaces one.
 */
export function bdfFontName(name: string): string {
  return name.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim() || "Untitled";
}

/**
 * A character set as the text of a BDF font.
 *
 * @throws for a set with no characters: a font of no glyphs is not one.
 */
export function exportToBdf(characters: readonly Character[], config: { width: number; height: number }, options: BdfExportOptions): string {
  if (characters.length === 0) throw new Error("There are no characters to write.");
  const { width, height } = config;
  // The width in thousandths of the point size, at the resolution above: what SWIDTH is defined as.
  const scalableWidth = Math.round((width * 72000) / (height * RESOLUTION));

  const lines = [
    "STARTFONT 2.1",
    `FONT ${bdfFontName(options.fontName)}`,
    `SIZE ${height} ${RESOLUTION} ${RESOLUTION}`,
    `FONTBOUNDINGBOX ${width} ${height} 0 0`,
    "STARTPROPERTIES 2",
    `FONT_ASCENT ${height}`,
    "FONT_DESCENT 0",
    "ENDPROPERTIES",
    `CHARS ${characters.length}`,
  ];
  characters.forEach((character, index) => {
    lines.push(`STARTCHAR char${index}`, `ENCODING ${index}`, `SWIDTH ${scalableWidth} 0`, `DWIDTH ${width} 0`, `BBX ${width} ${height} 0 0`, "BITMAP");
    for (let y = 0; y < height; y++) {
      lines.push(
        packRow(character.pixels[y], width)
          .map((byte) => byte.toString(16).toUpperCase().padStart(2, "0"))
          .join(""),
      );
    }
    lines.push("ENDCHAR");
  });
  lines.push("ENDFONT", "");
  return lines.join("\n");
}
