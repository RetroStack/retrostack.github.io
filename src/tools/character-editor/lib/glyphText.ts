/**
 * Characters as text: one row per line, "#" for a lit pixel and "." for a
 * dark one. It is how the agent tools read and draw glyphs, since a pixel
 * grid has no other form a language model can read or write.
 *
 * @module tools/character-editor/lib/glyphText
 */

import type { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";

const ON = "#";
const OFF = ".";

/** A character's rows as text, top first. */
export const characterRows = (character: Character): string[] => character.pixels.map((row) => row.map((pixel) => (pixel ? ON : OFF)).join(""));

/** A page of a set's characters as text: up to `limit` of them from `offset`, each with its place in the set. */
export const glyphPage = (characters: readonly Character[], offset: number, limit: number) =>
  characters.slice(offset, offset + limit).map((character, index) => ({ index: offset + index, rows: characterRows(character) }));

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

/**
 * Text set in the font, as Text Preview sets it: each character by its code,
 * and a code past the set's end drawn as character 0.
 */
export function textLines(characters: readonly Character[], text: string): (Character | null)[][] {
  return text.split("\n").map((line) => Array.from(line, (char) => {
    const code = char.charCodeAt(0);
    return code < characters.length ? characters[code]! : (characters[0] ?? null);
  }));
}

/**
 * Every character of the set in its order, `perLine` to a line: what Text
 * Preview's All Characters shows. By index and not through text, where
 * character 10 is a line break and was never drawn.
 */
export function allCharacterLines(characters: readonly Character[], perLine = 16): Character[][] {
  const lines: Character[][] = [];
  for (let start = 0; start < characters.length; start += perLine) lines.push(characters.slice(start, start + perLine));
  return lines;
}

/** Text set in the font, as rows of text: each line of the text becomes `height` rows. */
export function textRows(characters: readonly Character[], config: Pick<CharacterSetConfig, "width" | "height">, text: string): string[] {
  const blank = OFF.repeat(config.width);
  return textLines(characters, text).flatMap((line) =>
    Array.from({ length: config.height }, (_, row) => line.map((character) => (character ? characterRows(character)[row] ?? blank : blank)).join("")),
  );
}
