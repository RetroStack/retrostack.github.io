/**
 * ROM-family memory chips, for the binary editor's chip picker.
 *
 * The picker's hand-written list is 59 chips across 11 manufacturers, with
 * editorial fields - what a part was commonly used for, which alternatives a
 * person vouched for - that the corpus has no equivalent of. So the corpus
 * does not replace it: it extends it, and the hand-written entry wins wherever
 * both describe the same part number.
 *
 * Measured: the corpus documents 437 ROM-family parts with a memory geometry,
 * 20 of which the curated list already names.
 *
 * @module scripts/corpus/romChips
 */
import fs from "node:fs";
import path from "node:path";
import { spellingKey } from "@/resources/catalog/lib/partKey";
import { byCodeUnit, type PartFacts } from "./types";

export const ROM_CHIPS_PATH = path.join(
  process.cwd(),
  "src",
  "tools",
  "binary-editor",
  "lib",
  "data",
  "corpusRomChips.ts",
);

/** The corpus categories the binary editor's picker is about. */
const TYPE_OF_CATEGORY: Record<string, string> = {
  mask_rom: "mask-rom",
  prom: "prom",
  eprom: "eprom",
  eeprom: "eeprom",
  flash: "flash",
  nvram: "nvram",
};

/** "8K x 8", the way the hand-written entries write it. */
function organizationOf(depth: number, width: number): string {
  if (depth >= 1024 * 1024 && depth % (1024 * 1024) === 0) return `${depth / (1024 * 1024)}M x ${width}`;
  if (depth >= 1024 && depth % 1024 === 0) return `${depth / 1024}K x ${width}`;
  return `${depth} x ${width}`;
}

/**
 * A nominal supply, from the measured range.
 *
 * The picker shows a string like "5V"; a range of 4.5 to 5.5 is a 5 V part.
 * A range that does not straddle a standard rail is reported as the range.
 */
function voltageOf(min: number | undefined, max: number | undefined): string | undefined {
  if (min === undefined || max === undefined) return undefined;
  for (const rail of [5, 3.3, 12, 15]) {
    if (min <= rail && rail <= max) return `${rail}V`;
  }
  return `${min}–${max}V`;
}

export interface CorpusRomChip {
  id: string;
  partNumbers: string[];
  manufacturer: string;
  type: string;
  sizeBytes: number;
  sizeBits: number;
  organization: string;
  packages: string[];
  accessTimeNs?: number;
  voltage?: string;
  description?: string;
}

export function buildRomChips(parts: PartFacts[]): CorpusRomChip[] {
  const chips: CorpusRomChip[] = [];
  for (const facts of parts) {
    const type = TYPE_OF_CATEGORY[facts.category];
    if (!type) continue;
    if (facts.memDepth === undefined || facts.memWidthBits === undefined) continue;

    const bits = facts.memDepth * facts.memWidthBits;
    // A geometry that is not a whole number of bytes is not a memory
    // organisation. The CRT5047 comes through as "5 x 7", which is its
    // character cell - the corpus read the wrong table.
    if (bits % 8 !== 0) continue;
    const numbers = [facts.displayPart, ...facts.partNumbers.map((p) => p.part)];
    const seen = new Set<string>();
    const partNumbers = numbers.filter((n) => {
      const key = spellingKey(n);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const chip: CorpusRomChip = {
      id: `corpus-${facts.key.toLowerCase()}`,
      partNumbers,
      manufacturer: facts.partNumbers[0]?.vendor ?? "Unknown",
      type,
      sizeBytes: Math.round(bits / 8),
      sizeBits: bits,
      organization: organizationOf(facts.memDepth, facts.memWidthBits),
      packages: ["dip"],
    };
    if (facts.speedNs !== undefined) chip.accessTimeNs = facts.speedNs;
    const voltage = voltageOf(facts.supplyMinV, facts.supplyMaxV);
    if (voltage) chip.voltage = voltage;
    if (facts.canonDescription) chip.description = facts.canonDescription;
    chips.push(chip);
  }
  return chips.sort((a, b) => byCodeUnit(a.id, b.id));
}

/**
 * The generated module's text for a list of chips. The list alone decides it,
 * so the committed file can be checked against the chips it holds, which is
 * why this takes any list of records and not only the importer's.
 */
export function romChipsSource(chips: readonly object[]): string {
  return `/**
 * GENERATED FILE - do not edit by hand.
 *
 * ROM-family memory chips read out of the datasheet corpus by
 * scripts/corpus/importCorpus.ts. These extend the hand-written list in
 * romChips.ts rather than replacing it: where both name the same part
 * number, the hand-written entry wins, because it carries editorial fields -
 * what a part was used for, which alternatives someone vouched for - that the
 * corpus has no equivalent of.
 *
 * yearIntroduced is deliberately absent. The databook's year is the year of
 * the book, not of the part: the 2764 shipped in 1981 and its books here are
 * 1984 and 1990.
 */
import type { GeneralRomChip } from "@/tools/binary-editor/lib/data/romChips";

export const CORPUS_ROM_CHIPS: GeneralRomChip[] = ${JSON.stringify(chips, null, 2)};
`;
}

export function emitRomChips(chips: readonly CorpusRomChip[]): void {
  fs.mkdirSync(path.dirname(ROM_CHIPS_PATH), { recursive: true });
  fs.writeFileSync(ROM_CHIPS_PATH, romChipsSource(chips));
}
