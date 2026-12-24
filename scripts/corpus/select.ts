/**
 * The candidate gate.
 *
 * Every filter here excludes one documented way the corpus can be wrong, and
 * each one is load-bearing rather than belt-and-braces. The corpus's own
 * README and docs/PIPELINE.md name the failure each excludes.
 *
 * @module scripts/corpus/select
 */
import type { DatabaseSync } from "node:sqlite";
import { partKey } from "../../src/resources/catalog/lib/partKey";
import { pinoutsAgree, type SignalContext } from "../../src/resources/catalog/lib/signalNames";
import type { ConsensusTier } from "../../src/resources/datasheets/lib/load";

import {
  byCodeUnit,
  type AttestedPartNumber,
  type Equivalent,
  type Footprint,
  type PartFacts,
} from "./types";

/**
 * How a part's pin names should be read, from the corpus's category class.
 *
 * Anything with an address bus reads as `bus`; gates, latches, counters and
 * decoders read as `gate`. signalNames.ts has the reason that distinction is
 * not cosmetic.
 */
export function signalContextFor(categoryClass: string): SignalContext {
  return categoryClass === "logic" ? "gate" : "bus";
}

/**
 * The classes worth carrying. Discrete, linear, display, converter and
 * regulator parts have no home in the catalogue's closed category union, and
 * the corpus's own docs say `discrete` leans on the parameters[] list it also
 * says is unusable.
 */
const CLASSES = ["logic", "memory", "interface", "processor", "programmable_logic"];

/**
 * A part number that is really a function number, an OCR smear or a section
 * heading. Without this the candidate set includes bare "500", "IN", "ICE"
 * and "74ALS28A1986", which is a part number fused to a year.
 */
export function isUsablePartName(key: string, canonDescription: string | null): boolean {
  if (key.length < 4) return false;
  if (!/\d/.test(key)) return false;
  if (/^AN\d+$/.test(key)) return false; // application notes, correctly filed
  const description = (canonDescription ?? "").toLowerCase();
  if (description === "board" || description === "single board" || description === "power supply") return false;
  return true;
}

interface DeviceRow {
  id: number;
  part: string;
  partNorm: string;
  standardizedName: string;
  vendor: string | null;
  vendorNorm: string | null;
  vendorNormSource: string | null;
  categoryClass: string;
  category: string;
  canonDescription: string | null;
  canonTechnology: string | null;
  canonFamily: string | null;
  series: string | null;
  functionCode: string | null;
  functionCodeMethod: string | null;
  units: number | null;
  gateType: string | null;
  inputsPerUnit: number | null;
  supplyMinV: number | null;
  supplyMaxV: number | null;
  supplyRails: number | null;
  speedNs: number | null;
  temperatureGrade: string | null;
  memDepth: number | null;
  memWidthBits: number | null;
  memCapacityBits: number | null;
  rel: string;
  pkgId: number;
  packageId: string | null;
  pinCount: number | null;
  fpHash: string | null;
  fpText: string | null;
  inferredPins: number;
}

/**
 * Complete, informative, through-hole footprints whose every pin was read off
 * a page.
 *
 * - `fp_complete = 1`: a partial pin map can never produce a false drop-in.
 * - `informative = 1`: 126 packages have every signal pin as OTHER.
 * - no `family_convention` pin: 27% of all pins in the corpus were inferred
 *   from a family template rather than read. A convention-derived pinout
 *   agreeing with the catalogue is the same guess twice, not corroboration.
 * - both DIP spellings: 74LS00, the catalogue's flagship part, exists only as
 *   `DUAL-IN-LINE`. A gate written `type = 'DIP'` silently loses it.
 */
