/**
 * What the catalog generator reads
 *
 * Its seed and its two lists of dead links. A file that was not there came
 * up as a raw ENOENT, and a group the seed did not have became an empty
 * category, written out, with "0 entries" in the log as the only sign.
 *
 * @module scripts/catalog/catalogSource
 */
import fs from "node:fs";

/** The JSON in `file`. Throws `Missing <file> - <why>` where it is not there: `why` says what it is, or how to get it. */
export function readJsonSource<T = unknown>(file: string, why: string): T {
  if (!fs.existsSync(file)) throw new Error(`Missing ${file} - ${why}`);
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

/** The items of one of the seed's groups. Throws for a group the seed does not have, and lists the ones it has. */
export function groupItems<T>(source: { groups?: Record<string, { items?: T[] } | undefined> }, group: string, file: string): T[] {
  const found = source.groups?.[group];
  if (!found) {
    const has = Object.keys(source.groups ?? {});
    throw new Error(
      `${file} has no group "${group}"; it has: ${has.length > 0 ? has.join(", ") : "none"}. A category generated from a missing group would be written out empty.`,
    );
  }
  return found.items ?? [];
}
