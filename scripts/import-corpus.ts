/**
 * Feed the datasheet corpus into the component catalogue.
 *
 *   npm run import:corpus:plan    read the corpus, report, write nothing
 *
 * The corpus is a local checkout outside this repository (see
 * scripts/corpus/open-db.ts). This is a local tool whose output is committed,
 * the same arrangement generate-component-catalog.ts has with research/.
 *
 * @module scripts/import-corpus
 */
import fs from "node:fs";
import path from "node:path";
import { openCorpus, signalContextFor } from "./corpus/open-db";
import { loadDatabooks } from "./corpus/databooks";
import { selectCandidates } from "./corpus/select";
import { listExistingCategories, readDataFile } from "./catalog-emit";
import { partKey, spellingKey } from "../src/resources/catalog/lib/partKey";
import { pinoutsAgree } from "../src/resources/catalog/lib/signalNames";
import type { ComponentEntry } from "../src/resources/catalog/lib/types";
import type { PartFacts } from "./corpus/types";

function loadCatalog(): ComponentEntry[] {
  const entries: ComponentEntry[] = [];
  for (const category of listExistingCategories()) entries.push(...readDataFile<ComponentEntry>(category));
  return entries;
}

/** Index the corpus by every part number any of its sheets prints. */
export function indexByPartNumber(parts: PartFacts[]): Map<string, PartFacts[]> {
  const index = new Map<string, PartFacts[]>();
  for (const facts of parts) {
    const keys = new Set([facts.key, ...facts.partNumbers.map((p) => partKey(p.part))]);
    for (const key of keys) {
      if (!key) continue;
      const list = index.get(key) ?? [];
      list.push(facts);
      index.set(key, list);
    }
  }
  return index;
}

export interface MatchReport {
  matched: number;
  comparable: number;
  exact: number;
  notation: number;
  conflict: number;
  /** Agreements that a different sheet in the same corpus contradicts */
  contested: number;
  /** Entries with no pinout the corpus can supply one for */
  suppliable: number;
  newPartNumbers: number;
  entriesGainingPartNumbers: number;
  entriesGainingEquivalents: number;
}

export function matchCatalog(catalog: ComponentEntry[], parts: PartFacts[]): MatchReport {
  const index = indexByPartNumber(parts);
  const report: MatchReport = {
    matched: 0,
    comparable: 0,
    exact: 0,
    notation: 0,
    conflict: 0,
    contested: 0,
    suppliable: 0,
    newPartNumbers: 0,
    entriesGainingPartNumbers: 0,
    entriesGainingEquivalents: 0,
  };

  for (const entry of catalog) {
    const keys = new Set([entry.id, ...entry.partNumbers.map((p) => p.part)].map(partKey));
    const hits = new Set<PartFacts>();
    for (const key of keys) for (const facts of index.get(key) ?? []) hits.add(facts);
    if (hits.size === 0) continue;
    report.matched++;

    // New-ness is about the spelling on the package: partKey folds every
    // vendor's spelling of a part onto one key and would call them all known.
    const known = new Set(entry.partNumbers.map((p) => spellingKey(p.part)));
    let added = 0;
    let equivalents = 0;
    const footprints = [];
    for (const facts of hits) {
      for (const pn of facts.partNumbers) {
        if (known.has(spellingKey(pn.part))) continue;
        known.add(spellingKey(pn.part));
        added++;
      }
      equivalents += facts.equivalents.length;
      for (const footprint of facts.footprints) {
        if (footprint.pinCount === entry.pinCount) footprints.push({ facts, footprint });
      }
    }
    if (added > 0) {
      report.newPartNumbers += added;
      report.entriesGainingPartNumbers++;
    }
    if (equivalents > 0) report.entriesGainingEquivalents++;

    if (footprints.length === 0) continue;
    if (!entry.pinout) {
      report.suppliable++;
      continue;
    }
    report.comparable++;
    const context = signalContextFor(footprints[0].facts.categoryClass);
    const verdicts = footprints.map(({ footprint }) => pinoutsAgree(entry.pinout!, footprint.names, context));
    if (verdicts.includes("exact")) report.exact++;
    else if (verdicts.includes("notation")) report.notation++;
    else report.conflict++;
    if (!verdicts.every((v) => v === "conflict") && verdicts.includes("conflict")) report.contested++;
  }
  return report;
}

function plan(): void {
  const { db, manifest, root } = openCorpus();
  const databooks = loadDatabooks(root, db);
  const { parts, counts, tiers } = selectCandidates(db);
  const catalog = loadCatalog();
  const match = matchCatalog(catalog, parts);

  const byCategoryClass = new Map<string, number>();
  for (const facts of parts) {
    byCategoryClass.set(facts.categoryClass, (byCategoryClass.get(facts.categoryClass) ?? 0) + 1);
  }

  const out: string[] = [];
  out.push(`corpus:     ${path.relative(process.cwd(), manifest.database) || manifest.database}`);
  out.push(`            ${manifest.devices} devices, ${manifest.packages} packages, ${manifest.pins} pins, ${manifest.claims} claims`);
  out.push(`databooks:  ${databooks.length} (${databooks.filter((b) => !b.year).length} with no year in the folder name)`);
  out.push("");
  out.push("the gate");
  out.push(`  complete, informative DIP footprints considered   ${counts.packagesConsidered}`);
  out.push(`  dropped: a pin inferred from family convention    ${counts.droppedInferredPins}`);
  out.push(`  dropped: pin list does not fill the package       ${counts.droppedPinCountMismatch}`);
  out.push(`  dropped: not a usable part name                   ${counts.droppedUnusableName}`);
  out.push(`  parts through the gate                            ${counts.parts}`);
  out.push("");
  out.push("  by class: " + [...byCategoryClass].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(", "));
  out.push("");
  out.push("consensus, where a part has more than one sheet");
  out.push(`  unanimous across >=2 independent vendors          ${tiers.unanimous}`);
  out.push(`  single source                                     ${tiers.single}`);
  out.push(`  contested - a majority, with dissent               ${tiers.contested}`);
  out.push(`  split - the corpus disagrees with itself           ${tiers.split}`);
  out.push("");
  out.push(`against the catalogue's ${catalog.length} entries`);
  out.push(`  documented by the corpus                          ${match.matched}`);
  out.push(`  pinout comparable on the same pin count           ${match.comparable}`);
  out.push(`    agrees exactly                                  ${match.exact}`);
  out.push(`    agrees once the spelling is folded              ${match.notation}`);
  out.push(`    conflicts with every sheet                      ${match.conflict}`);
  out.push(`    (of the agreements, another sheet contradicts)  ${match.contested}`);
  out.push(`  no pinout, and the corpus has one                 ${match.suppliable}`);
  out.push(`  new vendor part numbers                           ${match.newPartNumbers} across ${match.entriesGainingPartNumbers} entries`);
  out.push(`  entries gaining equivalents                       ${match.entriesGainingEquivalents}`);

  const text = out.join("\n");
  console.log(text);

  const reportDir = path.join(process.cwd(), "reports");
  fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(path.join(reportDir, "corpus-import.txt"), `${text}\n`);
  console.log(`\nwritten to reports/corpus-import.txt (not committed)`);
}

function main(): void {
  const command = process.argv[2] ?? "plan";
  if (command !== "plan") {
    console.error(`Unknown command "${command}". Known: plan`);
    process.exit(1);
  }
  plan();
}

main();
