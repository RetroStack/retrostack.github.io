"use client";

import { useCallback, useState } from "react";

import { MultiSelectDropdown } from "@/core/components/MultiSelectDropdown";
import { IS_PINNED_OPTIONS, type FilterOption } from "@/core/lib/filters/filterOptions";
import type { IsPinnedFilterValue, SortDirection, ViewMode } from "@/core/lib/filters/types";
import { PAGE_SIZE_OPTIONS, type PageSize, type PaginatedResult } from "@/core/lib/pagination/paginationUtils";
import { LibraryFiltersBase } from "@/core/library/components/LibraryFiltersBase";
import {
  countActiveSongFilters,
  hasActiveSongFilters,
  SONG_SORT_OPTIONS,
  type SongFilterState,
  type SongSortField,
} from "@/tools/chiptune/lib/library/filters";

export interface SongFiltersProps {
  filters: SongFilterState;
  onFiltersChange: (filters: SongFilterState) => void;
  onClearFilters: () => void;

  availableChips: FilterOption<string>[];
  availableTags: FilterOption<string>[];
  availableAuthors: FilterOption<string>[];

  sortField: SongSortField;
  sortDirection: SortDirection;
  onSortFieldChange: (field: SongSortField) => void;
  onSortDirectionToggle: () => void;

  totalCount: number;
  filteredCount: number;

  pagination?: PaginatedResult<unknown>;
  onPageSizeChange?: (size: PageSize) => void;
  onPageChange?: (page: number) => void;

  viewMode?: ViewMode;
  onViewModeChange?: (mode: ViewMode) => void;

  selectionMode?: boolean;
  onEnterSelectionMode?: () => void;
  selectedCount?: number;
  onSelectAll?: () => void;
  onCancelSelection?: () => void;
  onDeleteSelected?: () => void;
  onExportSelected?: () => void;
}

/**
 * Filter bar for the song library.
 *
 * Filter state arrives as one object rather than a dozen value/onChange pairs —
 * the library only ever changes one field at a time, and a single object keeps
 * the page's `useMemo` dependency honest.
 */
export function SongFilters({
  filters,
  onFiltersChange,
  onClearFilters,
  availableChips,
  availableTags,
  availableAuthors,
  sortField,
  sortDirection,
  onSortFieldChange,
  onSortDirectionToggle,
  totalCount,
  filteredCount,
  pagination,
  onPageSizeChange,
  onPageChange,
  viewMode = "grid",
  onViewModeChange,
  selectionMode = false,
  onEnterSelectionMode,
  selectedCount = 0,
  onSelectAll,
  onCancelSelection,
  onDeleteSelected,
  onExportSelected,
}: SongFiltersProps) {
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  const update = useCallback(
    <K extends keyof SongFilterState>(key: K, value: SongFilterState[K]) => {
      onFiltersChange({ ...filters, [key]: value });
    },
    [filters, onFiltersChange],
  );

  const renderFilters = useCallback(
    () => (
      <>
        <MultiSelectDropdown
          label="Chips"
          options={availableChips}
          selected={filters.chipFilters}
          onChange={(values) => update("chipFilters", values)}
          placeholder="Chips"
          allOptionLabel="Any chip"
          className="min-w-[200px]"
        />

        {availableAuthors.length > 0 && (
          <MultiSelectDropdown
            label="Author"
            options={availableAuthors}
            selected={filters.authorFilters}
            onChange={(values) => update("authorFilters", values)}
            placeholder="Author"
            allOptionLabel="Any author"
            className="min-w-[200px]"
          />
        )}

        {availableTags.length > 0 && (
          <MultiSelectDropdown
            label="Tags"
            options={availableTags}
            selected={filters.tagFilters}
            onChange={(values) => update("tagFilters", values)}
            placeholder="Tags"
            allOptionLabel="Any tag"
            className="min-w-[200px]"
          />
        )}

        <MultiSelectDropdown
          label="Pinned"
          options={IS_PINNED_OPTIONS}
          selected={filters.isPinnedFilters}
          onChange={(values) => update("isPinnedFilters", values as IsPinnedFilterValue[])}
          placeholder="Pinned"
          allOptionLabel="Any"
          className="min-w-[200px]"
        />
      </>
    ),
    [availableChips, availableAuthors, availableTags, filters, update],
  );

  return (
    <LibraryFiltersBase<SongSortField>
      searchQuery={filters.searchQuery}
      onSearchChange={(query) => update("searchQuery", query)}
      searchPlaceholder="Search songs..."
      filtersExpanded={filtersExpanded}
      onFiltersExpandedChange={setFiltersExpanded}
      activeFilterCount={countActiveSongFilters(filters)}
      renderFilters={renderFilters}
      totalCount={totalCount}
      filteredCount={filteredCount}
      itemLabel="songs"
      itemLabelSingular="song"
      hasActiveFilters={hasActiveSongFilters(filters)}
      sortField={sortField}
      sortDirection={sortDirection}
      sortOptions={SONG_SORT_OPTIONS}
      onSortFieldChange={onSortFieldChange}
      onSortDirectionToggle={onSortDirectionToggle}
      pagination={pagination}
      pageSizeOptions={PAGE_SIZE_OPTIONS}
      onPageSizeChange={onPageSizeChange ? (size) => onPageSizeChange(size as PageSize) : undefined}
      onPageChange={onPageChange}
      viewMode={viewMode}
      onViewModeChange={onViewModeChange}
      selectionMode={selectionMode}
      onEnterSelectionMode={onEnterSelectionMode}
      selectedCount={selectedCount}
      onSelectAll={onSelectAll}
      onCancelSelection={onCancelSelection}
      onDeleteSelected={onDeleteSelected}
      onExportSelected={onExportSelected}
      onClearFilters={onClearFilters}
    />
  );
}
