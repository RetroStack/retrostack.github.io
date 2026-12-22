/**
 * The zip a multi-set export saves: one file to a set, named after its set.
 *
 * Three exports build one (PNG sheets, reference sheets, source files), and
 * each named its entries by its own copy of the same rule. Two sets can come
 * to one name by it, or have one name outright, and an entry written twice is
 * kept once: a zip of three sets came out with two files and no word of it.
 *
 * @module tools/character-editor/lib/exports/zipEntries
 */

import { strToU8, zipSync } from "fflate";

/** One set's file in the zip. */
export interface SetFile {
  /** The set's name, which the file is named after. */
  setName: string;
  /** What follows the name: ".png", "_reference.pdf", ".h". */
  suffix: string;
  data: Blob | string;
}

/** A set's name as a file's: lower case, each run of anything but a letter or a digit one underscore. */
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

/**
 * The entry names for `files`, in their order and all different. A name
 * already given gets _2, _3 and so on before its suffix; a set whose name
 * leaves nothing (no Latin letter or digit in it) is "charset".
 */
export function zipEntryNames(files: readonly Pick<SetFile, "setName" | "suffix">[]): string[] {
  const given = new Set<string>();
  return files.map(({ setName, suffix }) => {
    const stem = slug(setName) || "charset";
    let name = `${stem}${suffix}`;
    for (let n = 2; given.has(name); n++) name = `${stem}_${n}${suffix}`;
    given.add(name);
    return name;
  });
}

/** The zip of `files`. Entries are stored, not packed: a PNG or a PDF is packed already. */
export async function zipOfSetFiles(files: readonly SetFile[]): Promise<Blob> {
  const names = zipEntryNames(files);
  const entries: Record<string, Uint8Array> = {};
  for (const [index, file] of files.entries()) {
    entries[names[index]!] = typeof file.data === "string" ? strToU8(file.data) : new Uint8Array(await file.data.arrayBuffer());
  }
  return new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], { type: "application/zip" });
}