const DEVICE_SQL = `
  SELECT d.id, d.part, d.part_norm partNorm, d.standardized_name standardizedName,
         d.vendor, d.vendor_norm vendorNorm, d.vendor_norm_source vendorNormSource,
         d.category_class categoryClass, d.category,
         d.canon_description canonDescription, d.canon_technology canonTechnology,
         d.canon_family canonFamily, d.series, d.function_code functionCode,
         d.function_code_method functionCodeMethod, d.units, d.gate_type gateType,
         d.inputs_per_unit inputsPerUnit, d.supply_min_v supplyMinV,
         d.supply_max_v supplyMaxV, d.supply_rails supplyRails, d.speed_ns speedNs,
         d.temperature_grade temperatureGrade, d.mem_depth memDepth,
         d.mem_width_bits memWidthBits, d.mem_capacity_bits memCapacityBits, d.rel,
         p.id pkgId, p.package_id packageId, p.pin_count pinCount,
         p.fp_hash fpHash, p.fp_text fpText,
         (SELECT COUNT(*) FROM pins pi
           WHERE pi.package_id = p.id AND pi.provenance = 'family_convention') inferredPins
    FROM devices d
    JOIN packages p ON p.device_id = d.id
   WHERE p.fp_complete = 1 AND p.informative = 1
     AND (UPPER(p.type) LIKE 'DIP%' OR UPPER(p.type) LIKE 'DUAL-IN%' OR UPPER(p.type) LIKE '%DIL%')
     AND d.category_class IN (${CLASSES.map(() => "?").join(", ")})
   ORDER BY d.id, p.id
`;

export interface GateCounts {
  packagesConsidered: number;
  droppedInferredPins: number;
  droppedPinCountMismatch: number;
  droppedUnusableName: number;
  parts: number;
}

export interface Selection {
  parts: PartFacts[];
  counts: GateCounts;
  /** Tier tallies, for the plan report */
  tiers: Record<ConsensusTier, number>;
}

/** The mode of an array of strings, for choosing a display spelling. */
function commonest(values: string[]): string {
  const tally = new Map<string, number>();
  for (const v of values) tally.set(v, (tally.get(v) ?? 0) + 1);
  return [...tally.entries()].sort((a, b) => b[1] - a[1] || byCodeUnit(a[0], b[0]))[0]?.[0] ?? "";
}

/**
 * How a part's footprints stand against each other.
 *
 * Agreement between two sheets from the same vendor is one reading twice, so
 * independence is counted on the vendor, not the sheet.
 */
export function classifyTier(footprints: Footprint[], context: SignalContext): ConsensusTier {
  const sameSize = footprints.filter((f) => f.pinCount === footprints[0]?.pinCount);
  if (sameSize.length === 0) return "single";

  // Cluster the readings by agreement, then weigh the clusters. Comparing
  // every sheet against the first instead would call two-agreeing-of-three a
  // split, because the first sheet is not necessarily in the majority.
  const clusters: Footprint[][] = [];
  for (const candidate of sameSize) {
    const home = clusters.find((c) => pinoutsAgree(c[0].names, candidate.names, context) !== "conflict");
    if (home) home.push(candidate);
    else clusters.push([candidate]);
  }
  clusters.sort((a, b) => b.length - a.length);

  const largest = clusters[0];
  if (clusters.length === 1) {
    const vendors = new Set(largest.map((f) => f.vendor));
    return vendors.size >= 2 ? "unanimous" : "single";
  }
  return largest.length > clusters[1].length ? "contested" : "split";
}

