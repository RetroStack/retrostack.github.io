/**
 * Base Filter State Interface
 *
 * Shared filter state fields and utilities used across tools.
 * Tool-specific filter states should extend BaseLibraryFilterState.
 *
 * @module lib/filters/filterState
 */

import type { IsPinnedFilterValue } from "./types";

/**
 * Base filter state with common fields shared across tools
 *
 * Both Character ROM Editor and Binary ROM Editor filter by these fields.
 * Tool-specific filter states extend this with additional fields.
 *
 * @example
 * ```typescript
 * // Character editor extends with character-specific filters
 * interface CharacterFilterState extends BaseLibraryFilterState {
 *   widthFilters: number[];
 *   heightFilters: number[];
 *   characterCountFilters: number[];
 *   originFilters: CharacterSetOrigin[];
 * }
 *
 * // Binary editor extends with binary-specific filters
 * interface BinaryFilterState extends BaseLibraryFilterState {
 *   fileSizeFilters: FileSizeRange[];
 *   dateRangeFilters: DateRangeFilter[];
 *   originFilters: DocumentOrigin[];
 * }
 * ```
 */
export interface BaseLibraryFilterState {
  /** Text search query */
  searchQuery: string;
  /** Filter by manufacturer (OR logic) */
  manufacturerFilters: string[];
  /** Filter by system/platform (OR logic) */
  systemFilters: string[];
  /** Filter by ROM chip (OR logic) */
  chipFilters: string[];
  /** Filter by locale/region (OR logic) */
  localeFilters: string[];
  /** Filter by user-defined tags (OR logic) */
  tagFilters: string[];
  /** Filter by source attribution (OR logic) */
  sourceFilters: string[];
  /** Filter by pinned status (OR logic) */
  isPinnedFilters: IsPinnedFilterValue[];
}

/**
 * Create an empty base filter state
 */
export function createEmptyBaseFilterState(): BaseLibraryFilterState {
  return {
    searchQuery: "",
    manufacturerFilters: [],
    systemFilters: [],
    chipFilters: [],
    localeFilters: [],
    tagFilters: [],
    sourceFilters: [],
    isPinnedFilters: [],
  };
}

/**
 * Keys of the base filter state that are array filters (excluding searchQuery)
 */
export const BASE_FILTER_ARRAY_KEYS: (keyof BaseLibraryFilterState)[] = [
  "manufacturerFilters",
  "systemFilters",
  "chipFilters",
  "localeFilters",
  "tagFilters",
  "sourceFilters",
  "isPinnedFilters",
];

/**
 * Check if any base filters are active
 *
 * @param filters - Filter state to check
 * @returns true if any filter has values
 */
export function hasActiveBaseFilters(filters: BaseLibraryFilterState): boolean {
  return (
    filters.searchQuery.length > 0 ||
    filters.manufacturerFilters.length > 0 ||
    filters.systemFilters.length > 0 ||
    filters.chipFilters.length > 0 ||
    filters.localeFilters.length > 0 ||
    filters.tagFilters.length > 0 ||
    filters.sourceFilters.length > 0 ||
    filters.isPinnedFilters.length > 0
  );
}

/**
 * Check if any base dropdown filters are active (excludes searchQuery)
 *
 * @param filters - Filter state to check
 * @returns true if any dropdown filter has values
 */
export function hasActiveBaseDropdownFilters(filters: BaseLibraryFilterState): boolean {
  return (
    filters.manufacturerFilters.length > 0 ||
    filters.systemFilters.length > 0 ||
    filters.chipFilters.length > 0 ||
    filters.localeFilters.length > 0 ||
    filters.tagFilters.length > 0 ||
    filters.sourceFilters.length > 0 ||
    filters.isPinnedFilters.length > 0
  );
}

/**
 * Count the number of active base dropdown filter categories
 *
 * @param filters - Filter state to check
 * @returns number of dropdown filter categories with values
 */
export function countActiveBaseDropdownFilters(filters: BaseLibraryFilterState): number {
  let count = 0;
  if (filters.manufacturerFilters.length > 0) count++;
  if (filters.systemFilters.length > 0) count++;
  if (filters.chipFilters.length > 0) count++;
  if (filters.localeFilters.length > 0) count++;
  if (filters.tagFilters.length > 0) count++;
  if (filters.sourceFilters.length > 0) count++;
  if (filters.isPinnedFilters.length > 0) count++;
  return count;
}
