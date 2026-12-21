/**
 * Merging what the corpus knows into a catalogue entry.
 *
 * One rule governs the rest: the corpus may add, may fill a hole, and may
 * contradict into a report. It replaces a value the catalogue already has in
 * exactly one case - a pinout two independent vendors agree on, where the
 * catalogue disagrees with both.
 *
 * That case is narrow on purpose. Provenance tier does not separate right from
 * wrong in this corpus: the National sheet for the 74LS12 carries a 74LS20
 * pinout at the second-highest confidence the pipeline assigns. What does
 * separate them is two vendors independently reading the same thing.
 *
 * @module scripts/corpus/reconcile
 */
import { partKey, spellingKey } from "../../src/resources/catalog/lib/partKey";
import { canonicalSignal, pinoutsAgree, signalsAgree } from "../../src/resources/catalog/lib/signalNames";
import { citeDatabook } from "./databooks";
import { signalContextFor } from "./select";
import { byCodeUnit, type Databook, type Footprint, type Overlay, type PartFacts } from "./types";
import type {
  ComponentEntry,
  DatabookCitation,
  ProvenanceSection,
  Replacement,
  SectionProvenance,
} from "../../src/resources/catalog/lib/types";

export interface PinoutConflict {
  slug: string;
  id: string;
  pinCount: number;
  /** The catalogue's names */
  catalogue: string[];
  /** Every reading the corpus has at this pin count */
  readings: Array<{ part: string; vendor: string; databook: string; names: string[] }>;
  tier: PartFacts["tier"];
}

export interface MergeStats {
  matched: number;
  partNumbersAdded: number;
  replacementsAdded: number;
  citationsAdded: number;
  supplyRangesWritten: number;
  specsFilled: number;
  pinoutsConfirmed: number;
  pinoutsReplaced: number;
  pinoutsSupplied: number;
  conflicts: number;
}

function sourceOf(books: Databook[], ids: string[]): string {
  const byId = new Map(books.map((b) => [b.id, b]));
  const named = [...new Set(ids)].slice(0, 3).map((id) => citeDatabook(byId.get(id), id));
  const more = new Set(ids).size - named.length;
  return `ic_database: ${named.join("; ")}${more > 0 ? ` and ${more} more` : ""}`;
}

function unconfirmed(confidence: "high" | "medium" | "low", source: string): SectionProvenance {
  return { status: "unconfirmed", confidence, source };
}

/** Index the overlay by every part number any of its sheets prints. */
function indexOverlay(overlay: Overlay): Map<string, PartFacts[]> {
  const index = new Map<string, PartFacts[]>();
  for (const facts of overlay.parts) {
    for (const key of new Set([facts.key, ...facts.partNumbers.map((p) => partKey(p.part))])) {
      if (!key) continue;
      const list = index.get(key) ?? [];
      list.push(facts);
      index.set(key, list);
    }
  }
  return index;
}

/** The largest group of footprints that agree with each other, at one size. */
function majorityReading(
  footprints: Footprint[],
  pinCount: number,
  context: ReturnType<typeof signalContextFor>,
): Footprint[] {
  const sized = footprints.filter((f) => f.pinCount === pinCount);
  const clusters: Footprint[][] = [];
  for (const candidate of sized) {
    const home = clusters.find((c) => pinoutsAgree(c[0].names, candidate.names, context) !== "conflict");
    if (home) home.push(candidate);
    else clusters.push([candidate]);
  }
  clusters.sort((a, b) => b.length - a.length);
  return clusters[0] ?? [];
}

/** Two or more distinct vendors, all reading the same thing. */
function isUnanimous(cluster: Footprint[], allAtSize: Footprint[]): boolean {
  if (cluster.length !== allAtSize.length) return false;
  return new Set(cluster.map((f) => f.vendor)).size >= 2;
}

/**
 * Take the datasheet's reading, but only where it actually differs.
 *
 * A wholesale replacement would also rewrite every pin the two already agree
 * on, trading the catalogue's conventions - "/CE" rather than "CE", "1A"
 * rather than "A1" - for the corpus's, across the whole package, to fix two
 * pins. So each pin keeps the catalogue's spelling where the two agree, and
 * the datasheet's only where they do not.
 *
 * Where the datasheet's name is taken and its own active_level says the pin is
 * low, the marker goes back on: the corpus keeps polarity in a column rather
 * than in the glyph, and dropping it would read as a claim the pin is active
 * high.
 */
function reconcilePins(
  catalogue: readonly string[],
  reading: Footprint,
  context: ReturnType<typeof signalContextFor>,
): string[] {
  return reading.names.map((name, i) => {
    const theirs = canonicalSignal(name, context);
    const ours = canonicalSignal(catalogue[i] ?? "", context);
    if (signalsAgree(ours, theirs)) return catalogue[i];
    return withPolarity(name, reading.activeLow[i] === true);
  });
}

