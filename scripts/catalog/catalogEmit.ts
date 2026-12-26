/**
 * Shared emitter for the component catalog's generated data files.
 *
 * Both generateCatalog.ts and confirmComponent.ts write data
 * files through this one formatter, so a confirmation run produces the same
 * bytes the generator would - only the provenance stamps differ. The array
 * literal is pure JSON, which is what lets confirmComponent.ts read a data
 * file back with JSON.parse.
 */
import fs from "node:fs";
import path from "node:path";
import { toIndexEntry } from "@/resources/catalog/lib/search";
import type { CatalogIndexEntry, ComponentEntry, SectionProvenance } from "@/resources/catalog/lib/types";

export const DATA_DIR = path.join(process.cwd(), "src", "resources", "catalog", "lib", "data");

export const CATEGORY_EXPORTS: Record<string, string> = {
  logic: "LOGIC_COMPONENTS",
  rom: "ROM_COMPONENTS",
  sram: "SRAM_COMPONENTS",
  dram: "DRAM_COMPONENTS",
  cpu: "CPU_COMPONENTS",
  support: "SUPPORT_COMPONENTS",
};

export function dataFilePath(category: string): string {
  return path.join(DATA_DIR, `${category}.ts`);
}

export function emitDataFile(category: string, entries: unknown[]): void {
  const exportName = CATEGORY_EXPORTS[category];
  if (!exportName) throw new Error(`Unknown catalog category: ${category}`);

  const body = JSON.stringify(entries, null, 2);
  const content = `/**
 * GENERATED FILE - do not edit by hand.
 *
 * Seeded by scripts/catalog/generateCatalog.ts from
 * research/WebGAL/lists/unified_ic_catalog.json; provenance confirmations
 * are stamped by scripts/catalog/confirmComponent.ts. Regenerating overwrites
 * everything except sections whose provenance an operator confirmed.
 */
import type { ComponentEntry } from "@/resources/catalog/lib/types";

export const ${exportName}: ComponentEntry[] = ${body};
`;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(dataFilePath(category), content);
}

/**
 * Rebuild the list index from whatever is on disk, across every category.
 *
 * Called by both writers: the generator after it emits, and confirmComponent
 * after it stamps - a confirmation flips CatalogIndexEntry.confirmed, so an
 * index that is not refreshed leaves a stale "Unverified" badge on the card.
 */
export function refreshIndexFile(): void {
  emitIndexFile(readAllEntries().map((entry): CatalogIndexEntry => toIndexEntry(entry)));
}

/**
 * Emit the list view's index: the projection of every entry that a card draws
 * and a filter matches on. Written as its own module so the list page, which
 * is a client component, never imports the data files themselves.
 */
export function emitIndexFile(entries: unknown[]): void {
  const content = `/**
 * GENERATED FILE - do not edit by hand.
 *
 * The catalog's list index - one row per entry, carrying only what the list
 * view renders and filters on. Importable without pulling the full catalog
 * data in, which is the whole point: the list page is a client component.
 * Regenerated with the data files by the catalog scripts.
 */
import type { CatalogIndexEntry } from "@/resources/catalog/lib/types";

export const CATALOG_INDEX: CatalogIndexEntry[] = ${JSON.stringify(entries, null, 2)};
`;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, "index-entries.ts"), content);
}

/**
 * Read a generated data file's entry array back out.
 */
export function readDataFile<T = unknown>(category: string): T[] {
  const file = dataFilePath(category);
  const text = fs.readFileSync(file, "utf8");
  const start = text.indexOf("= [");
  const end = text.lastIndexOf("];");
  if (start === -1 || end === -1) {
    throw new Error(`${file} does not look like a generated catalog data file`);
  }
  return JSON.parse(text.slice(start + 2, end + 1));
}

/** Every entry of every category that has a data file, the hand-seeded ones included. */
export function readAllEntries(): ComponentEntry[] {
  return listExistingCategories().flatMap((category) => readDataFile<ComponentEntry>(category));
}

/**
 * The slug index's source: every entry's URL slug, and the entries that
 * describe each part of the datasheet corpus, importable without pulling the
 * catalog data in.
 */
export function slugsFileSource(entries: readonly Pick<ComponentEntry, "slug" | "corpusKey">[]): string {
  const slugs = entries.map((entry) => entry.slug);
  const byCorpusKey = new Map<string, string[]>();
  for (const entry of entries) {
    if (entry.corpusKey) byCorpusKey.set(entry.corpusKey, [...(byCorpusKey.get(entry.corpusKey) ?? []), entry.slug]);
  }
  const corpusKeyLines = [...byCorpusKey].map(([key, named]) => `  [${JSON.stringify(key)}, [${named.map((slug) => JSON.stringify(slug)).join(", ")}]],\n`);

  return `/**
 * GENERATED FILE - do not edit by hand.
 *
 * The catalog's slug index: every entry's URL slug, importable without
 * pulling the full catalog data in - the device showcase uses it to decide
 * which devices get a "view in catalog" link. Regenerated with the data
 * files by the catalog scripts.
 */

export const CATALOG_SLUGS: ReadonlySet<string> = new Set(${JSON.stringify(slugs, null, 2)});

/**
 * The entries that describe each part of the datasheet corpus, by the
 * corpus's part key. One part there can be several entries here, one for
 * each vendor's number, and an entry's slug need not be the key in lower
 * case: the pages that come from the corpus find the catalogue through this.
 */
export const CORPUS_KEY_SLUGS: ReadonlyMap<string, readonly string[]> = new Map([
${corpusKeyLines.join("")}]);
`;
}

/** Write the slug index over every category. Returns how many slugs it holds. */
export function emitSlugsFile(): number {
  const entries = readAllEntries();
  fs.writeFileSync(path.join(DATA_DIR, "slugs.ts"), slugsFileSource(entries));
  return entries.length;
}

/** The stamp on a section nobody has confirmed: where it came from, and how far to believe it. */
export function unconfirmed(source: string, confidence: "high" | "medium" | "low" = "medium"): SectionProvenance {
  return { status: "unconfirmed", confidence, source };
}

export function listExistingCategories(): string[] {
  if (!fs.existsSync(DATA_DIR)) return [];
  return fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.endsWith(".ts"))
    .map((f) => f.replace(/\.ts$/, ""))
    .filter((c) => c in CATEGORY_EXPORTS);
}
