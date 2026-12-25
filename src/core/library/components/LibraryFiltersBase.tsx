/**
 * Library Filters Base Component
 *
 * Shared base component for library filter controls across tools.
 * Provides:
 * - Search input with clear button
 * - Filter toggle button with active count badge
 * - Collapsible filter grid section (render slot for tool-specific filters)
 * - Results row with count, pagination, sort, view mode, and selection controls
 *
 * @module core/library/components/LibraryFiltersBase
 */
"use client";

import { type ReactNode, useCallback } from "react";
import { CloseIcon } from "@/core/components/icons/ActionIcons";
import { SearchIcon, FilterIcon } from "@/core/components/icons/ViewIcons";
import { PaginationControls } from "@/core/library/components/PaginationControls";
import { SortControls } from "@/core/library/components/SortControls";
import { SelectionModeControls } from "@/core/library/components/SelectionModeControls";
import { ViewModeToggle } from "@/core/library/components/ViewModeToggle";
import type { SortDirection, ViewMode } from "@/core/lib/filters/types";
import { formatCount } from "@/core/lib/utils/formatting";

/**
 * Generic pagination result interface
 * pageSize can be number or "all" for showing all items
 */
export interface PaginationInfo {
  currentPage: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  totalItems: number;
  pageSize: number | "all";
}

/**
 * Sort option definition
 */
export interface SortOption<T extends string = string> {
  value: T;
  label: string;
}

/**
 * Props for LibraryFiltersBase component
 */
export interface LibraryFiltersBaseProps<TSortField extends string = string> {
  // Search
  /** Current search query */
  searchQuery: string;
  /** Callback when search query changes */
  onSearchChange: (query: string) => void;
  /** Placeholder text for search input */
  searchPlaceholder?: string;

  // Filter toggle
  /** Whether the filter panel is expanded */
  filtersExpanded: boolean;
  /** Callback when filters expanded state changes */
  onFiltersExpandedChange: (expanded: boolean) => void;
  /** Number of active filters (shown as badge) */
  activeFilterCount: number;

  // Filter grid slot
  /** Render function for tool-specific filter dropdowns */
  renderFilters: () => ReactNode;
  /** Number of columns in filter grid (default: responsive) */
  filterGridClassName?: string;

  // Results info
  /** Total count of items in library */
  totalCount: number;
  /** Filtered count of items (optional - shows "Showing X of Y" when different from totalCount) */
  filteredCount?: number;
  /** Label for items (e.g., "character sets", "documents") */
  itemLabel?: string;
  /** Label for single item (e.g., "character set", "document") */
  itemLabelSingular?: string;
  /** Whether any filters (including search) are active */
  hasActiveFilters?: boolean;

  // Sort controls
  /** Current sort field */
  sortField?: TSortField;
  /** Current sort direction */
  sortDirection?: SortDirection;
  /** Available sort options */
  sortOptions?: SortOption<TSortField>[];
  /** Callback when sort field changes */
  onSortFieldChange?: (field: TSortField) => void;
  /** Callback when sort direction toggles */
  onSortDirectionToggle?: () => void;

  // Pagination controls
  /** Pagination state */
  pagination?: PaginationInfo;
  /** Available page size options (can include "all") */
  pageSizeOptions?: readonly (number | "all")[];
  /** Callback when page size changes */
  onPageSizeChange?: (size: number | "all") => void;
  /** Callback when page changes */
  onPageChange?: (page: number) => void;

  // Selection mode controls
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
  /** Callback to export selected items */
  onExportSelected?: () => void;

  // View mode controls
  /** Current view mode */
  viewMode?: ViewMode;
  /** Callback when view mode changes */
  onViewModeChange?: (mode: ViewMode) => void;

  // Clear filters
  /** Callback to clear all filters */
  onClearFilters?: () => void;
}

/**
 * Base component for library filter controls
 * Provides shared UI structure with a slot for tool-specific filters
 */
