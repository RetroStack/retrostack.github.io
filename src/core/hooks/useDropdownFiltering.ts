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
  /**
   * Render the option but refuse selection.
   *
   * A native `<option disabled>` does this, so anything migrating off a native
   * `<select>` needs it - the assembly converter, for one, lists every target
   * CPU and disables the ones that cannot be converted to, which is more useful
   * than hiding them because it tells the user the CPU exists.
   */
  disabled?: boolean;
  /** What choosing it means, shown as the option's tooltip: for a list whose labels are a word each. */
  hint?: string;
}

export interface UseDropdownFilteringOptions<T extends string | number> {
  /** Available options to filter */
  options: DropdownOption<T>[];
  /** Current search query */
  searchQuery: string;
  /** Sort options numerically instead of alphabetically */
  numericSort?: boolean;
  /**
   * Keep the options in the order they were given.
   *
   * Filter dropdowns want an alphabetical list because the reader is looking a
   * value up. A control replacing a native `<select>` often does not: CPU
   * variants, memory view sizes and encoding lists are all written in an order
   * that means something, and sorting them alphabetically is a regression the
   * migration would otherwise introduce silently.
   */
  preserveOrder?: boolean;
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
  preserveOrder = false,
}: UseDropdownFilteringOptions<T>): DropdownOption<T>[] {
  return useMemo(() => {
    const sorted = preserveOrder ? [...options] : [...options].sort((a, b) => {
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
  }, [options, searchQuery, numericSort, preserveOrder]);
}
