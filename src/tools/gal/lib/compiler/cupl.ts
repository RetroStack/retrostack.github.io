/**
 * Telling a CUPL source from a GALasm one.
 *
 * WinCUPL saves its sources as .pld as well. One opens with header fields,
 * each a keyword, a value and a semicolon on a line of its own:
 *
 *   Name     AndGate ;
 *   PartNo   00 ;
 *   Device   g16v8a ;
 *
 * Two of these three are taken as a CUPL source. One alone is not: a word
 * like "Name" can open a line of anything.
 *
 * @module tools/gal/lib/compiler/cupl
 */

const HEADER_FIELD = /^[ \t]*(name|partno|device)[ \t]/i;

/** Whether a source opens as CUPL does. Each line is looked at once: the text is a file's. */
export function looksLikeCupl(source: string): boolean {
  const found = new Set<string>();
  for (const line of source.split("\n")) {
    const field = HEADER_FIELD.exec(line);
    if (field && line.includes(";")) found.add(field[1]!.toLowerCase());
    if (found.size >= 2) return true;
  }
  return false;
}
