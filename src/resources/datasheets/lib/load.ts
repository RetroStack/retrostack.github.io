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

export interface DatabookRow {
  id: string;
  title: string;
  publisher: string;
  /** Three of the 74 books carry no year, including the largest */
  year?: number;
  devices: number;
}

export type ConsensusTier = "unanimous" | "single" | "contested" | "split";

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
export const shardUrl = (shard: string) => `/data/corpus/parts/${shard}.json`;

let indexPending: Promise<CorpusIndex> | null = null;
const shardPending = new Map<string, Promise<Record<string, CorpusPart>>>();

async function getJson<T>(url: string, fetcher: typeof fetch): Promise<T> {
  const response = await fetcher(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return (await response.json()) as T;
}

export function loadIndex(fetcher: typeof fetch = fetch): Promise<CorpusIndex> {
  if (!indexPending) {
    indexPending = getJson<CorpusIndex>(INDEX_URL, fetcher).catch((error) => {
      indexPending = null;
      throw error;
    });
  }
  return indexPending;
}

export function loadShard(shard: string, fetcher: typeof fetch = fetch): Promise<Record<string, CorpusPart>> {
  let pending = shardPending.get(shard);
  if (!pending) {
    pending = getJson<Record<string, CorpusPart>>(shardUrl(shard), fetcher).catch((error) => {
      shardPending.delete(shard);
      throw error;
    });
    shardPending.set(shard, pending);
  }
  return pending;
}

/** Test seam: forget everything fetched. */
export function resetCorpusCache(): void {
  indexPending = null;
  shardPending.clear();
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