export function selectCandidates(db: DatabaseSync): Selection {
  const rows = db.prepare(DEVICE_SQL).all(...CLASSES) as unknown as DeviceRow[];
  const pinsOf = db.prepare(
    `SELECT name, name_raw nameRaw, active_level activeLevel, confidence
       FROM pins WHERE package_id = ? AND number IS NOT NULL ORDER BY number`,
  );

  const counts: GateCounts = {
    packagesConsidered: rows.length,
    droppedInferredPins: 0,
    droppedPinCountMismatch: 0,
    droppedUnusableName: 0,
    parts: 0,
  };

  const grouped = new Map<string, { rows: DeviceRow[]; footprints: Footprint[] }>();
  for (const row of rows) {
    if (row.inferredPins > 0) {
      counts.droppedInferredPins++;
      continue;
    }
    const key = partKey(row.standardizedName || row.partNorm || row.part);
    if (!isUsablePartName(key, row.canonDescription)) {
      counts.droppedUnusableName++;
      continue;
    }
    const pins = pinsOf.all(row.pkgId) as unknown as Array<{
      name: string;
      nameRaw: string | null;
      activeLevel: string | null;
      confidence: number | null;
    }>;
    if (!row.pinCount || pins.length !== row.pinCount) {
      counts.droppedPinCountMismatch++;
      continue;
    }

    const book = row.rel.split("/")[0] ?? "";
    const footprint: Footprint = {
      packageId: row.packageId ?? `DIP-${row.pinCount}`,
      pinCount: row.pinCount,
      names: pins.map((p) => p.name),
      rawNames: pins.map((p) => p.nameRaw ?? p.name),
      activeLow: pins.map((p) => (p.activeLevel === "low" ? true : null)),
      fpHash: row.fpHash ?? "",
      fpText: row.fpText ?? "",
      minConfidence: pins.reduce((lo, p) => Math.min(lo, p.confidence ?? 0), 1),
      part: row.part,
      vendor: row.vendorNorm ?? "Unknown",
      databook: book,
    };

    const bucket = grouped.get(key) ?? { rows: [], footprints: [] };
    bucket.rows.push(row);
    bucket.footprints.push(footprint);
    grouped.set(key, bucket);
  }

  const equivalents = buildEquivalents(db);
  const tiers: Record<ConsensusTier, number> = { unanimous: 0, single: 0, contested: 0, split: 0 };
  const parts: PartFacts[] = [];

  for (const [key, { rows: devices, footprints }] of [...grouped].sort((a, b) => byCodeUnit(a[0], b[0]))) {
    const first = devices[0];
    const context = signalContextFor(first.categoryClass);
    const tier = classifyTier(footprints, context);
    tiers[tier]++;

    const partNumbers: AttestedPartNumber[] = [];
    const seenParts = new Set<string>();
    for (const d of devices) {
      const normalized = partKey(d.part);
      if (seenParts.has(`${normalized}|${d.vendorNorm}`)) continue;
      seenParts.add(`${normalized}|${d.vendorNorm}`);
      partNumbers.push({
        part: d.part,
        vendor: d.vendorNorm ?? "Unknown",
        vendorRaw: d.vendor ?? "",
        vendorSource: d.vendorNormSource === "databook" ? "databook" : "datasheet",
        databook: d.rel.split("/")[0] ?? "",
      });
    }

    const facts: PartFacts = {
      key,
      displayPart: commonest(devices.map((d) => d.standardizedName || d.part)),
      category: first.category,
      categoryClass: first.categoryClass,
      partNumbers,
      footprints,
      tier,
      equivalents: equivalents.get(key) ?? [],
    };

    // Optional scalars, taken from the first device that states one. A field
    // absent everywhere stays absent rather than becoming null.
    const pick = <K extends keyof DeviceRow>(field: K): DeviceRow[K] | undefined => {
      for (const d of devices) {
        const value = d[field];
        if (value !== null && value !== undefined && value !== "") return value;
      }
      return undefined;
    };
    const assign = <K extends keyof PartFacts>(target: K, value: PartFacts[K] | undefined) => {
      if (value !== undefined) facts[target] = value;
    };
    assign("canonDescription", pick("canonDescription") ?? undefined);
    assign("technology", pick("canonTechnology") ?? undefined);
    assign("logicFamily", pick("canonFamily") ?? undefined);
    assign("series", pick("series") ?? undefined);
    assign("units", pick("units") ?? undefined);
    assign("gateType", pick("gateType") ?? undefined);
    assign("inputsPerUnit", pick("inputsPerUnit") ?? undefined);
    assign("speedNs", pick("speedNs") ?? undefined);
    assign("temperatureGrade", pick("temperatureGrade") ?? undefined);
    assign("memDepth", pick("memDepth") ?? undefined);
    assign("memWidthBits", pick("memWidthBits") ?? undefined);
    assign("memCapacityBits", pick("memCapacityBits") ?? undefined);

    // Only a corroborated function code. 155 of 1,541 were parsed off a part
    // number with nothing in the corpus backing them.
    const coded = devices.find((d) => d.functionCode && d.functionCodeMethod === "part_number_corpus_consensus");
    if (coded?.functionCode) facts.functionCode = coded.functionCode;

    // A supply range only where there is one rail to range over. The Intel
    // 1103 reports -4.5 to 13.2 V, which is VBB and VDD, not a tolerance band.
    const singleRail = devices.find((d) => d.supplyRails === 1 && d.supplyMinV !== null && d.supplyMaxV !== null);
    if (singleRail) {
      facts.supplyMinV = singleRail.supplyMinV as number;
      facts.supplyMaxV = singleRail.supplyMaxV as number;
    }

    parts.push(facts);
  }

  counts.parts = parts.length;
  return { parts, counts, tiers };
}

