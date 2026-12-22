/**
 * The glyphs of the BCD-to-seven-segment decoders: the segments, a to g,
 * that are lit for each of the inputs 0 to 15.
 *
 * Two families share one function table but for two characters (TI's sheet
 * for the '246 to '249 says so in as many words): the '46A, '47A, '48, '49
 * and 'LS47 to 'LS49 compose the 6 and the 9 without tails, the '246 to '249
 * and 'LS247 to 'LS249 with them, and all the rest, the patterns for inputs
 * above nine included, is identical. Each decoder kept a table of its own,
 * and they had come apart: the 46 and the 47 differ in output voltage only,
 * and lit different segments for 10 to 13.
 */

export const SEGMENTS = ["a", "b", "c", "d", "e", "f", "g"] as const;

/** '46A, '47A, '48, '49, 'LS47, 'LS48, 'LS49: the 6 without its top bar, the 9 without its bottom one. */
export const LIT_WITHOUT_TAILS: readonly string[] = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "cdefg", "abc", "abcdefg", "abcfg", "deg", "cdg", "bfg", "adfg", "defg", ""];

/** '246 to '249, 'LS247 to 'LS249: the same, but for the tails of the 6 and the 9. */
export const LIT_WITH_TAILS: readonly string[] = LIT_WITHOUT_TAILS.map((glyph, code) => (code === 6 ? "acdefg" : code === 9 ? "abcdfg" : glyph));

/** For each input, the seven levels a to g: `lit` where the glyph lights the segment, and the other level where it does not. */
export const segmentLevels = (glyphs: readonly string[], lit: boolean): boolean[][] =>
  glyphs.map((glyph) => SEGMENTS.map((segment) => glyph.includes(segment) === lit));
