/**
 * Character ROM Editor - Library Filter Logic
 *
 * Pure functions for filtering and sorting character sets.
 * These functions have no dependencies on React or browser APIs,
 * making them easy to unit test.
 */

import type { SerializedCharacterSet } from "@/tools/character-editor/lib/types";
import { getCharacterCount } from "@/tools/character-editor/lib/types";

// Re-export common filter types from shared module
export type { SortDirection, IsPinnedFilterValue } from "@/core/lib/filters/types";

// Import for local use
import type { SortDirection, IsPinnedFilterValue } from "@/core/lib/filters/types";

// Import shared filter state base
import type { BaseLibraryFilterState } from "@/core/lib/filters/filterState";

// Import shared filter utilities
import {
  matchesOptionalStringFilter,
  matchesArrayFilter,
  matchesPinnedFilter,
  sortWithPinnedFirst,
  getUniqueOptionalStrings,
  getUniqueTags,
  getUniqueNumbers,
  getSystemsForManufacturers,
  removeInvalidSystemFilters,
} from "@/core/lib/filters/utils";

/**
 * Sort field options for character sets
 */
export type SortField =
  | "name"
  | "description"
  | "source"
  | "updatedAt"
  | "createdAt"
  | "width"
  | "height"
  | "size"
  | "characters"
  | "manufacturer"
  | "system"
  | "chip"
  | "locale";

/**
 * Origin filter option values
 * Combines built-in status with user set origins
 */
export type OriginFilterValue = "built-in" | "created" | "binary" | "text" | "font" | "image" | "shared" | "copied";

/**
 * Library filter state
 *
 * Extends BaseLibraryFilterState with character-editor-specific filters.
 * See BaseLibraryFilterState for inherited fields (searchQuery, manufacturerFilters, etc.)
 */
export interface LibraryFilterState extends BaseLibraryFilterState {
  /** Character width filters (OR logic) */
  widthFilters: number[];
  /** Character height filters (OR logic) */
  heightFilters: number[];
  /** Character count filters (OR logic) */
  characterCountFilters: number[];
  /** Origin/source filters (OR logic) */
  originFilters: OriginFilterValue[];
}

// Import base filter state creation
import { createEmptyBaseFilterState } from "@/core/lib/filters/filterState";

/**
 * Create an empty filter state
 */
export function createEmptyFilterState(): LibraryFilterState {
  return {
    ...createEmptyBaseFilterState(),
    // Character-editor-specific filters
    widthFilters: [],
    heightFilters: [],
    characterCountFilters: [],
    originFilters: [],
  };
}

/**
 * Check if any filters are active
 */
export function hasActiveFilters(filters: LibraryFilterState): boolean {
  return (
    filters.searchQuery.length > 0 ||
    filters.widthFilters.length > 0 ||
    filters.heightFilters.length > 0 ||
    filters.characterCountFilters.length > 0 ||
    filters.manufacturerFilters.length > 0 ||
    filters.systemFilters.length > 0 ||
    filters.chipFilters.length > 0 ||
    filters.localeFilters.length > 0 ||
    filters.tagFilters.length > 0 ||
    filters.sourceFilters.length > 0 ||
    filters.isPinnedFilters.length > 0 ||
    filters.originFilters.length > 0
  );
}

/**
 * Check if any dropdown filters are active (excludes search query)
 * Used to determine if the filter toggle button should show active state
 */
export function hasActiveDropdownFilters(filters: LibraryFilterState): boolean {
  return (
    filters.widthFilters.length > 0 ||
    filters.heightFilters.length > 0 ||
    filters.characterCountFilters.length > 0 ||
    filters.manufacturerFilters.length > 0 ||
    filters.systemFilters.length > 0 ||
    filters.chipFilters.length > 0 ||
    filters.localeFilters.length > 0 ||
    filters.tagFilters.length > 0 ||
    filters.sourceFilters.length > 0 ||
    filters.isPinnedFilters.length > 0 ||
    filters.originFilters.length > 0
  );
}

/**
 * Count the number of active dropdown filter categories
 */