export function LibraryFiltersBase<TSortField extends string = string>({
  // Search
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search...",

  // Filter toggle
  filtersExpanded,
  onFiltersExpandedChange,
  activeFilterCount,

  // Filter grid
  renderFilters,
  // One column on a phone. Two columns of a 200px-minimum dropdown need 400px+
  // before padding, which is wider than the screen — the character library
  // scrolled 108px sideways on the expanded filters alone.
  filterGridClassName = "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 pt-1",

  // Results
  totalCount,
  filteredCount,
  itemLabel = "items",
  itemLabelSingular = "item",
  hasActiveFilters,

  // Sort
  sortField,
  sortDirection = "desc",
  sortOptions,
  onSortFieldChange,
  onSortDirectionToggle,

  // Pagination
  pagination,
  pageSizeOptions,
  onPageSizeChange,
  onPageChange,

  // Selection
  selectionMode = false,
  onEnterSelectionMode,
  selectedCount = 0,
  onSelectAll,
  onCancelSelection,
  onDeleteSelected,
  onExportSelected,

  // View mode
  viewMode = "grid",
  onViewModeChange,

  // Clear filters
  onClearFilters,
}: LibraryFiltersBaseProps<TSortField>) {
  // Determine if we have active filters (using prop or calculating from count + search)
  const showFilteredCount = hasActiveFilters ?? (activeFilterCount > 0 || searchQuery.length > 0);

  // Toggle filters expanded state
  const handleToggleFilters = useCallback(() => {
    onFiltersExpandedChange(!filtersExpanded);
  }, [filtersExpanded, onFiltersExpandedChange]);

  return (
    <div className="flex flex-col gap-3">
      {/*
        Wraps on a narrow screen.

        Without `flex-wrap` the search box and the sort row were pinned side by
        side at any width, and the sort row cannot shrink below its dropdown's
        minimum — so all three library pages scrolled sideways on a phone
        (character-rom-editor +108px, chiptune-studio +29, binary-rom-editor +29
        with a document). Every one of them measured 0 at 820px and above, so
        this is a phone-only defect and one fix covers all three.
      */}
      <div className="flex flex-wrap gap-2">
        {/* Search input */}
        <div className="relative flex-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full px-3 py-2 pl-10 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan transition-colors"
            aria-label={searchPlaceholder}
          />
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />

          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-300"
              aria-label="Clear search"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter toggle button */}
        <button
          type="button"
          onClick={handleToggleFilters}
          className={`flex items-center gap-1 px-3 py-2 border rounded-lg transition-colors ${
            filtersExpanded
              ? "bg-amber-500/20 border-amber-500/50 text-amber-400"
              : activeFilterCount > 0
                ? "bg-retro-cyan/20 border-retro-cyan text-retro-cyan"
                : "bg-retro-navy/50 border-retro-grid/50 text-gray-400 hover:text-gray-200 hover:border-retro-grid"
          }`}
          aria-expanded={filtersExpanded}
          aria-label={filtersExpanded ? "Hide filters" : "Show filters"}
          title={filtersExpanded ? "Hide filters" : "Show filters"}
        >
          <FilterIcon className="w-4 h-4" />
          {activeFilterCount > 0 && <span className="text-xs font-medium">{activeFilterCount}</span>}
        </button>

        {/* Vertical separator */}
        {onSortFieldChange && onSortDirectionToggle && <div className="w-px bg-retro-grid/50 mx-2 self-stretch" />}

        {/* Sort controls */}
        {onSortFieldChange && onSortDirectionToggle && sortOptions && sortField !== undefined && (
          <SortControls
            sortField={sortField}
            sortDirection={sortDirection}
            sortOptions={sortOptions}
            onSortFieldChange={onSortFieldChange}
            onSortDirectionToggle={onSortDirectionToggle}
          />
        )}
      </div>

      {/* Collapsible filter dropdowns */}
      <div
        className={`transition-all duration-300 ease-in-out ${
          filtersExpanded ? "opacity-100" : "max-h-0 opacity-0 overflow-hidden"
        }`}
      >
        <div className={filterGridClassName}>{renderFilters()}</div>
      </div>

      {/*
        Results and pagination row.

        Wraps and gaps for the same reason as the search row: count, pagination
        and the view-mode/Select cluster do not fit side by side on a phone, and
        without this the cluster ran 27px past the right edge and took the whole
        page with it.
      */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-xs text-gray-400">
        {/* Left: Item count */}
        <div className="flex items-center gap-3">
          <span>
            {showFilteredCount && filteredCount !== undefined
              ? `Showing ${filteredCount} of ${formatCount(totalCount, itemLabelSingular, itemLabel)}`
              : formatCount(totalCount, itemLabelSingular, itemLabel)}
          </span>
        </div>

        {/* Center: Page navigation */}
        {pagination && onPageSizeChange && onPageChange && pageSizeOptions && (
          <PaginationControls
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            hasPreviousPage={pagination.hasPreviousPage}
            hasNextPage={pagination.hasNextPage}
            totalItems={pagination.totalItems}
            pageSize={pagination.pageSize}
            pageSizeOptions={pageSizeOptions}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        )}

        {/* Right: Clear filters, view mode toggle, and Select button */}
        <div className="flex items-center gap-3">
          {/* Clear filters button */}
          {showFilteredCount && onClearFilters && !selectionMode && (
            <button
              onClick={onClearFilters}
              className="px-2 py-1 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded transition-colors"
            >
              Clear Filters
            </button>
          )}

          {/* View mode toggle */}
          {onViewModeChange && !selectionMode && (
            <ViewModeToggle viewMode={viewMode} onViewModeChange={onViewModeChange} />
          )}

          {/* Selection mode controls */}
          <SelectionModeControls
            selectionMode={selectionMode}
            selectedCount={selectedCount}
            onEnterSelectionMode={onEnterSelectionMode}
            onSelectAll={onSelectAll}
            onCancelSelection={onCancelSelection}
            onDeleteSelected={onDeleteSelected}
            onExportSelected={onExportSelected}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Compact filter bar for smaller spaces (search only)
 */
export function LibraryFiltersCompactBase({
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search...",
  totalCount,
  itemLabel = "items",
}: {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  searchPlaceholder?: string;
  totalCount: number;
  itemLabel?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex-1">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full px-3 py-1.5 pl-8 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
        />
        <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
      </div>

      <span className="text-xs text-gray-400 whitespace-nowrap">
        {totalCount} {itemLabel}
      </span>
    </div>
  );
}
