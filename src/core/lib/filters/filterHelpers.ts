/**
 * Generic Filter Helper Functions
 *
 * Provides factory functions for creating filter state checkers
 * that work with any filter state type. This eliminates duplication
 * of hasActiveFilters, countActiveDropdownFilters, etc. across tools.
 *
 * @module lib/filters/filterHelpers
 */

/**
 * Type representing a filter state object where values are arrays
 * (for multi-select filters) or strings (for search query)
 */
export type FilterStateObject = Record<string, unknown[] | string>;

/**
 * Check if a filter value has active selections
 */
function isFilterActive(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === "string") {
    return value.length > 0;
  }
  return false;
}

/**
 * Create a set of filter state checking functions for a given filter state type.
 *
 * This factory function generates hasActiveFilters, hasActiveDropdownFilters,
 * and countActiveDropdownFilters functions tailored to your specific filter state.
 *
 * @param allFilterKeys - All keys in the filter state that should be checked
 * @param searchQueryKey - The key for the search query (excluded from dropdown checks)
 *
 * @example
 * ```typescript
 * const {
 *   hasActiveFilters,
 *   hasActiveDropdownFilters,
 *   countActiveDropdownFilters,
 * } = createFilterStateChecker<CharacterFilterState>(
 *   ['searchQuery', 'widthFilters', 'heightFilters', 'manufacturerFilters', ...],
 *   'searchQuery'
 * );
 *
 * // Then use:
 * if (hasActiveFilters(filters)) { ... }
 * const count = countActiveDropdownFilters(filters);
 * ```
 */
export function createFilterStateChecker<T extends FilterStateObject>(
  allFilterKeys: (keyof T)[],
  searchQueryKey: keyof T = "searchQuery" as keyof T
) {
  const dropdownKeys = allFilterKeys.filter((key) => key !== searchQueryKey);

  return {
    /**
     * Check if any filters are active (including search query)
     */
    hasActiveFilters: (filters: T): boolean => {
      return allFilterKeys.some((key) => isFilterActive(filters[key]));
    },

    /**
     * Check if any dropdown filters are active (excludes search query)
     */
    hasActiveDropdownFilters: (filters: T): boolean => {
      return dropdownKeys.some((key) => isFilterActive(filters[key]));
    },

    /**
     * Count the number of active dropdown filter categories
     */
    countActiveDropdownFilters: (filters: T): number => {
      return dropdownKeys.reduce((count, key) => {
        return isFilterActive(filters[key]) ? count + 1 : count;
      }, 0);
    },
  };
}

/**
 * Check if any filters in a state object are active
 *
 * Generic version that works with any filter state shape.
 * For better type safety, use createFilterStateChecker instead.
 *
 * @param filters - Filter state object
 * @param keys - Keys to check
 */
export function hasAnyActiveFilters<T extends FilterStateObject>(
  filters: T,
  keys: (keyof T)[]
): boolean {
  return keys.some((key) => isFilterActive(filters[key]));
}

/**
 * Count active filters in a state object
 *
 * Generic version that works with any filter state shape.
 * For better type safety, use createFilterStateChecker instead.
 *
 * @param filters - Filter state object
 * @param keys - Keys to check
 */
export function countActiveFilters<T extends FilterStateObject>(
  filters: T,
  keys: (keyof T)[]
): number {
  return keys.reduce((count, key) => {
    return isFilterActive(filters[key]) ? count + 1 : count;
  }, 0);
}

/**
 * Create an empty filter state from a list of keys
 *
 * @param arrayKeys - Keys that should be initialized as empty arrays
 * @param stringKeys - Keys that should be initialized as empty strings (default: ['searchQuery'])
 */
export function createEmptyFilterState<T extends FilterStateObject>(
  arrayKeys: (keyof T)[],
  stringKeys: (keyof T)[] = ["searchQuery" as keyof T]
): T {
  const result = {} as T;

  for (const key of stringKeys) {
    (result as Record<keyof T, unknown>)[key] = "";
  }

  for (const key of arrayKeys) {
    (result as Record<keyof T, unknown>)[key] = [];
  }

  return result;
}
