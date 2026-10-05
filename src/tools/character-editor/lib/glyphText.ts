/**
 * Characters as text: one row per line, "#" for a lit pixel and "." for a
 * dark one. It is how the agent tools read and draw glyphs, since a pixel
 * grid has no other form a language model can read or write.
 *
 * @module tools/character-editor/lib/glyphText
 */

import type { Character } from "@/tools/character-editor/lib/types";

const ON = "#";
const OFF = ".";

/** A character's rows as text, top first. */
export const characterRows = (character: Character): string[] => character.pixels.map((row) => row.map((pixel) => (pixel ? ON : OFF)).join(""));

/**
 * A character from rows of text, or why the rows do not fit. "#", "X", "x",
 * "1" and "*" light a pixel; ".", " ", "0", "-" and "_" leave it dark.
 */
export function parseCharacterRows(rows: readonly string[], width: number, height: number): Character | string {
  if (rows.length !== height) return `A character has ${height} rows; ${rows.length} were given.`;
  const pixels: boolean[][] = [];
  for (const [index, row] of rows.entries()) {
    if (row.length !== width) return `Row ${index + 1} has ${row.length} pixels; a character is ${width} wide.`;
    const bits: boolean[] = [];
    for (const char of row) {
      if ("#Xx1*".includes(char)) bits.push(true);
      else if (". 0-_".includes(char)) bits.push(false);
      else return `Row ${index + 1} has "${char}"; use # for a lit pixel and . for a dark one.`;
    }
    pixels.push(bits);
  }
  return { pixels };
}
