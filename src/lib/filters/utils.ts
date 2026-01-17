/**
 * Shared Filter Utilities
 *
 * Generic filter and sort functions that can be used across different tools.
 * These functions use getter callbacks to work with any data type.
 *
 * @module lib/filters/utils
 */

import type { SortDirection, IsPinnedFilterValue } from "./types";

// ============================================================================
// Filter Matching Functions
// ============================================================================

/**
 * Check if an item matches an optional string field filter.
 * Used for fields like manufacturer, system, chip, locale, source.
 *
 * @param item - The item to check
 * @param filters - Array of filter values (empty means no filter)
 * @param getField - Getter function to extract the field value
 * @returns true if filters is empty or item's field matches any filter value
 *
 * @example
 * ```typescript
 * // Check if document matches manufacturer filter
 * const matches = matchesOptionalStringFilter(
 *   doc,
 *   manufacturerFilters,
 *   (d) => d.metadata.manufacturer
 * );
 * ```
 */
export function matchesOptionalStringFilter<T>(
  item: T,
  filters: string[],
  getField: (item: T) => string | undefined
): boolean {
  if (filters.length === 0) return true;
  const value = getField(item);
  if (!value) return false;
  return filters.includes(value);
}

/**
 * Check if an item matches an array filter using OR logic.
 * Used for tags - matches if ANY selected filter value is present in the item's array.
 *
 * @param item - The item to check
 * @param filters - Array of filter values (empty means no filter)
 * @param getArray - Getter function to extract the array field
 * @returns true if filters is empty or any filter value exists in item's array
 *
 * @example
 * ```typescript
 * // Check if document matches tag filter
 * const matches = matchesArrayFilter(
 *   doc,
 *   tagFilters,
 *   (d) => d.metadata.tags ?? []
 * );
 * ```
 */
export function matchesArrayFilter<T>(
  item: T,
  filters: string[],
  getArray: (item: T) => string[]
): boolean {
  if (filters.length === 0) return true;
  const itemArray = getArray(item);
  return filters.some((filter) => itemArray.includes(filter));
}

/**
 * Check if an item matches the isPinned filter.
 *
 * @param item - The item to check
 * @param filters - Array of pinned filter values (empty means no filter)
 * @param getIsPinned - Getter function to extract isPinned status
 * @returns true if filters is empty or item's pinned status matches any filter
 *
 * @example
 * ```typescript
 * // Check if document matches pinned filter
 * const matches = matchesPinnedFilter(
 *   doc,
 *   isPinnedFilters,
 *   (d) => d.metadata.isPinned ?? false
 * );
 * ```
 */
export function matchesPinnedFilter<T>(
  item: T,
  filters: IsPinnedFilterValue[],
  getIsPinned: (item: T) => boolean
): boolean {
  if (filters.length === 0) return true;
  const isPinned = getIsPinned(item);
  return filters.some((filter) => {
    if (filter === "pinned") return isPinned === true;
    if (filter === "not-pinned") return isPinned === false;
    return false;
  });
}

// ============================================================================
// Sorting Functions
// ============================================================================

/**
 * Sort items with pinned items always appearing first.
 * This wraps a compare function to ensure pinned items come before non-pinned.
 *
 * @param items - Array of items to sort
 * @param getIsPinned - Getter function to extract isPinned status
 * @param compare - Comparison function for non-pinned sorting
 * @param direction - Sort direction ("asc" or "desc")
 * @returns New sorted array (does not mutate input)
 *
 * @example
 * ```typescript
 * // Sort documents by name with pinned first
 * const sorted = sortWithPinnedFirst(
 *   docs,
 *   (d) => d.metadata.isPinned ?? false,
 *   (a, b) => a.metadata.name.localeCompare(b.metadata.name),
 *   "asc"
 * );
 * ```
 */
export function sortWithPinnedFirst<T>(
  items: T[],
  getIsPinned: (item: T) => boolean,
  compare: (a: T, b: T) => number,
  direction: SortDirection
): T[] {
  return [...items].sort((a, b) => {
    // Pinned items always come first
    const aPinned = getIsPinned(a) ? 1 : 0;
    const bPinned = getIsPinned(b) ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;

    // Apply selected sort with direction
    const comparison = compare(a, b);
    return direction === "asc" ? comparison : -comparison;
  });
}

// ============================================================================
// Unique Value Extraction Functions
// ============================================================================

/**
 * Extract unique string values from an optional field across items.
 * Used for getting available manufacturers, systems, chips, locales, sources.
 *
 * @param items - Array of items to extract from
 * @param getValue - Getter function to extract the optional field
 * @returns Sorted array of unique non-empty values
 *
 * @example
 * ```typescript
 * // Get all unique manufacturers
 * const manufacturers = getUniqueOptionalStrings(
 *   docs,
 *   (d) => d.metadata.manufacturer
 * );
 * ```
 */
