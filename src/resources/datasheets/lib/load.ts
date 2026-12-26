/**
 * The datasheet corpus, as the browser reads it.
 *
 * An index of every part the corpus documents, fetched once, and a shard per
 * ~40 parts fetched when one is opened. Neither is bundled: 2,533 parts with
 * every vendor's reading of them is 7 MB, and giving each one a static page
 * would cost roughly 470 MB of build output and about the same again in new
 * git objects on every deploy, because the site publishes by committing to a
 * gh-pages branch that keeps its history.
 *
 * @module resources/datasheets/lib/load
 */

import { fetchJsonOnce, forgetFetchedJson } from "@/core/lib/fetchJson";

export interface DatabookRow {
  id: string;
  title: string;
  publisher: string;
  /** Three of the 74 books carry no year, including the largest */
  year?: number;
  devices: number;
}

/** How a pinout's agreement stands across the sheets that document a part. The importer writes it; nothing else declares it. */
export type ConsensusTier =
  /** Two or more independent vendors, all agreeing pin for pin */
  | "unanimous"
  /** One sheet, every pin read off a page */
  | "single"
  /** More agree than disagree, but the corpus contradicts itself */
  | "contested"
  /** No majority - the corpus disagrees with itself and cannot be believed */
  | "split";

/** What each tier means, in a sentence a reader can act on. The Datasheets page and the Substitution Finder both say it. */
export const TIER_NOTE: Record<ConsensusTier, string> = {
  unanimous: "Two or more vendors read this pinout the same way.",
  single: "One datasheet. Nothing corroborates it.",
  contested: "Most sheets agree; at least one does not.",
  split: "The sheets disagree and none of them wins. Read the page.",
};

/** The badge each tier is shown in. */
export const TIER_CLASS: Record<ConsensusTier, string> = {
  unanimous: "bg-retro-cyan/15 text-retro-cyan",
  single: "bg-retro-navy text-gray-300",
  contested: "bg-retro-amber/15 text-retro-amber-text",
  split: "bg-retro-pink/15 text-retro-pink",
};

/** One row of the index the Datasheets page searches, as the importer writes it. */
export interface CorpusIndexRow {
  key: string;
  part: string;
  category: string;
  categoryClass: string;
  description: string;
  /** Distinct pin counts across this part's footprints */
  pins: number[];
  vendors: string[];
  tier: ConsensusTier;
  shard: string;
}

export interface CorpusIndex {
  databooks: DatabookRow[];
  parts: CorpusIndexRow[];
}

export interface CorpusFootprint {
  packageId: string;
  pinCount: number;
  names: string[];
  rawNames: string[];
  activeLow: Array<true | null>;
  fpHash: string;
  fpText: string;
  minConfidence: number;
  part: string;
  vendor: string;
  databook: string;
}

export interface CorpusPart {
  key: string;
  displayPart: string;
  canonDescription?: string;
  category: string;
  categoryClass: string;
  technology?: string;
  logicFamily?: string;
  functionCode?: string;
  units?: number;
  supplyMinV?: number;
  supplyMaxV?: number;
  speedNs?: number;
  memDepth?: number;
  memWidthBits?: number;
  partNumbers: Array<{
    part: string;
    vendor: string;
    vendorRaw: string;
    vendorSource: "datasheet" | "databook";
    databook: string;
  }>;
  footprints: CorpusFootprint[];
  tier: ConsensusTier;
  equivalents: Array<{ part: string; family?: string; vendor?: string; basis: string; databook: string }>;
}

/**
 * How many databooks the corpus was read from.
 *
 * The index lists them, and the page counts that list where it can. Its
 * heading and the route's description are written before the index is there,
 * and said 72 beside a list of 74. A test holds this to the index that ships.
 */
export const DATABOOK_COUNT = 74;

export const INDEX_URL = "/data/corpus/index.json";
const SHARD_URL_PREFIX = "/data/corpus/parts/";
export const shardUrl = (shard: string) => `${SHARD_URL_PREFIX}${shard}.json`;

/** The index, fetched once per page load; a failed fetch is tried again by the next caller. */
export function loadIndex(fetcher: typeof fetch = fetch): Promise<CorpusIndex> {
  return fetchJsonOnce<CorpusIndex>(INDEX_URL, fetcher);
}

/** One shard of parts, fetched once per page load. */
export function loadShard(shard: string, fetcher: typeof fetch = fetch): Promise<Record<string, CorpusPart>> {
  return fetchJsonOnce<Record<string, CorpusPart>>(shardUrl(shard), fetcher);
}

/** Test seam: forget everything fetched. */
export function resetCorpusCache(): void {
  // The index and the shards; the footprint table is the Substitute Finder's to forget.
  forgetFetchedJson((url) => url === INDEX_URL || url.startsWith(SHARD_URL_PREFIX));
}

export interface CorpusFilter {
  query?: string;
  categoryClass?: string | null;
  databook?: string | null;
  pinCount?: number | null;
}

/** How many parts the list shows at once, and how many more each "Show more" adds. */
export const PARTS_PAGE_SIZE = 200;

/**
 * A linear scan, deliberately.
 *
 * 2,533 rows of about 90 bytes is nothing to walk on a keystroke, and a search
 * library in the bundle would cost more than the data it indexes.
 *
 * `rows` stops at the limit, since that many cards is all a page should draw;
 * `total` is every match. The scan used to stop with the rows, so the only
 * count there was to show was the limit's own.
 */
export function filterParts(
  rows: readonly CorpusIndexRow[],
  filter: CorpusFilter,
  limit = PARTS_PAGE_SIZE,
): { rows: CorpusIndexRow[]; total: number } {
  const q = (filter.query ?? "").trim().toUpperCase();
  const out: CorpusIndexRow[] = [];
  let total = 0;
  for (const row of rows) {
    if (filter.categoryClass && row.categoryClass !== filter.categoryClass) continue;
    if (filter.pinCount && !row.pins.includes(filter.pinCount)) continue;
    if (q) {
      const hit =
        row.part.toUpperCase().includes(q) ||
        row.key.includes(q) ||
        row.description.toUpperCase().includes(q) ||
        row.vendors.some((v) => v.toUpperCase().includes(q));
      if (!hit) continue;
    }
    total++;
    if (out.length < limit) out.push(row);
  }
  return { rows: out, total };
}

/** A citation line, matching the one the importer writes into provenance. */
export function citeDatabook(book: DatabookRow | undefined, id: string): string {
  if (!book) return id;
  const head = book.title.toLowerCase().startsWith(book.publisher.toLowerCase())
    ? book.title
    : `${book.publisher} ${book.title}`;
  return book.year ? `${head} (${book.year})` : head;
}
