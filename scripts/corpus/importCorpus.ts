/**
 * Feed the datasheet corpus into the component catalogue.
 *
 *   npm run import:corpus:plan    read the corpus, report, write nothing
 *   npm run import:corpus         write the overlay and the evidence layer
 *   npm run import:corpus:check   verify what is committed, with no corpus
 *
 * The corpus is a local checkout outside this repository (see
 * scripts/corpus/openDb.ts). This is a local tool whose output is committed,
 * the same arrangement catalog/generateCatalog.ts has with research/.
 *
 * @module scripts/corpus/importCorpus
 */
import fs from "node:fs";
import path from "node:path";
import { openCorpus } from "./openDb";
import { loadDatabooks } from "./databooks";
import { selectCandidates, signalContextFor } from "./select";
import { buildRomChips, emitRomChips } from "./romChips";
import {
  checkEvidence,
  EVIDENCE_DIR,
  OVERLAY_PATH,
  readOverlay,
  writeEvidence,
  writeOverlay,
} from "./emit";
import { corpusHits, indexByPartNumber } from "./match";
import { readAllEntries } from "../catalog/catalogEmit";
import { spellingKey } from "@/resources/catalog/lib/partKey";
import { pinoutsAgree } from "@/resources/catalog/lib/signalNames";
import type { ComponentEntry } from "@/resources/catalog/lib/types";
import { byCodeUnit, type Overlay, type PartFacts } from "./types";
import { formatCount } from "@/core/lib/utils/formatting";
import { fail, listed, runMain } from "../lib/cli";

const SCRIPT = "import:corpus";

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
    const hits = corpusHits(entry, index);
    if (hits.length === 0) continue;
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

/** The parts the catalogue already has an entry for - all the merge can use. */
function matchedParts(catalog: ComponentEntry[], parts: PartFacts[]): PartFacts[] {
  const index = indexByPartNumber(parts);
  const wanted = new Set<PartFacts>();
  for (const entry of catalog) for (const facts of corpusHits(entry, index)) wanted.add(facts);
  return [...wanted].sort((a, b) => byCodeUnit(a.key, b.key));
}

function run(write: boolean): void {
  const { db, manifest, root } = openCorpus();
  const databooks = loadDatabooks(root, db);
  const { parts, counts, tiers } = selectCandidates(db);
  const catalog = readAllEntries();
  const match = matchCatalog(catalog, parts);

  const byCategoryClass = new Map<string, number>();
  for (const facts of parts) {
    byCategoryClass.set(facts.categoryClass, (byCategoryClass.get(facts.categoryClass) ?? 0) + 1);
  }

  const out: string[] = [];
  out.push(`corpus:     ${manifest.database}`);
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
  out.push(`  contested - a majority, with dissent              ${tiers.contested}`);
  out.push(`  split - the corpus disagrees with itself          ${tiers.split}`);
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

  if (write) {
    const overlay: Overlay = {
      corpus: {
        devices: manifest.devices,
        packages: manifest.packages,
        pins: manifest.pins,
        claims: manifest.claims,
        maxDeviceId: manifest.maxDeviceId,
      },
      databooks,
      parts: matchedParts(catalog, parts),
    };
    writeOverlay(overlay);
    const evidence = writeEvidence(parts, databooks);
    out.push("");
    out.push("written");
    out.push(`  scripts/corpus/corpusOverlay.json ${overlay.parts.length} parts, ${kb(fs.statSync(OVERLAY_PATH).size)}`);
    out.push(`  public/data/corpus/index.json    ${evidence.parts} rows, ${kb(evidence.indexBytes)}`);
    out.push(`  public/data/corpus/parts/*.json  ${evidence.shards} shards, ${kb(evidence.shardBytes)} total`);
    out.push(`  public/data/corpus/footprints.json ${evidence.footprintRows} rows, ${kb(evidence.footprintBytes)}`);
    const romChips = buildRomChips(parts);
    emitRomChips(romChips);
    out.push(`  binary-editor/lib/data/corpusRomChips.ts ${romChips.length} chips`);
  }

  const text = out.join("\n");
  console.log(text);

  const reportDir = path.join(process.cwd(), "reports");
  fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(path.join(reportDir, "corpus-import.txt"), `${text}\n`);
  console.log(`\nreport written to reports/corpus-import.txt (not committed)`);
}

function kb(bytes: number): string {
  return `${(bytes / 1024).toFixed(0)} KB`;
}

/**
 * Verify what is committed, without the corpus.
 *
 * CI cannot see a gitignored 27 MB database, and the catalog generator already
 * cannot run there either. So the honest guarantee is not "the artifacts
 * reproduce" but "the artifacts agree with each other": every overlay part is
 * in the evidence index, every index row points at a shard that exists and
 * contains it, and the two agree about the corpus they came from.
 */
function check(): void {
  const overlay = readOverlay();
  if (!overlay) {
    fail(SCRIPT, `Missing ${OVERLAY_PATH} - run \`npm run import:corpus\` with the corpus present.`);
  }

  const indexPath = path.join(EVIDENCE_DIR, "index.json");
  if (!fs.existsSync(indexPath)) {
    fail(SCRIPT, `Missing ${indexPath} - run \`npm run import:corpus\` with the corpus present.`);
  }
  const { problems, parts, shards, databooks } = checkEvidence(overlay);

  console.log(`overlay:  ${overlay.parts.length} parts, from ${overlay.corpus.devices} corpus devices`);
  console.log(`evidence: ${parts} parts across ${shards} shards, ${databooks} databooks`);
  if (problems.length > 0) {
    fail(SCRIPT, `What is committed does not agree with itself (${formatCount(problems.length, "problem")}). Run \`npm run import:corpus\` with the corpus present, and commit the result.\n${listed(problems)}`);
  }
  console.log("\nconsistent.");
}

function main(): void {
  const command = process.argv[2] ?? "plan";
  switch (command) {
    case "plan":
      run(false);
      break;
    case "apply":
      run(true);
      break;
    case "check":
      check();
      break;
    default:
      fail(SCRIPT, `Unknown command "${command}". Known: plan, apply, check`);
  }
}

void runMain(SCRIPT, main);
