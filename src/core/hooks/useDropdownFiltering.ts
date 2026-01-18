/**
 * Shared Dropdown Filtering Hook
 *
 * Provides filtering and sorting logic for dropdown components.
 * Used by SingleSelectDropdown and MultiSelectDropdown to eliminate code duplication.
 *
 * @module hooks/useDropdownFiltering
 */
import { useMemo } from "react";

export interface DropdownOption<T extends string | number> {
  value: T;
  label: string;
}

export interface UseDropdownFilteringOptions<T extends string | number> {
  /** Available options to filter */
  options: DropdownOption<T>[];
  /** Current search query */
  searchQuery: string;
  /** Sort options numerically instead of alphabetically */
  numericSort?: boolean;
}

/**
 * Hook for filtering and sorting dropdown options
 *
 * @example
 * ```typescript
 * const filteredOptions = useDropdownFiltering({
 *   options,
 *   searchQuery,
 *   numericSort: false,
 * });
 * ```
 */
export function useDropdownFiltering<T extends string | number>({
  options,
  searchQuery,
  numericSort = false,
}: UseDropdownFilteringOptions<T>): DropdownOption<T>[] {
  return useMemo(() => {
    const sorted = [...options].sort((a, b) => {
      if (numericSort) {
        const numA = parseFloat(a.label);
        const numB = parseFloat(b.label);
        if (!isNaN(numA) && !isNaN(numB)) {
          return numA - numB;
        }
      }
      return a.label.localeCompare(b.label);
    });

    if (!searchQuery.trim()) {
      return sorted;
    }

    const query = searchQuery.toLowerCase().trim();
    return sorted.filter((option) => option.label.toLowerCase().includes(query));
  }, [options, searchQuery, numericSort]);
}
