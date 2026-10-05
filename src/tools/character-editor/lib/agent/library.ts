/**
 * Listing the Character ROM Editor's sets for agents: the query a list or
 * view call carries, applied over the page's own filters, and each set as a
 * call returns it. The library and Export All pages both list through here.
 *
 * @module tools/character-editor/lib/agent/library
 */

import { AgentToolError } from "@/core/agent/lib/registry";
import {
  createEmptyFilterState,
  filterAndSortCharacterSets,
  getAvailableCharacterCounts,
  getAvailableChips,
  getAvailableLocales,
  getAvailableManufacturers,
  getAvailableOrigins,
  getAvailableSources,
  getAvailableSystems,
  getAvailableTags,
  type IsPinnedFilterValue,
  type LibraryFilterState,
  type OriginFilterValue,
  type SortField,
} from "@/tools/character-editor/lib/library/filters";
import { getCharacterCount, type SerializedCharacterSet } from "@/tools/character-editor/lib/types";

export interface QueryInput {
  clearFilters?: boolean;
  search?: string;
  widths?: number[];
  heights?: number[];
  characterCounts?: number[];
  manufacturers?: string[];
  systems?: string[];
  chips?: string[];
  locales?: string[];
  tags?: string[];
  sources?: string[];
  pinned?: string;
  origin?: string[];
}

export const FILTER_FIELDS = ["clearFilters", "search", "widths", "heights", "characterCounts", "manufacturers", "systems", "chips", "locales", "tags", "sources", "pinned", "origin"] as const;

/** The page's filters with the query's fields applied; fields left out keep the page's. */
export function applyQuery(current: LibraryFilterState, query: QueryInput): LibraryFilterState {
  const filters = query.clearFilters ? createEmptyFilterState() : current;
  return {
    ...filters,
    searchQuery: query.search ?? filters.searchQuery,
    widthFilters: query.widths ?? filters.widthFilters,
    heightFilters: query.heights ?? filters.heightFilters,
    characterCountFilters: query.characterCounts ?? filters.characterCountFilters,
    manufacturerFilters: query.manufacturers ?? filters.manufacturerFilters,
    systemFilters: query.systems ?? filters.systemFilters,
    chipFilters: query.chips ?? filters.chipFilters,
    localeFilters: query.locales ?? filters.localeFilters,
    tagFilters: query.tags ?? filters.tagFilters,
    sourceFilters: query.sources ?? filters.sourceFilters,
    isPinnedFilters: query.pinned === undefined ? filters.isPinnedFilters : query.pinned === "any" ? [] : [query.pinned as IsPinnedFilterValue],
    originFilters: (query.origin as OriginFilterValue[] | undefined) ?? filters.originFilters,
  };
}

/** A set by its id, or by its exact name when one set has it. `listTool` is the tool on the page that lists them. */
export function findSet(all: readonly SerializedCharacterSet[], ref: string, listTool = "charrom_list_sets"): SerializedCharacterSet {
  const byId = all.find((set) => set.metadata.id === ref);
  if (byId) return byId;
  const named = all.filter((set) => set.metadata.name.trim().toLowerCase() === ref.trim().toLowerCase());
  if (named.length === 1) return named[0]!;
  if (named.length > 1) throw new AgentToolError("invalid-input", `${named.length} sets are named "${ref}"; give one of their ids: ${named.map((set) => set.metadata.id).join(", ")}.`);
  throw new AgentToolError("not-found", `No character set has the id or name "${ref}" (see ${listTool}).`);
}

/** A set as list and view calls return it. */
export function describeSet(set: SerializedCharacterSet) {
  const { metadata, config } = set;
  return {
    id: metadata.id,
    name: metadata.name,
    width: config.width,
    height: config.height,
    characters: getCharacterCount(set),
    ...(metadata.isBuiltIn && { builtIn: true }),
    pinned: metadata.isPinned === true,
    ...(metadata.description && { description: metadata.description }),
    ...(metadata.manufacturer && { manufacturer: metadata.manufacturer }),
    ...(metadata.system && { system: metadata.system }),
    ...(metadata.chip && { chip: metadata.chip }),
    ...(metadata.locale && { locale: metadata.locale }),
    ...(metadata.source && { source: metadata.source }),
    ...(metadata.tags?.length && { tags: metadata.tags }),
    updated: new Date(metadata.updatedAt).toISOString(),
  };
}

export interface ListInput extends QueryInput {
  sort?: string;
  direction?: "asc" | "desc";
  filterValues?: boolean;
  offset?: number;
  limit?: number;
}

/** What `charrom_list_sets` returns: the sets the query matches over the page's filters, sorted as asked or as the page sorts. */
export function listSets(
  all: SerializedCharacterSet[],
  input: ListInput,
  page: { filters: LibraryFilterState; sortField: SortField; sortDirection: "asc" | "desc"; sizes: { width: number; height: number }[] },
) {
  const query = applyQuery(page.filters, input);
  const matched = filterAndSortCharacterSets(all, query, (input.sort as SortField | undefined) ?? page.sortField, input.direction ?? page.sortDirection);
  const offset = input.offset ?? 0;
  return {
    total: all.length,
    matched: matched.length,
    offset,
    sets: matched.slice(offset, offset + (input.limit ?? 50)).map(describeSet),
    ...(input.filterValues && {
      filterValues: {
        sizes: page.sizes,
        characterCounts: getAvailableCharacterCounts(all),
        manufacturers: getAvailableManufacturers(all),
        systems: getAvailableSystems(all, query.manufacturerFilters),
        chips: getAvailableChips(all),
        locales: getAvailableLocales(all),
        tags: getAvailableTags(all),
        sources: getAvailableSources(all),
        origin: getAvailableOrigins(all),
      },
    }),
  };
}
