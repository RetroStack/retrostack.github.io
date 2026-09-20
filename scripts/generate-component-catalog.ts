/**
 * Component catalog seed generator.
 *
 * Joins research/WebGAL/lists/unified_ic_catalog.json (401 vintage ICs with
 * pinouts, per-manufacturer part numbers and specs) with the datasheet
 * download report (which URLs were alive when last fetched) and the logic
 * simulator's on-disk 74xx device list, and emits one generated data file
 * per category under src/resources/catalog/lib/data/.
 *
 * Rules encoded here:
 * - ids become slugs; ids describing families ("2114 family (e.g. ...)",
 *   "A / B" alternations) become kind: "family" entries (R4)
 * - empty pinouts are emitted as absent sections, never as [] (R5)
 * - datasheet URLs whose last download attempt failed are dropped (R3),
 *   as are URLs the live vetting run found hard-dead (404/400), recorded
 *   in scripts/pruned-datasheet-urls.json; URLs neither source has judged
 *   are kept for the next vetting run
 * - nothing starts confirmed: every populated section is stamped
 *   unconfirmed with its source
 * - sections an operator already confirmed in the existing data files
 *   survive regeneration (content and stamp are preserved)
 *
 * Usage: npm run generate:catalog   (requires the research/ corpus)
 */
import fs from "node:fs";
import path from "node:path";
import { emitDataFile, listExistingCategories, readDataFile, refreshIndexFile } from "./catalog-emit";
import { readOverlay } from "./corpus/emit";
import { mergeOverlay } from "./corpus/reconcile";
import { writeConflictReport } from "./corpus/conflict-report";
import { slugify } from "../src/resources/catalog/lib/slug";
import { validateCatalog } from "../src/resources/catalog/lib/validate";
import type {
  ComponentEntry,
  ComponentCategory,
  SectionProvenance,
  ProvenanceSection,
  SpecItem,
} from "../src/resources/catalog/lib/types";

const ROOT = process.cwd();
const CATALOG_JSON = path.join(ROOT, "research", "WebGAL", "lists", "unified_ic_catalog.json");
const REPORT_JSON = path.join(ROOT, "research", "WebGAL", "datasheets", "download-report.json");
const PRUNED_JSON = path.join(ROOT, "scripts", "pruned-datasheet-urls.json");
const DEVICES_DIR = path.join(ROOT, "src", "tools", "logic", "lib", "devices", "74xx");

interface SourceItem {
  id: string;
  part_numbers: Array<{ part: string; manufacturer: string }>;
  category: string;
  subcategory?: string | null;
  technology?: string | null;
  description: string;
  notes?: string | null;
  similar_parts?: string | null;
  era?: string | null;
  organization?: string | null;
  capacity_bits?: number | string | null;
  pin_count?: number | null;
  packages?: string[] | null;
  pinout?: string[] | null;
  vcc?: string | null;
  vpp?: string | null;
  speed?: string | null;
  datasheet_urls?: string[] | null;
  commonality?: string | null;
  availability?: string | null;
}

const GROUP_TO_CATEGORY: Record<string, ComponentCategory> = {
  logic_74ls: "logic",
  rom: "rom",
  sram: "sram",
  dram: "dram",
};

/** Categories with no group in the seed: their committed file is the seed. */
const HAND_SEEDED: ComponentCategory[] = ["cpu", "support"];

const FAMILY_MARKERS = /family|generic|variants?|compatibles?|various|xxx|e\.g\./i;

function classifyKind(id: string): "part" | "family" {
  return FAMILY_MARKERS.test(id) || id.includes("/") ? "family" : "part";
}

function unconfirmed(source: string): SectionProvenance {
  return { status: "unconfirmed", confidence: "medium", source };
}

function loadFailedUrls(): Set<string> {
  const report = JSON.parse(fs.readFileSync(REPORT_JSON, "utf8"));
  const failed = new Set<string>();
  for (const result of report.results ?? []) {
    if (result.status === "failed" && result.url) failed.add(result.url);
  }
  // URLs the live vetting run (check-datasheet-links.mjs) found hard-dead.
  // Without this the prune would resurrect on every regeneration.
  const pruned = JSON.parse(fs.readFileSync(PRUNED_JSON, "utf8"));
  for (const url of pruned.urls ?? []) failed.add(url);
  return failed;
}