export function countActiveDropdownFilters(filters: LibraryFilterState): number {
  let count = 0;
  if (filters.widthFilters.length > 0) count++;
  if (filters.heightFilters.length > 0) count++;
  if (filters.characterCountFilters.length > 0) count++;
  if (filters.manufacturerFilters.length > 0) count++;
  if (filters.systemFilters.length > 0) count++;
  if (filters.chipFilters.length > 0) count++;
  if (filters.localeFilters.length > 0) count++;
  if (filters.tagFilters.length > 0) count++;
  if (filters.sourceFilters.length > 0) count++;
  if (filters.isPinnedFilters.length > 0) count++;
  if (filters.originFilters.length > 0) count++;
  return count;
}

/**
 * Check if a character set matches the search query
 * Searches across name, description, source, manufacturer, system, chip, locale, tags, notes, and isBuiltIn status
 */
export function matchesSearchQuery(set: SerializedCharacterSet, query: string): boolean {
  if (!query.trim()) return true;

  const lowerQuery = query.toLowerCase();
  const tagsMatch = (set.metadata.tags ?? []).some((tag) => tag.toLowerCase().includes(lowerQuery));

  // Check notes content
  const notesMatch = (set.metadata.notes ?? []).some((note) => note.text.toLowerCase().includes(lowerQuery));

  // A set is also found by its kind: by the kind's word, or by the start of it from four
  // letters on. Matching any part of the word either way round, "t" found every set there
  // is, "in" every built-in one and "us" every one of the user's.
  const kind = query.trim().toLowerCase();
  const kindTerms = set.metadata.isBuiltIn ? ["built-in", "builtin", "built in"] : ["user", "custom", "user-created"];
  const isBuiltInMatch = kindTerms.some((term) => kind === term || (kind.length >= 4 && term.startsWith(kind)));

  return (
    set.metadata.name.toLowerCase().includes(lowerQuery) ||
    set.metadata.description.toLowerCase().includes(lowerQuery) ||
    set.metadata.source.toLowerCase().includes(lowerQuery) ||
    (set.metadata.manufacturer?.toLowerCase().includes(lowerQuery) ?? false) ||
    (set.metadata.system?.toLowerCase().includes(lowerQuery) ?? false) ||
    (set.metadata.chip?.toLowerCase().includes(lowerQuery) ?? false) ||
    (set.metadata.locale?.toLowerCase().includes(lowerQuery) ?? false) ||
    tagsMatch ||
    notesMatch ||
    isBuiltInMatch
  );
}

/**
 * Check if a character set matches the size filters
 */
export function matchesSizeFilters(
  set: SerializedCharacterSet,
  widthFilters: number[],
  heightFilters: number[],
): boolean {
  if (widthFilters.length > 0 && !widthFilters.includes(set.config.width)) {
    return false;
  }
  if (heightFilters.length > 0 && !heightFilters.includes(set.config.height)) {
    return false;
  }
  return true;
}

/**
 * Check if a character set matches the manufacturer filter
 */
export function matchesManufacturerFilter(set: SerializedCharacterSet, manufacturerFilters: string[]): boolean {
  return matchesOptionalStringFilter(set, manufacturerFilters, (s) => s.metadata.manufacturer);
}

/**
 * Check if a character set matches the system filter
 */
export function matchesSystemFilter(set: SerializedCharacterSet, systemFilters: string[]): boolean {
  return matchesOptionalStringFilter(set, systemFilters, (s) => s.metadata.system);
}

/**
 * Check if a character set matches the chip filter
 */
export function matchesChipFilter(set: SerializedCharacterSet, chipFilters: string[]): boolean {
  return matchesOptionalStringFilter(set, chipFilters, (s) => s.metadata.chip);
}

/**
 * Check if a character set matches the locale filter
 */
export function matchesLocaleFilter(set: SerializedCharacterSet, localeFilters: string[]): boolean {
  return matchesOptionalStringFilter(set, localeFilters, (s) => s.metadata.locale);
}

/**
 * Check if a character set matches the character count filter
 */
export function matchesCharacterCountFilter(set: SerializedCharacterSet, characterCountFilters: number[]): boolean {
  if (characterCountFilters.length === 0) return true;
  return characterCountFilters.includes(getCharacterCount(set));
}

/**
 * Check if a character set matches the tag filter
 * Uses OR logic - matches if ANY selected tag is present
 */
