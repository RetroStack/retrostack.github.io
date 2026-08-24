/**
 * Search, filter and grouping over catalog entries.
 *
 * @module resources/catalog/lib/search
 */

import type { ComponentCategory, ComponentEntry, ComponentKind } from "./types";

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
 */
export function isFullyConfirmed(entry: ComponentEntry): boolean {
  const sections = Object.values(entry.provenance);
  if (sections.length === 0) return false;
  return sections.every((s) => s.status === "confirmed");
}

function matchesQuery(entry: ComponentEntry, query: string): boolean {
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
export function filterComponents(entries: readonly ComponentEntry[], filter: CatalogFilter): ComponentEntry[] {
  return entries.filter((entry) => {
    if (filter.query && !matchesQuery(entry, filter.query)) return false;
    if (filter.category && entry.category !== filter.category) return false;
    if (filter.technology && entry.technology !== filter.technology) return false;
    if (filter.kind && entry.kind !== filter.kind) return false;
    if (filter.unverifiedOnly && isFullyConfirmed(entry)) return false;
    return true;
  });
}

/**
 * Group entries by category, preserving input order within groups.
 */
export function groupByCategory(entries: readonly ComponentEntry[]): Map<ComponentCategory, ComponentEntry[]> {
  const groups = new Map<ComponentCategory, ComponentEntry[]>();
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
export function listTechnologies(entries: readonly ComponentEntry[]): string[] {
  const set = new Set<string>();
  for (const entry of entries) {
    if (entry.technology) set.add(entry.technology);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}
