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
  /** Total number of documents (before filtering) */
  totalCount?: number;
  /** Number of active filters */
  activeFilterCount?: number;
  /** Callback when filters are cleared */
  onClearFilters?: () => void;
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
}: LibraryFiltersProps) {
  // Toggle collapsed state
  const toggleCollapsed = useCallback(() => {
    onCollapsedChange?.(!collapsed);
  }, [collapsed, onCollapsedChange]);

  // Convert available values to dropdown options
  const fileSizeRangeOptions = useMemo(
    () =>
      FILE_SIZE_RANGE_OPTIONS.filter((opt) =>
        availableFileSizeRanges.length === 0 || availableFileSizeRanges.includes(opt.value)
      ),
    [availableFileSizeRanges]
  );

  const originOptions = useMemo(
    () =>
      ORIGIN_OPTIONS.filter((opt) =>
        availableOrigins.length === 0 || availableOrigins.includes(opt.value)
      ),
    [availableOrigins]
  );

  const tagOptions = useMemo(
    () => availableTags.map((tag) => ({ value: tag, label: tag })),
    [availableTags]
  );

  const sourceOptions = useMemo(
    () => availableSources.map((source) => ({ value: source, label: source })),
    [availableSources]
  );

  const pageSizeOptions = useMemo(
    () =>
      PAGE_SIZE_OPTIONS.map((size) => ({
        value: size,
        label: size === "all" ? "All" : String(size),
      })),
    []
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
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}
        </div>

        {/* Filter toggle button */}
        <button
          onClick={toggleCollapsed}
          className={`px-3 py-2 rounded border text-sm flex items-center gap-2 transition-colors ${
            activeFilterCount > 0
              ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
              : "border-retro-grid/50 text-gray-400 hover:text-white hover:border-retro-grid"
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
            />
          </svg>
          Filters
          {activeFilterCount > 0 && (
            <span className="px-1.5 py-0.5 bg-retro-cyan text-retro-dark text-xs rounded-full">
              {activeFilterCount}
            </span>
          )}
          <svg
            className={`w-3 h-3 transition-transform ${collapsed ? "" : "rotate-180"}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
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
            className="min-w-[140px]"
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
      {pagination && (
        <div className="flex items-center justify-between text-xs text-gray-400">
          <div className="flex items-center gap-3">
            <span>
              Showing {pagination.items.length} of {pagination.totalItems} document
              {pagination.totalItems !== 1 ? "s" : ""}
              {totalCount !== pagination.totalItems && ` (${totalCount} total)`}
            </span>

            {/* Clear filters button - moved here to match character editor */}
            {activeFilterCount > 0 && onClearFilters && (
              <button
                onClick={onClearFilters}
                className="px-2 py-1 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded transition-colors"
              >
                Clear filters
              </button>
            )}
          </div>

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
                />
              </div>
            )}

            {/* Page navigation */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onPageChange?.(pagination.currentPage - 1)}
                  disabled={!pagination.hasPreviousPage}
                  className="p-1 rounded hover:bg-retro-grid/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>

                <span>
                  Page {pagination.currentPage} of {pagination.totalPages}
                </span>

                <button
                  onClick={() => onPageChange?.(pagination.currentPage + 1)}
                  disabled={!pagination.hasNextPage}
                  className="p-1 rounded hover:bg-retro-grid/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
