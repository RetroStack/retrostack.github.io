/**
 * Binary Editor Library Filters Components
 *
 * Filter and sort controls for the binary document library.
 * Components:
 * - LibraryFilters: Full filter bar with search, sort, and multi-select filters
 *
 * Filter options:
 * - Search by name/description
 * - File size range filters
 * - Origin filter (uploaded, created, character-editor)
 * - Tag filters
 * - Pinned status filter
 * - Sort by various fields
 *
 * @module components/binary-editor/library/LibraryFilters
 */
"use client";

import { useCallback, useMemo } from "react";
import { MultiSelectDropdown } from "@/core/components/MultiSelectDropdown";
import { LibraryFiltersBase } from "@/core/library/components/LibraryFiltersBase";
import type { DocumentOrigin } from "@/tools/binary-editor/lib/types";
import {
  type FileSizeRange,
  type IsPinnedFilterValue,
  type DateRangeFilter,
  type SortField,
  type SortDirection,
  type PageSize,
  type PaginatedResult,
  PAGE_SIZE_OPTIONS,
} from "@/tools/binary-editor/lib/library/filters";
import type { ViewMode } from "@/core/lib/filters/types";
import { BaseMetadataFilterDropdowns } from "@/core/library/components/BaseMetadataFilterDropdowns";

/** The filters this library leaves out while there is nothing to choose from: all that can be empty. */
const HIDDEN_WHILE_EMPTY = ["manufacturer", "system", "chip", "locale", "tags", "source"] as const;

// Re-export shared types for convenience
export type { ViewMode };

export const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: "updatedAt", label: "Date Modified" },
  { value: "createdAt", label: "Date Created" },
  { value: "name", label: "Name" },
  { value: "fileName", label: "File Name" },
  { value: "fileSize", label: "File Size" },
];

export const FILE_SIZE_RANGE_OPTIONS: { value: FileSizeRange; label: string }[] = [
  { value: "0-1kb", label: "0 - 1 KB" },
  { value: "1-4kb", label: "1 - 4 KB" },
  { value: "4-8kb", label: "4 - 8 KB" },
  { value: "8-16kb", label: "8 - 16 KB" },
  { value: "16kb-1mb", label: "16 KB - 1 MB" },
  { value: "1mb+", label: "1 MB+" },
];

export const ORIGIN_OPTIONS: { value: DocumentOrigin; label: string }[] = [
  { value: "uploaded", label: "Uploaded" },
  { value: "created", label: "Created" },
  { value: "character-editor", label: "Character ROM" },
  { value: "shared", label: "Shared Link" },
];

export const DATE_RANGE_OPTIONS: { value: DateRangeFilter; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "this-week", label: "This Week" },
  { value: "this-month", label: "This Month" },
  { value: "older", label: "Older" },
];