export function matchesTagFilter(set: SerializedCharacterSet, tagFilters: string[]): boolean {
  return matchesArrayFilter(set, tagFilters, (s) => s.metadata.tags ?? []);
}

/**
 * Check if a character set matches the source filter
 */
export function matchesSourceFilter(set: SerializedCharacterSet, sourceFilters: string[]): boolean {
  return matchesOptionalStringFilter(set, sourceFilters, (s) => s.metadata.source);
}

/**
 * Check if a character set matches the isPinned filters
 * Uses OR logic - matches if ANY selected filter matches
 */
export function matchesIsPinnedFilter(set: SerializedCharacterSet, isPinnedFilters: IsPinnedFilterValue[]): boolean {
  return matchesPinnedFilter(set, isPinnedFilters, (s) => s.metadata.isPinned ?? false);
}

/**
 * Check if a character set matches the origin filters
 * Uses OR logic - matches if ANY selected filter matches
 * "built-in" matches sets with isBuiltIn === true
 * "created", "imported", "copied" match user sets based on their origin field
 */
export function matchesOriginFilter(set: SerializedCharacterSet, originFilters: OriginFilterValue[]): boolean {
  if (originFilters.length === 0) return true;

  // Built-in sets match "built-in" filter
  if (set.metadata.isBuiltIn) {
    return originFilters.includes("built-in");
  }

  // User sets match based on their origin field
  // Default to "created" for legacy data without origin field
  const origin = set.metadata.origin ?? "created";
  return originFilters.includes(origin);
}

/**
 * Check if a character set matches all filters
 */
export function matchesAllFilters(set: SerializedCharacterSet, filters: LibraryFilterState): boolean {
  return (
    matchesSearchQuery(set, filters.searchQuery) &&
    matchesSizeFilters(set, filters.widthFilters, filters.heightFilters) &&
    matchesManufacturerFilter(set, filters.manufacturerFilters) &&
    matchesSystemFilter(set, filters.systemFilters) &&
    matchesChipFilter(set, filters.chipFilters) &&
    matchesLocaleFilter(set, filters.localeFilters) &&
    matchesCharacterCountFilter(set, filters.characterCountFilters) &&
    matchesTagFilter(set, filters.tagFilters) &&
    matchesSourceFilter(set, filters.sourceFilters) &&
    matchesIsPinnedFilter(set, filters.isPinnedFilters) &&
    matchesOriginFilter(set, filters.originFilters)
  );
}

/**
 * Filter character sets based on filter state
 */
export function filterCharacterSets(
  sets: SerializedCharacterSet[],
  filters: LibraryFilterState,
): SerializedCharacterSet[] {
  return sets.filter((set) => matchesAllFilters(set, filters));
}

/**
 * Compare two character sets by the specified field
 */
export function compareByField(a: SerializedCharacterSet, b: SerializedCharacterSet, field: SortField): number {
  switch (field) {
    case "name":
      return a.metadata.name.localeCompare(b.metadata.name);
    case "description":
      return (a.metadata.description || "").localeCompare(b.metadata.description || "");
    case "source":
      return (a.metadata.source || "").localeCompare(b.metadata.source || "");
    case "updatedAt":
      return a.metadata.updatedAt - b.metadata.updatedAt;
    case "createdAt":
      return a.metadata.createdAt - b.metadata.createdAt;
    case "width":
      return a.config.width - b.config.width;
    case "height":
      return a.config.height - b.config.height;
    case "size": {
      const aSize = a.config.width * a.config.height;
      const bSize = b.config.width * b.config.height;
      return aSize - bSize;
    }
    case "characters":
      return getCharacterCount(a) - getCharacterCount(b);
    case "manufacturer":
      return (a.metadata.manufacturer || "").localeCompare(b.metadata.manufacturer || "");
    case "system":
      return (a.metadata.system || "").localeCompare(b.metadata.system || "");
    case "chip":
      return (a.metadata.chip || "").localeCompare(b.metadata.chip || "");
    case "locale":
      return (a.metadata.locale || "").localeCompare(b.metadata.locale || "");
    default:
      return 0;
  }
}

/**
 * Sort character sets by field and direction
 * Pinned items always come first, then sorted by the specified field
 */