/** The simulator's 74xx device types, from the on-disk file names. */
function loadSimulatorDeviceIds(): Set<string> {
  const ids = new Set<string>();
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
      if (name.isDirectory()) walk(path.join(dir, name.name));
      else if (/^74.*\.tsx$/.test(name.name)) ids.add(name.name.replace(/\.tsx$/, "").toUpperCase());
    }
  };
  walk(DEVICES_DIR);
  return ids;
}

function buildSpecs(item: SourceItem): SpecItem[] {
  const specs: SpecItem[] = [];
  if (item.vcc) specs.push({ label: "Supply voltage", value: item.vcc });
  if (item.vpp) specs.push({ label: "Programming voltage", value: item.vpp });
  if (item.speed) specs.push({ label: "Speed", value: item.speed });
  if (item.era) specs.push({ label: "Era", value: item.era });
  if (item.packages?.length) specs.push({ label: "Packages", value: item.packages.join(", ") });
  return specs;
}

function toEntry(
  item: SourceItem,
  category: ComponentCategory,
  failedUrls: Set<string>,
  deviceIds: Set<string>,
): ComponentEntry {
  const catalogSource = "unified_ic_catalog.json";
  const provenance: ComponentEntry["provenance"] = {
    description: unconfirmed(catalogSource),
  };

  const entry: ComponentEntry = {
    slug: slugify(item.id),
    id: item.id,
    kind: classifyKind(item.id),
    category,
    subcategory: item.subcategory ?? undefined,
    technology: item.technology ?? undefined,
    description: item.description,
    notes: item.notes ?? undefined,
    partNumbers: item.part_numbers,
    era: item.era ?? undefined,
    organization: item.organization ?? undefined,
    capacityBits: item.capacity_bits ?? undefined,
    pinCount: item.pin_count ?? undefined,
    packages: item.packages ?? undefined,
    datasheets: [],
    replacements: [],
    similarParts: item.similar_parts ?? undefined,
    commonality: item.commonality ?? undefined,
    availability: item.availability ?? undefined,
    provenance,
  };

  // Empty pinouts stay absent (R5)
  if (item.pinout && item.pinout.length > 0) {
    entry.pinout = item.pinout;
    provenance.pinout = unconfirmed(catalogSource);
  }

  const specs = buildSpecs(item);
  if (specs.length > 0) {
    entry.specs = specs;
    provenance.specs = unconfirmed(catalogSource);
  }

  const liveUrls = (item.datasheet_urls ?? []).filter((url) => url.startsWith("https://") && !failedUrls.has(url));
  if (liveUrls.length > 0) {
    entry.datasheets = liveUrls.map((url) => ({ url }));
    provenance.datasheets = unconfirmed("download-report.json");
  }

  const deviceId = item.id.toUpperCase();
  if (deviceIds.has(deviceId)) {
    entry.simulatorDeviceId = deviceId;
  }

  return entry;
}

/**
 * Carry confirmed sections (content + stamp) from the previous generation
 * forward, so re-running the generator never destroys operator confirmations.
 */
function preserveConfirmations(fresh: ComponentEntry[], previous: ComponentEntry[]): void {
  const previousBySlug = new Map(previous.map((e) => [e.slug, e]));
  const CONTENT_OF_SECTION: Record<ProvenanceSection, keyof ComponentEntry> = {
    description: "description",
    pinout: "pinout",
    howItWorks: "howItWorks",
    functionTable: "functionTable",
    specs: "specs",
    replacements: "replacements",
    datasheets: "datasheets",
    citations: "citations",
  };

  for (const entry of fresh) {
    const old = previousBySlug.get(entry.slug);
    if (!old) continue;
    // Hand-authored sections have no seed equivalent - carry them wholesale.
    if (old.howItWorks !== undefined && entry.howItWorks === undefined) {
      entry.howItWorks = old.howItWorks;
      entry.provenance.howItWorks = old.provenance.howItWorks;
    }
    if (old.functionTable !== undefined && entry.functionTable === undefined) {
      entry.functionTable = old.functionTable;
      entry.provenance.functionTable = old.provenance.functionTable;
    }
    // Hand-authored replacements only. The corpus's own rows are re-derived
    // on every run, so carrying them forward here would make one it stopped
    // documenting impossible to retract.
    const handAuthored = old.replacements.filter((r) => !r.attested);
    if (handAuthored.length > 0 && entry.replacements.length === 0) {
      entry.replacements = handAuthored;
      entry.provenance.replacements = old.provenance.replacements;
    }
    for (const section of Object.keys(old.provenance) as ProvenanceSection[]) {
      const stamp = old.provenance[section];
      if (stamp?.status === "confirmed") {
        const field = CONTENT_OF_SECTION[section];
        (entry as unknown as Record<string, unknown>)[field] = old[field];
        entry.provenance[section] = stamp;
      }
    }
  }
}

