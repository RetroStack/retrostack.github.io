/**
 * Which of the corpus's parts a catalogue entry is.
 *
 * The importer's plan, the overlay it writes and the generator's merge all ask
 * this, and each had its own copy of the two loops.
 */
import { partKey } from "../../src/resources/catalog/lib/partKey";
import type { PartFacts } from "./types";

/** Index the corpus by every part number any of its sheets prints. */
export function indexByPartNumber(parts: PartFacts[]): Map<string, PartFacts[]> {
  const index = new Map<string, PartFacts[]>();
  for (const facts of parts) {
    for (const key of new Set([facts.key, ...facts.partNumbers.map((p) => partKey(p.part))])) {
      if (!key) continue;
      const list = index.get(key) ?? [];
      list.push(facts);
      index.set(key, list);
    }
  }
  return index;
}

/** The parts an entry is, by its id and every part number it lists: each once, in the order found. */
export function corpusHits(
  entry: { id: string; partNumbers: ReadonlyArray<{ part: string }> },
  index: Map<string, PartFacts[]>,
): PartFacts[] {
  const hits = new Set<PartFacts>();
  for (const key of new Set([entry.id, ...entry.partNumbers.map((p) => p.part)].map(partKey))) {
    for (const facts of index.get(key) ?? []) hits.add(facts);
  }
  return [...hits];
}
