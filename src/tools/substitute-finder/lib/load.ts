/**
 * Loading the footprint table.
 *
 * Fetched from public/ rather than imported, for the same reason the evidence
 * layer exists at all: 2,595 rows is 871 KB, and bundling it would put it in
 * the client graph of a page most visitors never open. Follows the pattern
 * src/tools/ide/lib/rom-loader.ts uses for machine ROMs - fetch, then hold it
 * in a module-level promise so a second visit costs nothing.
 *
 * @module tools/substitute-finder/lib/load
 */
import type { SubstitutionCandidate, Socket } from "@/tools/substitute-finder/lib/substitution/search";
import { fetchJsonOnce, forgetFetchedJson } from "@/core/lib/fetchJson";
import type { ConsensusTier } from "@/resources/datasheets/lib/load";

/**
 * One row of the substitution table, as the importer writes it: a part, a
 * package, and the pin names the corpus's sheets agree on for it.
 *
 * Names are joined rather than an array - at ~3,000 rows the brackets and
 * quotes are most of the file, and the table is loaded whole because the
 * search compares every candidate against the socket.
 */
export interface FootprintRow {
  key: string;
  part: string;
  pins: number;
  /** Canonical pin names, pin 1 first, "|"-joined */
  names: string;
  category: string;
  categoryClass: string;
  description?: string;
  code?: string;
  depth?: number;
  width?: number;
  tier: ConsensusTier;
  vendors: string;
}

export const FOOTPRINTS_URL = "/data/corpus/footprints.json";

/** What the page and the agent tools say when the table did not arrive. The cause goes to the console. */
export const FOOTPRINTS_LOAD_ERROR = "The footprint table could not be loaded. Try again, or reload the page.";

export function toCandidate(row: FootprintRow): SubstitutionCandidate {
  return {
    key: row.key,
    part: row.part,
    pinCount: row.pins,
    names: row.names.split("|"),
    category: row.category,
    categoryClass: row.categoryClass,
    tier: row.tier,
    vendors: row.vendors ? row.vendors.split(",") : [],
    ...(row.description ? { description: row.description } : {}),
    ...(row.code ? { functionCode: row.code } : {}),
    ...(row.depth !== undefined ? { memDepth: row.depth } : {}),
    ...(row.width !== undefined ? { memWidthBits: row.width } : {}),
  };
}

export function toSocket(row: FootprintRow): Socket {
  return {
    part: row.part,
    pinCount: row.pins,
    names: row.names.split("|"),
    category: row.category,
    ...(row.code ? { functionCode: row.code } : {}),
    ...(row.depth !== undefined ? { memDepth: row.depth } : {}),
    ...(row.width !== undefined ? { memWidthBits: row.width } : {}),
  };
}

/**
 * The table, fetched once per page load.
 *
 * A failed fetch clears the cached promise so a retry can succeed - the table
 * is a static file, and the usual reason to miss it is being offline.
 */
export function loadFootprints(fetcher: typeof fetch = fetch): Promise<FootprintRow[]> {
  return fetchJsonOnce<FootprintRow[]>(FOOTPRINTS_URL, fetcher);
}

/** Test seam: forget what was loaded. */
export function resetFootprints(): void {
  forgetFetchedJson(FOOTPRINTS_URL);
}

/**
 * Every package of the part named outright, by its name or its key.
 *
 * What a link with a part in it and the agent's `finder_choose_part` both ask:
 * not a search, which offers near misses, but that part or nothing. One row
 * for each package it comes in.
 */
export function findPackages(rows: readonly FootprintRow[], part: string): FootprintRow[] {
  const wanted = part.trim().toUpperCase();
  if (!wanted) return [];
  return rows.filter((row) => row.part.toUpperCase() === wanted || row.key === wanted);
}

/** How many matches the search box lists. More than that is a search to narrow, not a list to read. */
export const SEARCH_LIMIT = 25;

/**
 * Rows matching what someone typed, best first.
 *
 * Exact part number, then prefix, then anywhere in the part number or the
 * description. A part with several packages appears once per package, because
 * which socket is on the board is the question being asked.
 */
export function searchRows(rows: readonly FootprintRow[], query: string, limit = SEARCH_LIMIT): FootprintRow[] {
  const q = query.trim().toUpperCase();
  if (q.length < 2) return [];
  const scored: Array<{ row: FootprintRow; score: number }> = [];
  for (const row of rows) {
    const part = row.part.toUpperCase();
    let score: number;
    if (part === q || row.key === q) score = 0;
    else if (part.startsWith(q) || row.key.startsWith(q)) score = 1;
    else if (part.includes(q)) score = 2;
    else if ((row.description ?? "").toUpperCase().includes(q)) score = 3;
    else continue;
    scored.push({ row, score });
  }
  scored.sort(
    (a, b) => a.score - b.score || a.row.part.localeCompare(b.row.part) || a.row.pins - b.row.pins,
  );
  return scored.slice(0, limit).map((s) => s.row);
}
