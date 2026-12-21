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

/** One row of the index the Datasheets page searches. */
export interface CorpusIndexRow {
  key: string;
  part: string;
  category: string;
  categoryClass: string;
  description: string;
  /** Distinct pin counts across this part's footprints */
  pins: number[];
  vendors: string[];
  tier: PartFacts["tier"];
  shard: string;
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
 * One row of the substitution table: a part, a package, and the pin names the
 * corpus's sheets agree on for it.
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
  tier: PartFacts["tier"];
  vendors: string;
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