/**
 * Equivalents the corpus can stand behind.
 *
 * `same-function` needs a corroborated function code. `claimed` needs the
 * corpus's own quote-grounding check to have passed - 918 of 3,958 claims fail
 * it - and an exact target match, because the normalised match turns
 * "54/74LS153" into "7474LS153".
 *
 * Footprint identity alone is deliberately absent: the largest footprint
 * cluster holds 67 parts including a NAND, a NOR, an AND, an OR and an XOR,
 * because the role layer flattens gate pins to INPUT and OUTPUT. That
 * comparison belongs to the substitution search, which pairs it with function.
 */
function buildEquivalents(db: DatabaseSync): Map<string, Equivalent[]> {
  const out = new Map<string, Equivalent[]>();
  const push = (key: string, value: Equivalent) => {
    const list = out.get(key) ?? [];
    if (!list.some((e) => e.part === value.part && e.basis === value.basis)) list.push(value);
    out.set(key, list);
  };

  const byCode = db
    .prepare(
      `SELECT function_code code, standardized_name name, part, canon_family family,
              vendor_norm vendor, rel
         FROM devices
        WHERE function_code IS NOT NULL AND function_code <> ''
          AND function_code_method = 'part_number_corpus_consensus'
        ORDER BY id`,
    )
    .all() as unknown as Array<{
    code: string;
    name: string;
    part: string;
    family: string | null;
    vendor: string | null;
    rel: string;
  }>;

  const codeGroups = new Map<string, typeof byCode>();
  for (const row of byCode) {
    const list = codeGroups.get(row.code) ?? [];
    list.push(row);
    codeGroups.set(row.code, list);
  }
  for (const group of codeGroups.values()) {
    for (const member of group) {
      const key = partKey(member.name || member.part);
      if (!key) continue;
      for (const other of group) {
        const otherKey = partKey(other.name || other.part);
        if (!otherKey || otherKey === key) continue;
        push(key, {
          part: other.name || other.part,
          basis: "same-function",
          ...(other.family ? { family: other.family } : {}),
          ...(other.vendor ? { vendor: other.vendor } : {}),
          databook: other.rel.split("/")[0] ?? "",
        });
      }
    }
  }

  const claims = db
    .prepare(
      `SELECT d.standardized_name name, d.part, d.rel, c.kind, c.target_part targetPart,
              c.target_vendor targetVendor
         FROM claims c JOIN devices d ON d.id = c.device_id
        WHERE c.verified = 1 AND c.target_match = 'exact'
          AND c.target_part IS NOT NULL AND c.target_part <> ''
        ORDER BY c.id`,
    )
    .all() as unknown as Array<{
    name: string;
    part: string;
    rel: string;
    kind: string;
    targetPart: string;
    targetVendor: string | null;
  }>;

  for (const claim of claims) {
    const key = partKey(claim.name || claim.part);
    if (!key) continue;
    push(key, {
      part: claim.targetPart,
      basis: "claimed",
      claimKind: claim.kind,
      ...(claim.targetVendor ? { vendor: claim.targetVendor } : {}),
      databook: claim.rel.split("/")[0] ?? "",
    });
  }

  return out;
}