function main() {
  if (!fs.existsSync(CATALOG_JSON)) {
    console.error(`Missing ${CATALOG_JSON} - the generator needs the research/ corpus checked out.`);
    process.exit(1);
  }

  const source = JSON.parse(fs.readFileSync(CATALOG_JSON, "utf8"));
  const failedUrls = loadFailedUrls();
  const deviceIds = loadSimulatorDeviceIds();
  const existing = new Set(listExistingCategories());

  const all: ComponentEntry[] = [];
  const byCategory = new Map<ComponentCategory, ComponentEntry[]>();

  for (const [group, categoryName] of Object.entries(GROUP_TO_CATEGORY)) {
    const items: SourceItem[] = source.groups[group]?.items ?? [];
    const entries = items.map((item) => toEntry(item, categoryName, failedUrls, deviceIds));
    if (existing.has(categoryName)) {
      preserveConfirmations(entries, readDataFile<ComponentEntry>(categoryName));
    }
    byCategory.set(categoryName, entries);
    all.push(...entries);
  }

  // cpu and support are hand-seeded: unified_ic_catalog.json has no group for
  // them, so their committed file IS their seed. Reading them back in is what
  // puts the Z80 and the 6502 within reach of the corpus merge below; without
  // it 22 of 423 entries were unreachable by this generator entirely.
  for (const categoryName of HAND_SEEDED) {
    if (!existing.has(categoryName)) continue;
    const entries = readDataFile<ComponentEntry>(categoryName);
    byCategory.set(categoryName, entries);
    all.push(...entries);
  }

  // The datasheet corpus, through its committed overlay. Absent on a clone
  // that has never run the importer, which is fine - it only ever adds.
  const overlay = readOverlay();
  if (overlay) {
    const { stats, conflicts } = mergeOverlay(all, overlay);
    writeConflictReport(conflicts, overlay);
    console.log(
      `corpus: ${stats.matched} entries matched, +${stats.partNumbersAdded} attested part numbers, ` +
        `+${stats.replacementsAdded} replacements, ${stats.citationsAdded} citations`,
    );
    console.log(
      `        pinouts: ${stats.pinoutsConfirmed} corroborated, ${stats.pinoutsReplaced} replaced, ` +
        `${stats.pinoutsSupplied} supplied, ${stats.conflicts} conflicts -> docs/pinout-conflicts.md`,
    );
    console.log(
      `        specs: ${stats.supplyRangesWritten} supply ranges, ${stats.specsFilled} speeds filled`,
    );
  } else {
    console.log("corpus: no overlay committed - run `npm run import:corpus` with the corpus present.");
  }

  const problems = validateCatalog(all);
  if (problems.length > 0) {
    console.error(`Generated catalog fails validation (${problems.length} problems):`);
    for (const p of problems.slice(0, 20)) console.error(`  - ${p}`);
    process.exit(1);
  }

  for (const [category, entries] of byCategory) {
    emitDataFile(category, entries);
    console.log(`${category}: ${entries.length} entries`);
  }

  // Refresh the slug index and the list index over every category, including
  // the hand-seeded cpu/support files this generator does not produce.
  refreshIndexFile();
  const allSlugs: string[] = [];
  for (const category of listExistingCategories()) {
    for (const entry of readDataFile<ComponentEntry>(category)) allSlugs.push(entry.slug);
  }
  fs.writeFileSync(
    path.join(ROOT, "src", "resources", "catalog", "lib", "data", "slugs.ts"),
    `/**
 * GENERATED FILE - do not edit by hand.
 *
 * The catalog's slug index: every entry's URL slug, importable without
 * pulling the full catalog data in - the device showcase uses it to decide
 * which devices get a "view in catalog" link. Regenerated with the data
 * files by the catalog scripts.
 */

export const CATALOG_SLUGS: ReadonlySet<string> = new Set(${JSON.stringify(allSlugs, null, 2)});
`,
  );
  console.log(`Total: ${all.length} generated entries, ${allSlugs.length} slugs indexed, validation clean.`);
}

main();
