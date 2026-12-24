/**
 * Writing what the corpus knows into the repository.
 *
 * Two artifacts, for two readers:
 *
 * - `scripts/corpus-overlay.json` is what the catalog generator merges. It
 *   carries only the parts the catalogue already has entries for, because that
 *   is all the merge can use, and it is committed so a clone with no corpus
 *   can still run `npm run generate:catalog`.
 *
 * - `public/data/corpus/` is the evidence layer: every part through the gate,
 *   every vendor's reading of it, fetched at runtime rather than bundled.
 *   Giving each of those parts a static page would cost roughly 700 MB of
 *   `out/` and, since the deploy commits to a gh-pages branch that keeps its
 *   history, about the same again in new git objects on every deploy. As data
 *   they cost one route and a few megabytes.
 *
 * @module scripts/corpus/emit
 */
import fs from "node:fs";
import path from "node:path";
import { pinoutsAgree } from "../../src/resources/catalog/lib/signalNames";
import type { CorpusIndexRow } from "../../src/resources/datasheets/lib/load";
import type { FootprintRow } from "../../src/tools/substitute-finder/lib/load";
import { unpublishable, type PublishedFile } from "./publishable";
import { signalContextFor } from "./select";
import { byCodeUnit, type Databook, type Footprint, type Overlay, type PartFacts } from "./types";

export const OVERLAY_PATH = path.join(process.cwd(), "scripts", "corpus-overlay.json");
export const EVIDENCE_DIR = path.join(process.cwd(), "public", "data", "corpus");

/** How many shards the per-part evidence is split across. */
const SHARD_COUNT = 64;

/**
 * Which shard a part lands in.
 *
 * Hashed rather than keyed on the first characters: a third of the corpus's
 * part numbers begin "74", so a prefix bucket would put a third of the data in
 * one file and defeat the point of sharding.
 */
export function shardOf(key: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return (hash % SHARD_COUNT).toString(36).padStart(2, "0");
}

function indexRow(facts: PartFacts): CorpusIndexRow {
  return {
    key: facts.key,
    part: facts.displayPart,
    category: facts.category,
    categoryClass: facts.categoryClass,
    description: facts.canonDescription ?? "",
    pins: [...new Set(facts.footprints.map((f) => f.pinCount))].sort((a, b) => a - b),
    vendors: [...new Set(facts.partNumbers.map((p) => p.vendor))].sort(),
    tier: facts.tier,
    shard: shardOf(facts.key),
  };
}

