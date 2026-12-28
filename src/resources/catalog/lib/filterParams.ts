/**
 * The catalogue's filters as the query of its address.
 *
 * The filters lived in the list page and nowhere else, so opening a part and
 * coming Back showed the whole catalogue again, and a filtered list could not
 * be linked to. They are kept in the address: read from it when the page
 * opens, and written to it when one changes.
 *
 * @module resources/catalog/lib/filterParams
 */
import type { ComponentCategory, ComponentKind } from "@/resources/catalog/lib/types";

export interface CatalogFilterValues {
  query: string;
  category: ComponentCategory | null;
  technology: string | null;
  kind: ComponentKind | null;
  unverifiedOnly: boolean;
}

export const NO_FILTERS: CatalogFilterValues = { query: "", category: null, technology: null, kind: null, unverifiedOnly: false };

const KINDS: readonly string[] = ["part", "family"] satisfies ComponentKind[];

/**
 * The filters an address's query names. A value the catalogue does not know
 * is left out: a link from an older build, or a mistyped one, shows the whole
 * list rather than an empty one.
 */
export function filtersFromSearch(search: string, known: { categories: readonly ComponentCategory[]; technologies: readonly string[] }): CatalogFilterValues {
  const params = new URLSearchParams(search);
  const category = params.get("category");
  const technology = params.get("tech");
  const kind = params.get("kind");
  return {
    query: params.get("q") ?? "",
    category: category !== null && (known.categories as readonly string[]).includes(category) ? (category as ComponentCategory) : null,
    technology: technology !== null && known.technologies.includes(technology) ? technology : null,
    kind: kind !== null && KINDS.includes(kind) ? (kind as ComponentKind) : null,
    unverifiedOnly: params.get("unverified") === "1",
  };
}

/** The query for a set of filters, "?…" or nothing: only what is set, so the plain address is the whole list. */
export function searchFromFilters(filters: CatalogFilterValues): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.category) params.set("category", filters.category);
  if (filters.technology) params.set("tech", filters.technology);
  if (filters.kind) params.set("kind", filters.kind);
  if (filters.unverifiedOnly) params.set("unverified", "1");
  const query = params.toString();
  return query ? `?${query}` : "";
}
