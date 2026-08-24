/**
 * Replacement resolution.
 *
 * A replacement names a part; when the catalog has an entry for it, the UI
 * links there. Resolution is by slug reference first, then by part number
 * lookup, so hand-authored replacements need not repeat slugs.
 *
 * @module resources/catalog/lib/replacements
 */

import type { ComponentEntry, Replacement } from "./types";

export interface ResolvedReplacement extends Replacement {
  /** The catalog entry this replacement points at, when one exists */
  entry?: ComponentEntry;
}

/**
 * Index entries by slug and by every part number (case-insensitive).
 */
export function buildReplacementIndex(entries: readonly ComponentEntry[]): Map<string, ComponentEntry> {
  const index = new Map<string, ComponentEntry>();
  for (const entry of entries) {
    index.set(entry.slug, entry);
    index.set(entry.id.toLowerCase(), entry);
    for (const pn of entry.partNumbers) {
      const key = pn.part.toLowerCase();
      if (!index.has(key)) index.set(key, entry);
    }
  }
  return index;
}

/**
 * Resolve one replacement against the index.
 */
export function resolveReplacement(
  replacement: Replacement,
  index: Map<string, ComponentEntry>,
): ResolvedReplacement {
  const entry =
    (replacement.slug ? index.get(replacement.slug) : undefined) ?? index.get(replacement.part.toLowerCase());
  return entry ? { ...replacement, entry } : { ...replacement };
}

/**
 * Resolve all of an entry's replacements.
 */
export function resolveReplacements(
  entry: ComponentEntry,
  index: Map<string, ComponentEntry>,
): ResolvedReplacement[] {
  return entry.replacements.map((r) => resolveReplacement(r, index));
}
