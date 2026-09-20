/**
 * Search, filter and grouping over catalog entries.
 *
 * These operate on CatalogIndexEntry, the projection the list view ships, so
 * filtering never requires the full entries in the browser. ComponentEntry is
 * widened to it by toIndexEntry().
 *
 * @module resources/catalog/lib/search
 */

import type {
  CatalogIndexEntry,
  ComponentCategory,
  ComponentEntry,
  ComponentKind,
} from "./types";

export interface CatalogFilter {
  /** Matches id, slug, description, subcategory and every part number */
  query?: string;
  category?: ComponentCategory | null;
  technology?: string | null;
  kind?: ComponentKind | null;
  /** Only entries with at least one unconfirmed (or missing) section */
  unverifiedOnly?: boolean;
}

/**
 * Whether any of the entry's provenance-carrying sections is unconfirmed.
 * Entries with no confirmed sections at all count as unverified.
 *
 * The index stores the result rather than the provenance, so this runs at
 * generation time; the browser reads CatalogIndexEntry.confirmed.
 */
export function isFullyConfirmed(entry: ComponentEntry): boolean {
  const sections = Object.values(entry.provenance);
  if (sections.length === 0) return false;
  return sections.every((s) => s.status === "confirmed");
}

/** Project a full entry onto what the list view needs. */
export function toIndexEntry(entry: ComponentEntry): CatalogIndexEntry {
  const index: CatalogIndexEntry = {
    slug: entry.slug,
    id: entry.id,
    kind: entry.kind,
    category: entry.category,
    description: entry.description,
    partNumbers: entry.partNumbers,
    confirmed: isFullyConfirmed(entry),
  };
  // Omitted rather than written as undefined, so the generated JSON stays terse.
  if (entry.subcategory) index.subcategory = entry.subcategory;
  if (entry.technology) index.technology = entry.technology;
  if (entry.pinCount) index.pinCount = entry.pinCount;
  if (entry.commonality) index.commonality = entry.commonality;
  if (entry.availability) index.availability = entry.availability;
  return index;
}

function matchesQuery(entry: CatalogIndexEntry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (entry.id.toLowerCase().includes(q)) return true;
  if (entry.slug.includes(q)) return true;
  if (entry.description.toLowerCase().includes(q)) return true;
  if (entry.subcategory?.toLowerCase().includes(q)) return true;
  return entry.partNumbers.some(
    (pn) => pn.part.toLowerCase().includes(q) || pn.manufacturer.toLowerCase().includes(q),
  );
}

/**
 * Apply a filter. Every criterion must hold.
 */
export function filterComponents<T extends CatalogIndexEntry>(
  entries: readonly T[],
  filter: CatalogFilter,
): T[] {
  return entries.filter((entry) => {
    if (filter.query && !matchesQuery(entry, filter.query)) return false;
    if (filter.category && entry.category !== filter.category) return false;
    if (filter.technology && entry.technology !== filter.technology) return false;
    if (filter.kind && entry.kind !== filter.kind) return false;
    if (filter.unverifiedOnly && entry.confirmed) return false;
    return true;
  });
}

/**
 * Group entries by category, preserving input order within groups.
 */
export function groupByCategory<T extends CatalogIndexEntry>(
  entries: readonly T[],
): Map<ComponentCategory, T[]> {
  const groups = new Map<ComponentCategory, T[]>();
  for (const entry of entries) {
    const list = groups.get(entry.category);
    if (list) list.push(entry);
    else groups.set(entry.category, [entry]);
  }
  return groups;
}

/**
 * The distinct technologies present, sorted, for filter dropdowns.
 */
export function listTechnologies(entries: readonly CatalogIndexEntry[]): string[] {
  const set = new Set<string>();
  for (const entry of entries) {
    if (entry.technology) set.add(entry.technology);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}
