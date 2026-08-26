/**
 * Sort Controls Component
 *
 * Shared sort controls for library views.
 * Includes sort field dropdown and direction toggle.
 *
 * @module core/library/components/SortControls
 */
"use client";

import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import type { SortDirection } from "@/core/lib/filters/types";

export interface SortOption<T extends string> {
  value: T;
  label: string;
}

export interface SortControlsProps<T extends string> {
  /** Current sort field */
  sortField: T;
  /** Current sort direction */
  sortDirection: SortDirection;
  /** Available sort options */
  sortOptions: SortOption<T>[];
  /** Callback when sort field changes */
  onSortFieldChange: (field: T) => void;
  /** Callback when sort direction is toggled */
  onSortDirectionToggle: () => void;
  /** Additional class name for the dropdown */
  dropdownClassName?: string;
}

/**
 * Sort controls with field dropdown and direction toggle
 *
 * @example
 * ```tsx
 * <SortControls
 *   sortField="name"
 *   sortDirection="asc"
 *   sortOptions={[
 *     { value: "name", label: "Name" },
 *     { value: "updatedAt", label: "Date Modified" },
 *   ]}
 *   onSortFieldChange={handleSortFieldChange}
 *   onSortDirectionToggle={handleSortDirectionToggle}
 * />
 * ```
 */
export function SortControls<T extends string>({
  sortField,
  sortDirection,
  sortOptions,
  onSortFieldChange,
  onSortDirectionToggle,
  // `min-w` rather than a hard width, and the row below may shrink: on a phone
  // the dropdown gets whatever is left after the label and the direction
  // button rather than forcing the bar wider than the screen.
  dropdownClassName = "min-w-0 sm:min-w-[180px] flex-1",
}: SortControlsProps<T>) {
  return (
    <div className="flex gap-1 items-center min-w-0 flex-1 sm:flex-none">
      <span className="text-xs text-gray-400 mr-1">Sort:</span>
      {/* Sort field dropdown */}
      <SingleSelectDropdown
        options={sortOptions}
        value={sortField}
        onChange={onSortFieldChange}
        ariaLabel="Sort by"
        className={dropdownClassName}
      />

      {/* Sort direction toggle button */}
      <button
        type="button"
        onClick={onSortDirectionToggle}
        className={`px-3 py-2 border rounded-lg text-xs font-mono transition-colors ${
          sortDirection === "desc"
            ? "bg-amber-500/20 border-amber-500/50 text-amber-400"
            : "bg-retro-navy/50 border-retro-grid/50 text-gray-400 hover:text-gray-200 hover:border-retro-cyan/50"
        }`}
        aria-label={sortDirection === "asc" ? "Sort ascending (A to Z)" : "Sort descending (Z to A)"}
        title={sortDirection === "asc" ? "Ascending (A→Z)" : "Descending (Z→A)"}
      >
        {sortDirection === "asc" ? "abc" : "cba"}
      </button>
    </div>
  );
}