export function getUniqueOptionalStrings<T>(
  items: T[],
  getValue: (item: T) => string | undefined
): string[] {
  const values = new Set<string>();
  for (const item of items) {
    const value = getValue(item);
    if (value) {
      values.add(value);
    }
  }
  return Array.from(values).sort();
}

/**
 * Extract unique tags from items that have a tags array.
 *
 * @param items - Array of items to extract from
 * @param getTags - Getter function to extract tags array
 * @returns Sorted array of unique tags
 *
 * @example
 * ```typescript
 * // Get all unique tags
 * const tags = getUniqueTags(
 *   docs,
 *   (d) => d.metadata.tags ?? []
 * );
 * ```
 */
export function getUniqueTags<T>(
  items: T[],
  getTags: (item: T) => string[]
): string[] {
  const tags = new Set<string>();
  for (const item of items) {
    for (const tag of getTags(item)) {
      tags.add(tag);
    }
  }
  return Array.from(tags).sort();
}

/**
 * Extract unique numeric values from a field across items.
 * Used for getting available widths, heights, character counts.
 *
 * @param items - Array of items to extract from
 * @param getValue - Getter function to extract the numeric value
 * @returns Sorted array of unique values (ascending)
 *
 * @example
 * ```typescript
 * // Get all unique character counts
 * const counts = getUniqueNumbers(
 *   sets,
 *   (s) => getCharacterCount(s)
 * );
 * ```
 */
export function getUniqueNumbers<T>(
  items: T[],
  getValue: (item: T) => number
): number[] {
  const values = new Set<number>();
  for (const item of items) {
    values.add(getValue(item));
  }
  return Array.from(values).sort((a, b) => a - b);
}

// ============================================================================
// Cascading Filter Functions
// ============================================================================

/**
 * Filter available systems based on selected manufacturers.
 * When manufacturer filters are active, only systems from those manufacturers are valid.
 *
 * @param items - Array of items to check
 * @param manufacturerFilters - Currently selected manufacturer filters
 * @param getManufacturer - Getter for manufacturer field
 * @param getSystem - Getter for system field
 * @returns Array of valid system values
 *
 * @example
 * ```typescript
 * const validSystems = getSystemsForManufacturers(
 *   docs,
 *   ["Commodore"],
 *   (d) => d.metadata.manufacturer,
 *   (d) => d.metadata.system
 * );
 * ```
 */
export function getSystemsForManufacturers<T>(
  items: T[],
  manufacturerFilters: string[],
  getManufacturer: (item: T) => string | undefined,
  getSystem: (item: T) => string | undefined
): string[] {
  const systems = new Set<string>();

  for (const item of items) {
    const system = getSystem(item);
    if (!system) continue;

    // If no manufacturer filter, include all systems
    if (manufacturerFilters.length === 0) {
      systems.add(system);
      continue;
    }

    // Only include systems from selected manufacturers
    const manufacturer = getManufacturer(item);
    if (manufacturer && manufacturerFilters.includes(manufacturer)) {
      systems.add(system);
    }
  }

  return Array.from(systems).sort();
}

/**
 * Remove system filter values that are no longer valid based on manufacturer selection.
 *
 * @param currentSystemFilters - Currently selected system filters
 * @param validSystems - Array of valid system values (from getSystemsForManufacturers)
 * @returns Filtered array containing only valid system filter values
 *
 * @example
 * ```typescript
 * const validSystems = getSystemsForManufacturers(docs, manufacturerFilters, ...);
 * const updatedFilters = removeInvalidSystemFilters(systemFilters, validSystems);
 * ```
 */
export function removeInvalidSystemFilters(
  currentSystemFilters: string[],
  validSystems: string[]
): string[] {
  const validSet = new Set(validSystems);
  return currentSystemFilters.filter((system) => validSet.has(system));
}

// ============================================================================
// Filter State Helpers
// ============================================================================

/**
 * Count the number of arrays that have at least one element.
 * Useful for counting active filter categories.
 *
 * @param arrays - Arrays to check
 * @returns Number of arrays with length > 0
 *
 * @example
 * ```typescript
 * const activeCount = countNonEmptyArrays(
 *   filters.tagFilters,
 *   filters.sourceFilters,
 *   filters.manufacturerFilters
 * );
 * ```
 */
export function countNonEmptyArrays(...arrays: unknown[][]): number {
  return arrays.filter((arr) => arr.length > 0).length;
}

/**
 * Check if any of the provided arrays has at least one element.
 *
 * @param arrays - Arrays to check
 * @returns true if any array has length > 0
 *
 * @example
 * ```typescript
 * const hasFilters = hasAnyNonEmptyArray(
 *   filters.tagFilters,
 *   filters.sourceFilters
 * );
 * ```
 */
export function hasAnyNonEmptyArray(...arrays: unknown[][]): boolean {
  return arrays.some((arr) => arr.length > 0);
}