export interface LibraryFiltersProps {
  /** Current search query */
  searchQuery: string;
  /** Callback when search query changes */
  onSearchChange: (query: string) => void;
  /** Available file size ranges in library */
  availableFileSizeRanges?: FileSizeRange[];
  /** Current file size filters */
  fileSizeFilters?: FileSizeRange[];
  /** Callback when file size filters change */
  onFileSizeFilterChange?: (ranges: FileSizeRange[]) => void;
  /** Available origins in library */
  availableOrigins?: DocumentOrigin[];
  /** Current origin filters */
  originFilters?: DocumentOrigin[];
  /** Callback when origin filters change */
  onOriginFilterChange?: (origins: DocumentOrigin[]) => void;
  /** Available tags in library */
  availableTags?: string[];
  /** Current tag filters */
  tagFilters?: string[];
  /** Callback when tag filters change */
  onTagFilterChange?: (tags: string[]) => void;
  /** Current isPinned filters */
  isPinnedFilters?: IsPinnedFilterValue[];
  /** Callback when isPinned filters change */
  onIsPinnedFilterChange?: (values: IsPinnedFilterValue[]) => void;
  /** Available sources in library */
  availableSources?: string[];
  /** Current source filters */
  sourceFilters?: string[];
  /** Callback when source filters change */
  onSourceFilterChange?: (sources: string[]) => void;
  /** Current date range filters */
  dateRangeFilters?: DateRangeFilter[];
  /** Callback when date range filters change */
  onDateRangeFilterChange?: (ranges: DateRangeFilter[]) => void;
  /** Available manufacturers in library */
  availableManufacturers?: string[];
  /** Current manufacturer filters */
  manufacturerFilters?: string[];
  /** Callback when manufacturer filters change */
  onManufacturerFilterChange?: (manufacturers: string[]) => void;
  /** Available systems in library */
  availableSystems?: string[];
  /** Current system filters */
  systemFilters?: string[];
  /** Callback when system filters change */
  onSystemFilterChange?: (systems: string[]) => void;
  /** Available chips in library */
  availableChips?: string[];
  /** Current chip filters */
  chipFilters?: string[];
  /** Callback when chip filters change */
  onChipFilterChange?: (chips: string[]) => void;
  /** Available locales in library */
  availableLocales?: string[];
  /** Current locale filters */
  localeFilters?: string[];
  /** Callback when locale filters change */
  onLocaleFilterChange?: (locales: string[]) => void;
  /** Current sort field */
  sortField?: SortField;
  /** Current sort direction */
  sortDirection?: SortDirection;
  /** Callback when sort field changes */
  onSortFieldChange?: (field: SortField) => void;
  /** Callback when sort direction changes */
  onSortDirectionChange?: (direction: SortDirection) => void;
  /** Pagination info for display */
  pagination?: PaginatedResult<unknown>;
  /** Current page size */
  pageSize?: PageSize;
  /** Callback when page size changes */
  onPageSizeChange?: (size: PageSize) => void;
  /** Callback when page changes */
  onPageChange?: (page: number) => void;
  /** Whether filters are collapsed */
  collapsed?: boolean;
  /** Callback when collapsed state changes */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Total number of documents */
  totalCount?: number;
  /** Number of active filters */
  activeFilterCount?: number;
  /** Callback when filters are cleared */
  onClearFilters?: () => void;
  /** Current view mode */
  viewMode?: ViewMode;
  /** Callback when view mode changes */
  onViewModeChange?: (mode: ViewMode) => void;
  /** Whether selection mode is active */
  selectionMode?: boolean;
  /** Callback to enter selection mode */
  onEnterSelectionMode?: () => void;
  /** Number of selected items */
  selectedCount?: number;
  /** Callback to select all */
  onSelectAll?: () => void;
  /** Callback to cancel selection mode */
  onCancelSelection?: () => void;
  /** Callback to delete selected items */
  onDeleteSelected?: () => void;
}

/**
 * Filter bar for the binary document library
 */
