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
import { MultiSelectDropdown } from "@/components/ui/MultiSelectDropdown";
import { SingleSelectDropdown } from "@/components/ui/SingleSelectDropdown";
import type { DocumentOrigin } from "@/lib/binary-editor/types";
import {
  type FileSizeRange,
  type IsPinnedFilterValue,
  type DateRangeFilter,
  type SortField,
  type SortDirection,
  type PageSize,
  type PaginatedResult,
  PAGE_SIZE_OPTIONS,
} from "@/lib/binary-editor/library/filters";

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

export const IS_PINNED_OPTIONS: { value: IsPinnedFilterValue; label: string }[] = [
  { value: "pinned", label: "Pinned" },
  { value: "not-pinned", label: "Not Pinned" },
];

export const DATE_RANGE_OPTIONS: { value: DateRangeFilter; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "this-week", label: "This Week" },
  { value: "this-month", label: "This Month" },
  { value: "older", label: "Older" },
];

export type ViewMode = "grid" | "list";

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
  pageSize,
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
  // Toggle collapsed state
  const toggleCollapsed = useCallback(() => {
    onCollapsedChange?.(!collapsed);
  }, [collapsed, onCollapsedChange]);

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

  const tagOptions = useMemo(() => availableTags.map((tag) => ({ value: tag, label: tag })), [availableTags]);

  const sourceOptions = useMemo(
    () => availableSources.map((source) => ({ value: source, label: source })),
    [availableSources],
  );

  const manufacturerOptions = useMemo(
    () => availableManufacturers.map((m) => ({ value: m, label: m })),
    [availableManufacturers],
  );

  const systemOptions = useMemo(
    () => availableSystems.map((s) => ({ value: s, label: s })),
    [availableSystems],
  );

  const chipOptions = useMemo(
    () => availableChips.map((c) => ({ value: c, label: c })),
    [availableChips],
  );

  const localeOptions = useMemo(
    () => availableLocales.map((l) => ({ value: l, label: l })),
    [availableLocales],
  );

  const pageSizeOptions = useMemo(
    () =>
      PAGE_SIZE_OPTIONS.map((size) => ({
        value: size,
        label: size === "all" ? "All" : String(size),
      })),
    [],
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Search and toggle row */}
      <div className="flex items-center gap-3">
        {/* Search input */}
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Search documents..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 pl-9 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
          />
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Filter toggle button */}
        <button
          onClick={toggleCollapsed}
          className={`flex items-center gap-1 px-3 py-2 border rounded-lg transition-colors ${
            !collapsed
              ? "bg-amber-500/20 border-amber-500/50 text-amber-400"
              : activeFilterCount > 0
                ? "bg-retro-cyan/20 border-retro-cyan text-retro-cyan"
                : "bg-retro-navy/50 border-retro-grid/50 text-gray-400 hover:text-gray-200 hover:border-retro-grid"
          }`}
          aria-expanded={!collapsed}
          aria-label={!collapsed ? "Hide filters" : "Show filters"}
          title={!collapsed ? "Hide filters" : "Show filters"}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
            />
          </svg>
          {activeFilterCount > 0 && (
            <span className="text-xs font-medium">{activeFilterCount}</span>
          )}
        </button>

        {/* Vertical separator */}
        <div className="w-px bg-retro-grid/50 h-6 self-center" />

        {/* Sort controls */}
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-400 mr-1">Sort:</span>
          <SingleSelectDropdown
            options={SORT_OPTIONS}
            value={sortField}
            onChange={(value) => onSortFieldChange?.(value as SortField)}
            placeholder="Sort by"
            ariaLabel="Sort by"
            className="min-w-[180px]"
          />

          {/* Sort direction toggle - matches character editor style */}
          <button
            onClick={() => onSortDirectionChange?.(sortDirection === "asc" ? "desc" : "asc")}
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
      </div>

      {/* Expanded filters - matches character editor grid layout */}
      <div
        className={`transition-all duration-300 ease-in-out ${
          !collapsed ? "opacity-100" : "max-h-0 opacity-0 overflow-hidden"
        }`}
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 pt-1">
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

          {/* Manufacturer filter */}
          {onManufacturerFilterChange && manufacturerOptions.length > 0 && (
            <MultiSelectDropdown
              label="Manufacturer"
              options={manufacturerOptions}
              selected={manufacturerFilters}
              onChange={(values) => onManufacturerFilterChange(values as string[])}
              placeholder="Manufacturer"
              allOptionLabel="Any manufacturer"
              className="min-w-[200px]"
            />
          )}

          {/* System filter */}
          {onSystemFilterChange && systemOptions.length > 0 && (
            <MultiSelectDropdown
              label="System"
              options={systemOptions}
              selected={systemFilters}
              onChange={(values) => onSystemFilterChange(values as string[])}
              placeholder="System"
              allOptionLabel="Any system"
              className="min-w-[200px]"
            />
          )}

          {/* Chip filter */}
          {onChipFilterChange && chipOptions.length > 0 && (
            <MultiSelectDropdown
              label="Chip"
              options={chipOptions}
              selected={chipFilters}
              onChange={(values) => onChipFilterChange(values as string[])}
              placeholder="Chip"
              allOptionLabel="Any chip"
              className="min-w-[200px]"
            />
          )}

          {/* Locale filter */}
          {onLocaleFilterChange && localeOptions.length > 0 && (
            <MultiSelectDropdown
              label="Locale"
              options={localeOptions}
              selected={localeFilters}
              onChange={(values) => onLocaleFilterChange(values as string[])}
              placeholder="Locale"
              allOptionLabel="Any locale"
              className="min-w-[200px]"
            />
          )}

          {/* File size filter */}
          {onFileSizeFilterChange && fileSizeRangeOptions.length > 0 && (
            <MultiSelectDropdown
              label="File Size"
              options={fileSizeRangeOptions}
              selected={fileSizeFilters}
              onChange={(values) => onFileSizeFilterChange(values as FileSizeRange[])}
              placeholder="File Size"
              allOptionLabel="Any size"
              className="min-w-[200px]"
            />
          )}

          {/* Tag filter */}
          {onTagFilterChange && tagOptions.length > 0 && (
            <MultiSelectDropdown
              label="Tags"
              options={tagOptions}
              selected={tagFilters}
              onChange={(values) => onTagFilterChange(values as string[])}
              placeholder="Tags"
              allOptionLabel="Any tag"
              className="min-w-[200px]"
            />
          )}

          {/* Source filter */}
          {onSourceFilterChange && sourceOptions.length > 0 && (
            <MultiSelectDropdown
              label="Source"
              options={sourceOptions}
              selected={sourceFilters}
              onChange={(values) => onSourceFilterChange(values as string[])}
              placeholder="Source"
              allOptionLabel="Any source"
              className="min-w-[200px]"
            />
          )}

          {/* Pinned filter */}
          {onIsPinnedFilterChange && (
            <MultiSelectDropdown
              label="Pinned"
              options={IS_PINNED_OPTIONS}
              selected={isPinnedFilters}
              onChange={(values) => onIsPinnedFilterChange(values as IsPinnedFilterValue[])}
              placeholder="Pinned"
              allOptionLabel="Any"
              className="min-w-[200px]"
            />
          )}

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
        </div>
      </div>

      {/* Results and pagination row */}
      <div className="flex items-center justify-between text-xs text-gray-400">
        {/* Left: Document count */}
        <div className="flex items-center gap-3">
          <span>
            {totalCount} document{totalCount !== 1 ? "s" : ""}
          </span>
        </div>

          {/* Center: Page navigation */}
          <div className="flex items-center gap-3">
            {/* Page size */}
            {onPageSizeChange && pageSize && (
              <div className="flex items-center gap-2">
                <span>Show:</span>
                <SingleSelectDropdown
                  options={pageSizeOptions}
                  value={pageSize}
                  onChange={(value) => onPageSizeChange(value as PageSize)}
                  className="w-20"
                  numericSort
                />
              </div>
            )}

            {/* Page navigation */}
            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onPageChange?.(1)}
                  disabled={!pagination.hasPreviousPage}
                  className="p-1 text-gray-400 hover:text-retro-cyan disabled:text-gray-600 disabled:cursor-not-allowed transition-colors"
                  aria-label="First page"
                  title="First page"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  onClick={() => onPageChange?.(pagination.currentPage - 1)}
                  disabled={!pagination.hasPreviousPage}
                  className="p-1 text-gray-400 hover:text-retro-cyan disabled:text-gray-600 disabled:cursor-not-allowed transition-colors"
                  aria-label="Previous page"
                  title="Previous page"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                <span className="px-2 text-gray-300">
                  {pagination.currentPage} / {pagination.totalPages}
                </span>

                <button
                  onClick={() => onPageChange?.(pagination.currentPage + 1)}
                  disabled={!pagination.hasNextPage}
                  className="p-1 text-gray-400 hover:text-retro-cyan disabled:text-gray-600 disabled:cursor-not-allowed transition-colors"
                  aria-label="Next page"
                  title="Next page"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
                <button
                  onClick={() => onPageChange?.(pagination.totalPages)}
                  disabled={!pagination.hasNextPage}
                  className="p-1 text-gray-400 hover:text-retro-cyan disabled:text-gray-600 disabled:cursor-not-allowed transition-colors"
                  aria-label="Last page"
                  title="Last page"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          {/* Right: Clear filters, view mode toggle, and Select button */}
          <div className="flex items-center gap-3">
            {/* Clear filters button */}
            {activeFilterCount > 0 && onClearFilters && !selectionMode && (
              <button
                onClick={onClearFilters}
                className="px-2 py-1 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded transition-colors"
              >
                Clear filters
              </button>
            )}

            {/* View mode toggle */}
            {onViewModeChange && !selectionMode && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onViewModeChange("grid")}
                  className={`p-2 rounded transition-colors ${
                    viewMode === "grid"
                      ? "bg-retro-cyan/20 text-retro-cyan"
                      : "text-gray-400 hover:text-white hover:bg-retro-grid/20"
                  }`}
                  title="Grid view"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                </button>
                <button
                  onClick={() => onViewModeChange("list")}
                  className={`p-2 rounded transition-colors ${
                    viewMode === "list"
                      ? "bg-retro-cyan/20 text-retro-cyan"
                      : "text-gray-400 hover:text-white hover:bg-retro-grid/20"
                  }`}
                  title="List view"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
              </div>
            )}

            {/* Select button - normal mode */}
            {onEnterSelectionMode && !selectionMode && (
              <button
                onClick={onEnterSelectionMode}
                className="px-3 py-1.5 text-xs border border-retro-grid/50 text-gray-400 hover:text-white hover:border-retro-grid rounded transition-colors"
              >
                Select
              </button>
            )}

            {/* Selection mode controls */}
            {selectionMode && (
              <>
                {onSelectAll && (
                  <button
                    onClick={onSelectAll}
                    className="px-3 py-1.5 text-xs border border-retro-grid/50 text-gray-400 hover:text-white hover:border-retro-grid rounded transition-colors"
                  >
                    Select All
                  </button>
                )}
                {onCancelSelection && (
                  <button
                    onClick={onCancelSelection}
                    className="px-3 py-1.5 text-xs border border-retro-grid/50 text-gray-400 hover:text-white hover:border-retro-grid rounded transition-colors"
                  >
                    Cancel
                  </button>
                )}
                {onDeleteSelected && selectedCount > 0 && (
                  <button
                    onClick={onDeleteSelected}
                    className="px-3 py-1.5 text-xs bg-red-500/20 text-red-400 rounded hover:bg-red-500/30 transition-colors"
                  >
                    Delete ({selectedCount})
                  </button>
                )}
              </>
            )}
          </div>
        </div>
    </div>
  );
}