export function sortCharacterSets(
  sets: SerializedCharacterSet[],
  field: SortField,
  direction: SortDirection,
): SerializedCharacterSet[] {
  return sortWithPinnedFirst(
    sets,
    (s) => s.metadata.isPinned ?? false,
    (a, b) => compareByField(a, b, field),
    direction,
  );
}

/**
 * Filter and sort character sets in one operation
 */
export function filterAndSortCharacterSets(
  sets: SerializedCharacterSet[],
  filters: LibraryFilterState,
  sortField: SortField,
  sortDirection: SortDirection,
): SerializedCharacterSet[] {
  const filtered = filterCharacterSets(sets, filters);
  return sortCharacterSets(filtered, sortField, sortDirection);
}

// ============================================================================
// Available values extraction
// ============================================================================

/**
 * Get unique manufacturers from character sets
 */
export function getAvailableManufacturers(sets: SerializedCharacterSet[]): string[] {
  return getUniqueOptionalStrings(sets, (s) => s.metadata.manufacturer);
}

/**
 * Get unique systems from character sets
 * If manufacturerFilters is provided, only returns systems for those manufacturers
 */
export function getAvailableSystems(sets: SerializedCharacterSet[], manufacturerFilters?: string[]): string[] {
  return getSystemsForManufacturers(
    sets,
    manufacturerFilters ?? [],
    (s) => s.metadata.manufacturer,
    (s) => s.metadata.system,
  );
}

/**
 * Get unique chips from character sets
 */
export function getAvailableChips(sets: SerializedCharacterSet[]): string[] {
  return getUniqueOptionalStrings(sets, (s) => s.metadata.chip);
}

/**
 * Get unique locales from character sets
 */
export function getAvailableLocales(sets: SerializedCharacterSet[]): string[] {
  return getUniqueOptionalStrings(sets, (s) => s.metadata.locale);
}

/**
 * Get unique character counts from character sets
 */
export function getAvailableCharacterCounts(sets: SerializedCharacterSet[]): number[] {
  return getUniqueNumbers(sets, (s) => getCharacterCount(s));
}

/**
 * Get unique tags from character sets
 */
export function getAvailableTags(sets: SerializedCharacterSet[]): string[] {
  return getUniqueTags(sets, (s) => s.metadata.tags ?? []);
}

/**
 * Get unique sources from character sets
 */
export function getAvailableSources(sets: SerializedCharacterSet[]): string[] {
  return getUniqueOptionalStrings(sets, (s) => s.metadata.source);
}

/**
 * Get unique origins from character sets
 * Built-in sets return "built-in", user sets return their origin field
 */
export function getAvailableOrigins(sets: SerializedCharacterSet[]): OriginFilterValue[] {
  const origins = new Set<OriginFilterValue>();
  for (const set of sets) {
    if (set.metadata.isBuiltIn) {
      origins.add("built-in");
    } else {
      // Default to "created" for legacy data without origin field
      origins.add(set.metadata.origin ?? "created");
    }
  }
  return Array.from(origins).sort();
}

/**
 * Get valid systems for the current manufacturer selection
 * Used to clear invalid system filters when manufacturers change
 */
export function getValidSystemsForManufacturers(
  sets: SerializedCharacterSet[],
  manufacturerFilters: string[],
): Set<string> {
  const validSystems = getSystemsForManufacturers(
    sets,
    manufacturerFilters,
    (s) => s.metadata.manufacturer,
    (s) => s.metadata.system,
  );
  return new Set(validSystems);
}

/**
 * Filter out invalid system selections when manufacturers change
 */
export function filterInvalidSystems(
  currentSystemFilters: string[],
  sets: SerializedCharacterSet[],
  manufacturerFilters: string[],
): string[] {
  if (manufacturerFilters.length === 0) {
    return currentSystemFilters;
  }

  const validSystems = getAvailableSystems(sets, manufacturerFilters);
  return removeInvalidSystemFilters(currentSystemFilters, validSystems);
}

// ============================================================================
// Pagination (Re-exported from shared pagination module)
// ============================================================================

export {
  PAGE_SIZE_OPTIONS,
  DEFAULT_PAGE_SIZE,
  paginateItems,
  parsePageSize,
} from "@/core/lib/pagination/paginationUtils";

export type { PageSize, PaginationState, PaginatedResult } from "@/core/lib/pagination/paginationUtils";