export function LibraryFilters({
  searchQuery,
  onSearchChange,
  availableFileSizeRanges = [],
  fileSizeFilters = [],
  onFileSizeFilterChange,
  availableOrigins = [],
  originFilters = [],
  onOriginFilterChange,
  availableTags = [],
  tagFilters = [],
  onTagFilterChange,
  isPinnedFilters = [],
  onIsPinnedFilterChange,
  availableSources = [],
  sourceFilters = [],
  onSourceFilterChange,
  dateRangeFilters = [],
  onDateRangeFilterChange,
  availableManufacturers = [],
  manufacturerFilters = [],
  onManufacturerFilterChange,
  availableSystems = [],
  systemFilters = [],
  onSystemFilterChange,
  availableChips = [],
  chipFilters = [],
  onChipFilterChange,
  availableLocales = [],
  localeFilters = [],
  onLocaleFilterChange,
  sortField = "updatedAt",
  sortDirection = "desc",
  onSortFieldChange,
  onSortDirectionChange,
  pagination,
  onPageSizeChange,
  onPageChange,
  collapsed = false,
  onCollapsedChange,
  totalCount = 0,
  activeFilterCount = 0,
  onClearFilters,
  viewMode = "grid",
  onViewModeChange,
  selectionMode = false,
  onEnterSelectionMode,
  selectedCount = 0,
  onSelectAll,
  onCancelSelection,
  onDeleteSelected,
}: LibraryFiltersProps) {
  // Convert available values to dropdown options
  const fileSizeRangeOptions = useMemo(
    () =>
      FILE_SIZE_RANGE_OPTIONS.filter(
        (opt) => availableFileSizeRanges.length === 0 || availableFileSizeRanges.includes(opt.value),
      ),
    [availableFileSizeRanges],
  );

  const originOptions = useMemo(
    () => ORIGIN_OPTIONS.filter((opt) => availableOrigins.length === 0 || availableOrigins.includes(opt.value)),
    [availableOrigins],
  );

  // Render tool-specific filter dropdowns
  const renderFilters = useCallback(
    () => (
      <>
        {/* Origin filter */}
        {onOriginFilterChange && originOptions.length > 0 && (
          <MultiSelectDropdown
            label="Origin"
            options={originOptions}
            selected={originFilters}
            onChange={(values) => onOriginFilterChange(values as DocumentOrigin[])}
            placeholder="Origin"
            allOptionLabel="Any origin"
            className="min-w-[200px]"
          />
        )}

        {/* Manufacturer to Pinned: every library's, each left out while there is nothing to choose from. File Size is this library's own. */}
        <BaseMetadataFilterDropdowns
          manufacturer={{ available: availableManufacturers, selected: manufacturerFilters, onChange: onManufacturerFilterChange }}
          system={{ available: availableSystems, selected: systemFilters, onChange: onSystemFilterChange }}
          chip={{ available: availableChips, selected: chipFilters, onChange: onChipFilterChange }}
          locale={{ available: availableLocales, selected: localeFilters, onChange: onLocaleFilterChange }}
          tags={{ available: availableTags, selected: tagFilters, onChange: onTagFilterChange }}
          source={{ available: availableSources, selected: sourceFilters, onChange: onSourceFilterChange }}
          pinned={{ selected: isPinnedFilters, onChange: onIsPinnedFilterChange }}
          hideEmpty={HIDDEN_WHILE_EMPTY}
          betweenLocaleAndTags={
            onFileSizeFilterChange && fileSizeRangeOptions.length > 0 && (
            <MultiSelectDropdown
              label="File Size"
              options={fileSizeRangeOptions}
              selected={fileSizeFilters}
              onChange={(values) => onFileSizeFilterChange(values as FileSizeRange[])}
              placeholder="File Size"
              allOptionLabel="Any size"
              className="min-w-[200px]"
            />
          )
          }
        />

        {/* Date range filter */}
        {onDateRangeFilterChange && (
          <MultiSelectDropdown
            label="Modified"
            options={DATE_RANGE_OPTIONS}
            selected={dateRangeFilters}
            onChange={(values) => onDateRangeFilterChange(values as DateRangeFilter[])}
            placeholder="Modified"
            allOptionLabel="Any time"
            className="min-w-[200px]"
          />
        )}
      </>
    ),
    [
      originOptions,
      originFilters,
      onOriginFilterChange,
      availableManufacturers,
      manufacturerFilters,
      onManufacturerFilterChange,
      availableSystems,
      systemFilters,
      onSystemFilterChange,
      availableChips,
      chipFilters,
      onChipFilterChange,
      availableLocales,
      localeFilters,
      onLocaleFilterChange,
      fileSizeRangeOptions,
      fileSizeFilters,
      onFileSizeFilterChange,
      availableTags,
      tagFilters,
      onTagFilterChange,
      availableSources,
      sourceFilters,
      onSourceFilterChange,
      isPinnedFilters,
      onIsPinnedFilterChange,
      dateRangeFilters,
      onDateRangeFilterChange,
    ],
  );

  // Handle sort direction toggle
  const handleSortDirectionToggle = useCallback(() => {
    onSortDirectionChange?.(sortDirection === "asc" ? "desc" : "asc");
  }, [sortDirection, onSortDirectionChange]);

  return (
    <LibraryFiltersBase<SortField>
      // Search
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
      searchPlaceholder="Search documents..."
      // Filter toggle
      filtersExpanded={!collapsed}
      onFiltersExpandedChange={(expanded) => onCollapsedChange?.(!expanded)}
      activeFilterCount={activeFilterCount}
      // Filter grid
      renderFilters={renderFilters}
      // Results
      totalCount={totalCount}
      itemLabel="documents"
      itemLabelSingular="document"
      // Sort
      sortField={sortField}
      sortDirection={sortDirection}
      sortOptions={SORT_OPTIONS}
      onSortFieldChange={(field) => onSortFieldChange?.(field as SortField)}
      onSortDirectionToggle={handleSortDirectionToggle}
      // Pagination
      pagination={pagination}
      pageSizeOptions={PAGE_SIZE_OPTIONS}
      onPageSizeChange={onPageSizeChange ? (size) => onPageSizeChange(size as PageSize) : undefined}
      onPageChange={onPageChange}
      // Selection
      selectionMode={selectionMode}
      onEnterSelectionMode={onEnterSelectionMode}
      selectedCount={selectedCount}
      onSelectAll={onSelectAll}
      onCancelSelection={onCancelSelection}
      onDeleteSelected={onDeleteSelected}
      // View mode
      viewMode={viewMode}
      onViewModeChange={onViewModeChange}
      // Clear filters
      onClearFilters={onClearFilters}
      hasActiveFilters={activeFilterCount > 0 || searchQuery.length > 0}
    />
  );
}