/** Stable JSON: sorted keys are what makes a re-run diff cleanly. */
function stable(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function writeOverlay(overlay: Overlay): void {
  fs.mkdirSync(path.dirname(OVERLAY_PATH), { recursive: true });
  fs.writeFileSync(OVERLAY_PATH, stable(overlay));
}

export function readOverlay(): Overlay | null {
  if (!fs.existsSync(OVERLAY_PATH)) return null;
  return JSON.parse(fs.readFileSync(OVERLAY_PATH, "utf8")) as Overlay;
}

/**
 * The reading to publish for one package size: the largest group of sheets
 * that agree with each other. A part whose sheets split is still published -
 * the tier says so, and the search shows it - but the majority is what it is
 * compared on.
 */
function majorityFootprint(footprints: Footprint[], categoryClass: string): Footprint | null {
  if (footprints.length === 0) return null;
  const context = signalContextFor(categoryClass);
  const clusters: Footprint[][] = [];
  for (const candidate of footprints) {
    const home = clusters.find((c) => pinoutsAgree(c[0].names, candidate.names, context) !== "conflict");
    if (home) home.push(candidate);
    else clusters.push([candidate]);
  }
  clusters.sort((a, b) => b.length - a.length);
  return clusters[0][0];
}

export function buildFootprintTable(parts: PartFacts[]): FootprintRow[] {
  const rows: FootprintRow[] = [];
  for (const facts of parts) {
    const bySize = new Map<number, Footprint[]>();
    for (const footprint of facts.footprints) {
      const list = bySize.get(footprint.pinCount) ?? [];
      list.push(footprint);
      bySize.set(footprint.pinCount, list);
    }
    for (const [pins, footprints] of [...bySize].sort((a, b) => a[0] - b[0])) {
      const reading = majorityFootprint(footprints, facts.categoryClass);
      if (!reading) continue;
      const row: FootprintRow = {
        key: facts.key,
        part: facts.displayPart,
        pins,
        names: reading.names.join("|"),
        category: facts.category,
        categoryClass: facts.categoryClass,
        tier: facts.tier,
        vendors: [...new Set(footprints.map((f) => f.vendor))].sort().join(","),
      };
      if (facts.canonDescription) row.description = facts.canonDescription;
      if (facts.functionCode) row.code = facts.functionCode;
      if (facts.memDepth !== undefined) row.depth = facts.memDepth;
      if (facts.memWidthBits !== undefined) row.width = facts.memWidthBits;
      rows.push(row);
    }
  }
  return rows.sort((a, b) => byCodeUnit(a.key, b.key) || a.pins - b.pins);
}

export interface EvidenceStats {
  shards: number;
  parts: number;
  indexBytes: number;
  shardBytes: number;
  footprintRows: number;
  footprintBytes: number;
}

export function writeEvidence(parts: PartFacts[], databooks: Databook[]): EvidenceStats {
  const partsDir = path.join(EVIDENCE_DIR, "parts");
  fs.rmSync(EVIDENCE_DIR, { recursive: true, force: true });
  fs.mkdirSync(partsDir, { recursive: true });

  const buckets = new Map<string, PartFacts[]>();
  for (const facts of parts) {
    const shard = shardOf(facts.key);
    const bucket = buckets.get(shard) ?? [];
    bucket.push(facts);
    buckets.set(shard, bucket);
  }

  let shardBytes = 0;
  for (const [shard, bucket] of [...buckets].sort((a, b) => byCodeUnit(a[0], b[0]))) {
    bucket.sort((a, b) => byCodeUnit(a.key, b.key));
    const body = stable(Object.fromEntries(bucket.map((f) => [f.key, f])));
    fs.writeFileSync(path.join(partsDir, `${shard}.json`), body);
    shardBytes += Buffer.byteLength(body);
  }

  const indexBody = stable({
    databooks,
    parts: parts.map(indexRow).sort((a, b) => byCodeUnit(a.key, b.key)),
  });
  fs.writeFileSync(path.join(EVIDENCE_DIR, "index.json"), indexBody);

  const footprints = buildFootprintTable(parts);
  const footprintBody = stable(footprints);
  fs.writeFileSync(path.join(EVIDENCE_DIR, "footprints.json"), footprintBody);

  return {
    shards: buckets.size,
    parts: parts.length,
    indexBytes: Buffer.byteLength(indexBody),
    shardBytes,
    footprintRows: footprints.length,
    footprintBytes: Buffer.byteLength(footprintBody),
  };
}

export interface EvidenceCheck {
  /** What disagrees, a line each. Empty when the files agree. */
  problems: string[];
  /** Parts in the evidence index */
  parts: number;
  /** Shard files the index points at */
  shards: number;
  databooks: number;
}

/**
 * Whether what is committed agrees with itself, without the corpus.
 *
 * CI cannot see a gitignored 27 MB database, so the honest guarantee is not
 * "the artifacts reproduce" but "the artifacts agree with each other": every
 * overlay part is in the evidence index, every index row points at a shard
 * that exists and contains it, the two name the same databooks, and nothing is
 * published but citations and extracted facts (see `publishable.ts`).
 *
 * `import:corpus check` and the committed-evidence test both run this.
 */
export function checkEvidence(overlay: Overlay, evidenceDir: string = EVIDENCE_DIR): EvidenceCheck {
  const problems: string[] = [];
  const index = JSON.parse(fs.readFileSync(path.join(evidenceDir, "index.json"), "utf8")) as {
    databooks: Array<{ id: string }>;
    parts: Array<{ key: string; shard: string }>;
  };

  const indexed = new Map(index.parts.map((row) => [row.key, row.shard]));
  for (const facts of overlay.parts) {
    if (!indexed.has(facts.key)) problems.push(`overlay part ${facts.key} is not in the evidence index`);
  }

  const shardCache = new Map<string, Record<string, unknown>>();
  for (const row of index.parts) {
    if (row.shard !== shardOf(row.key)) {
      problems.push(`${row.key} is indexed in shard ${row.shard} but hashes to ${shardOf(row.key)}`);
      continue;
    }
    let shard = shardCache.get(row.shard);
    if (!shard) {
      const file = path.join(evidenceDir, "parts", `${row.shard}.json`);
      if (!fs.existsSync(file)) {
        problems.push(`shard ${row.shard} is indexed but missing`);
        continue;
      }
      shard = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
      shardCache.set(row.shard, shard);
    }
    if (!(row.key in shard)) problems.push(`${row.key} is indexed in shard ${row.shard} but not in it`);
  }

  const overlayBooks = new Set(overlay.databooks.map((b) => b.id));
  for (const book of index.databooks) {
    if (!overlayBooks.has(book.id)) problems.push(`evidence names databook ${book.id}, the overlay does not`);
  }

  // Nothing but citations and extracted facts: every key in every committed
  // file is one the importer is known to write, and no file is there that it
  // does not write.
  problems.push(...unpublishable("overlay", overlay));
  for (const entry of fs.readdirSync(evidenceDir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    const relative = path.relative(evidenceDir, file).split(path.sep).join("/");
    const kind: PublishedFile | null =
      relative === "index.json" ? "index" : relative === "footprints.json" ? "footprints" : /^parts\/[0-9a-z]+\.json$/.test(relative) ? "shard" : null;
    if (!kind) problems.push(`${relative} is in the evidence folder, and the importer writes no such file`);
    else problems.push(...unpublishable(kind, JSON.parse(fs.readFileSync(file, "utf8"))).map((problem) => `${relative}: ${problem}`));
  }

  return { problems, parts: index.parts.length, shards: shardCache.size, databooks: index.databooks.length };
}
