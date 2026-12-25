/**
 * The 72 databooks the corpus was cut from, as citations.
 *
 * A folder name carries the year and the title; the publisher comes from the
 * corpus's own schema/databook_publishers.json, which exists because reading
 * it off the folder yields "IC15" (a Philips catalogue number) and "SSD-283"
 * (an RCA document number) as publishers for 1,279 files. That table also
 * overrides four folder names and is right each time - both "Philips" books
 * are Signetics-branded, and 1982_MOS_Technology is Commodore.
 *
 * Three folders carry no year at all, including the largest, so a year is
 * optional in a citation rather than assumed.
 *
 * @module scripts/corpus/databooks
 */
import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { Databook } from "./types";

/** Underscores to spaces, and the leading year off the front. */
function titleOf(folder: string, year: number | undefined): string {
  const withoutYear = year ? folder.replace(/^\d{4}_/, "") : folder;
  return withoutYear.replace(/_/g, " ").trim();
}

/** What a book's publisher reads when the corpus's table does not give one. */
const NO_PUBLISHER = "Unknown";

export function loadDatabooks(root: string, db: DatabaseSync): Databook[] {
  const table = path.join(root, "schema", "databook_publishers.json");
  // Said, where it was silent: without the table every citation reads "Unknown <title>".
  if (!fs.existsSync(table)) console.warn(`[import:corpus] ${table} is missing: every databook's publisher will read "${NO_PUBLISHER}".`);
  const publishers: Record<string, string> = fs.existsSync(table)
    ? (JSON.parse(fs.readFileSync(table, "utf8")).publishers ?? {})
    : {};

  // devices.rel is a corpus-relative path whose first segment is the book.
  const rows = db
    .prepare(
      `SELECT substr(rel, 1, instr(rel, '/') - 1) AS folder, COUNT(*) AS devices
         FROM devices WHERE instr(rel, '/') > 0
        GROUP BY folder ORDER BY folder`,
    )
    .all() as Array<{ folder: string; devices: number }>;

  return rows.map(({ folder, devices }) => {
    const match = /^(\d{4})_/.exec(folder);
    const year = match ? Number(match[1]) : undefined;
    const book: Databook = {
      id: folder,
      title: titleOf(folder, year),
      publisher: publishers[folder] ?? NO_PUBLISHER,
      devices,
    };
    if (year !== undefined) book.year = year;
    return book;
  });
}

/** How many databooks there are, and how many lack a year or a publisher: the importer's report line. */
export function databooksSummary(databooks: Databook[]): string {
  const noYear = databooks.filter((book) => !book.year).length;
  const noPublisher = databooks.filter((book) => book.publisher === NO_PUBLISHER).length;
  return `${databooks.length} (${noYear} with no year in the folder name, ${noPublisher} with no publisher)`;
}

/**
 * A one-line citation: publisher, title and year where there is one.
 *
 * This is what goes in a provenance `source` string, and it is as far as the
 * site goes - the corpus is copyrighted vendor datasheets with no licence, so
 * naming the book that documents a part is the half that can be published.
 */
export function citeDatabook(book: Databook | undefined, id: string): string {
  if (!book) return id;
  // Most folder names already start with the publisher, so naming it again
  // reads "SGS-THOMSON SGS-THOMSON Low Power Schottky TTL...".
  const head = book.title.toLowerCase().startsWith(book.publisher.toLowerCase())
    ? book.title
    : `${book.publisher} ${book.title}`;
  return book.year ? `${head} (${book.year})` : head;
}