/**
 * One polarity convention, the catalogue's.
 *
 * The corpus writes an active-low pin either as a trailing "#" or as nothing
 * at all with the fact in its active_level column. Both become a leading "/",
 * which is what the other 422 entries use - and stripping first is what stops
 * "Q0#" from becoming "/Q0#".
 */
function withPolarity(name: string, low: boolean): string {
  const bare = name.replace(/^[/~!\\]+/, "").replace(/[#*]+$/, "").replace(/_bar$/i, "");
  const marked = low || bare !== name;
  return marked ? `/${bare}` : bare;
}

/**
 * How an equivalent the corpus names should be offered.
 *
 * A shared function code says two parts do the same job, which is a functional
 * substitute and not a drop-in - a 74LS00 and a CD4011B are both quad 2-input
 * NAND gates and are not interchangeable in a circuit. Only a claim the sheet
 * itself makes about pins earns `drop-in`.
 */
function replacementKind(basis: string, claimKind: string | undefined): Replacement["kind"] {
  if (basis === "claimed") {
    if (claimKind === "pin_compatible" || claimKind === "drop_in" || claimKind === "socket_compatible") {
      return "drop-in";
    }
    if (claimKind === "second_source") return "drop-in";
  }
  return "functional";
}

export function mergeOverlay(
  entries: ComponentEntry[],
  overlay: Overlay,
): { stats: MergeStats; conflicts: PinoutConflict[] } {
  const index = indexOverlay(overlay);
  const books = overlay.databooks;
  const conflicts: PinoutConflict[] = [];
  const stats: MergeStats = {
    matched: 0,
    partNumbersAdded: 0,
    replacementsAdded: 0,
    citationsAdded: 0,
    supplyRangesWritten: 0,
    specsFilled: 0,
    pinoutsConfirmed: 0,
    pinoutsReplaced: 0,
    pinoutsSupplied: 0,
    conflicts: 0,
  };

  for (const entry of entries) {
    const keys = new Set([entry.id, ...entry.partNumbers.map((p) => p.part)].map(partKey));
    const hits = new Set<PartFacts>();
    for (const key of keys) for (const facts of index.get(key) ?? []) hits.add(facts);
    if (hits.size === 0) continue;
    stats.matched++;

    const matched = [...hits];
    entry.corpusKey = matched[0].key;
    const bookIds = matched.flatMap((f) => f.partNumbers.map((p) => p.databook)).filter(Boolean);
    // A section an operator confirmed is frozen, content and stamp: the
    // generator carries both forward, and this merge, which runs after it,
    // leaves them as they are. It used to write over them like any other
    // section, so a confirmation lasted until the next run.
    const frozen = (section: ProvenanceSection) => entry.provenance[section]?.status === "confirmed";

    // --- part numbers: union, and say which ones a page actually prints -----
    const known = new Set(entry.partNumbers.map((p) => spellingKey(p.part)));
    for (const facts of matched) {
      for (const pn of facts.partNumbers) {
        const key = spellingKey(pn.part);
        if (!key || known.has(key)) continue;
        known.add(key);
        entry.partNumbers.push({ part: pn.part, manufacturer: pn.vendor, attested: true });
        stats.partNumbersAdded++;
      }
    }

    // --- citations: the books, never their contents ------------------------
    const byId = new Map(books.map((b) => [b.id, b]));
    const citations: DatabookCitation[] = [];
    const seenCitation = new Set<string>();
    for (const facts of matched) {
      for (const pn of facts.partNumbers) {
        const book = byId.get(pn.databook);
        const stamp = `${pn.databook}|${pn.part}`;
        if (!book || seenCitation.has(stamp)) continue;
        seenCitation.add(stamp);
        citations.push({
          id: book.id,
          title: book.title,
          publisher: book.publisher,
          ...(book.year !== undefined ? { year: book.year } : {}),
          part: pn.part,
        });
      }
    }
    if (citations.length > 0 && !frozen("citations")) {
      entry.citations = citations.sort((a, b) => (a.year ?? 0) - (b.year ?? 0) || byCodeUnit(a.id, b.id));
      entry.provenance.citations = unconfirmed("high", sourceOf(books, bookIds));
      stats.citationsAdded += citations.length;
    }

    // --- specs: a real supply range, and holes filled ----------------------
    const ranged = frozen("specs") ? undefined : matched.find((f) => f.supplyMinV !== undefined && f.supplyMaxV !== undefined);
    const specs = entry.specs ? [...entry.specs] : [];
    let specsTouched = false;
    if (ranged) {
      const value = `${ranged.supplyMinV}–${ranged.supplyMaxV} V`;
      const existing = specs.findIndex((s) => s.label === "Supply voltage");
      // The one field the corpus is strictly better at: the seed carries a
      // nominal string, which cannot tell a 74LS (4.75-5.25) from a 4000B
      // (3-18) because both print "5".
      if (existing >= 0) specs[existing] = { label: "Supply voltage", value };
      else specs.push({ label: "Supply voltage", value });
      specsTouched = true;
      stats.supplyRangesWritten++;
    }
    const speed = frozen("specs") ? undefined : matched.find((f) => f.speedNs !== undefined)?.speedNs;
    if (speed !== undefined && !specs.some((s) => s.label === "Speed")) {
      specs.push({ label: "Speed", value: `${speed} ns` });
      specsTouched = true;
      stats.specsFilled++;
    }
    if (specsTouched) {
      entry.specs = specs;
      entry.provenance.specs = unconfirmed("high", sourceOf(books, bookIds));
    }

    // --- organization and capacity: fill only ------------------------------
    const memory = matched.find((f) => f.memDepth !== undefined && f.memWidthBits !== undefined);
    if (memory && !entry.organization) {
      entry.organization = `${memory.memDepth}×${memory.memWidthBits}`;
    }
    if (memory?.memCapacityBits !== undefined && entry.capacityBits === undefined) {
      entry.capacityBits = memory.memCapacityBits;
    }

    // --- replacements: append what the corpus can stand behind -------------
    // Drop last run's attested rows first: one the corpus stops documenting
    // must stop being listed, and hand-authored rows are never touched. A
    // confirmed list is the operator's as it stands, its attested rows too.
    if (!frozen("replacements")) entry.replacements = entry.replacements.filter((r) => !r.attested);
    const haveReplacement = new Set(entry.replacements.map((r) => spellingKey(r.part)));
    for (const facts of frozen("replacements") ? [] : matched) {
      for (const equivalent of facts.equivalents) {
        const key = spellingKey(equivalent.part);
        if (!key || haveReplacement.has(key) || key === spellingKey(entry.id)) continue;
        haveReplacement.add(key);
        const book = byId.get(equivalent.databook);
        const note =
          equivalent.basis === "same-function"
            ? `same function code${equivalent.family ? `, ${equivalent.family} family` : ""} - a functional substitute, not a drop-in`
            : `${(equivalent.claimKind ?? "cross reference").replace(/_/g, " ")}, stated by ${citeDatabook(book, equivalent.databook)}`;
        entry.replacements.push({
          part: equivalent.part,
          kind: replacementKind(equivalent.basis, equivalent.claimKind),
          note,
          attested: true,
        });
        stats.replacementsAdded++;
      }
    }
    if (entry.replacements.length > 0 && !entry.provenance.replacements) {
      entry.provenance.replacements = unconfirmed("medium", sourceOf(books, bookIds));
    }

    // --- pinout: the one place the corpus may overrule the catalogue -------
    // Not a confirmed one: the page was read. It is neither corroborated,
    // nor replaced, nor listed among the conflicts still to be read.
    if (!entry.pinCount || frozen("pinout")) continue;
    const context = signalContextFor(matched[0].categoryClass);
    const allFootprints = matched.flatMap((f) => f.footprints).filter((f) => f.pinCount === entry.pinCount);
    if (allFootprints.length === 0) continue;
    const cluster = majorityReading(allFootprints, entry.pinCount, context);
    const unanimous = isUnanimous(cluster, allFootprints);
    const reading = cluster[0];
    const clusterBooks = cluster.map((f) => f.databook);

    if (!entry.pinout) {
      // A hole the corpus can fill, but only on evidence worth publishing.
      if (unanimous) {
        entry.pinout = [...reading.names];
        entry.provenance.pinout = unconfirmed("high", sourceOf(books, clusterBooks));
        stats.pinoutsSupplied++;
      }
      continue;
    }

    const verdict = pinoutsAgree(entry.pinout, reading.names, context);
    if (verdict !== "conflict") {
      // The catalogue's own spelling stays; what changes is how much it is
      // worth, and whether it now names a book.
      const confidence = unanimous ? "high" : "medium";
      entry.provenance.pinout = unconfirmed(confidence, sourceOf(books, clusterBooks));
      stats.pinoutsConfirmed++;
      continue;
    }

    if (unanimous) {
      entry.pinout = reconcilePins(entry.pinout, reading, context);
      entry.provenance.pinout = unconfirmed("high", sourceOf(books, clusterBooks));
      stats.pinoutsReplaced++;
      continue;
    }

    stats.conflicts++;
    conflicts.push({
      slug: entry.slug,
      id: entry.id,
      pinCount: entry.pinCount,
      catalogue: entry.pinout,
      readings: allFootprints.map((f) => ({
        part: f.part,
        vendor: f.vendor,
        databook: f.databook,
        names: f.names,
      })),
      tier: matched[0].tier,
    });
  }

  return { stats, conflicts };
}
