/**
 * Library Filters Components
 *
 * Filter and sort controls for the character set library.
 * Components:
 * - LibraryFilters: Full filter bar with search, sort, and multi-select filters
 * - LibraryFiltersCompact: Minimal search-only version for small spaces
 *
 * Filter options:
 * - Search by name/description
 * - Width and height dimension filters
 * - Character count filter
 * - Manufacturer, system, chip, locale metadata filters
 * - Sort by various fields (date, name, size, etc.)
 * - Sort direction toggle (ascending/descending)
 *
 * @module components/character-editor/library/LibraryFilters
 */
"use client";

import { useCallback, useMemo, useState } from "react";
import { MultiSelectDropdown } from "@/core/components/MultiSelectDropdown";
import { LibraryFiltersBase, LibraryFiltersCompactBase } from "@/core/components/library/LibraryFiltersBase";
import {
  PAGE_SIZE_OPTIONS,
  type PageSize,
  type PaginatedResult,
  type IsPinnedFilterValue,
  type OriginFilterValue,
} from "@/tools/character-editor/lib/library/filters";
import type { SortDirection, ViewMode } from "@/core/lib/filters/types";
import { IS_PINNED_OPTIONS } from "@/core/lib/filters/filterOptions";

export type SortField =
  | "name"
  | "description"
  | "source"
  | "updatedAt"
  | "createdAt"
  | "width"
  | "height"
  | "size"
  | "characters"
  | "manufacturer"
  | "system"
  | "chip"
  | "locale";

// Re-export shared types for convenience
export type { SortDirection, ViewMode };

export const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: "updatedAt", label: "Date Modified" },
  { value: "createdAt", label: "Date Created" },
  { value: "name", label: "Name" },
  { value: "description", label: "Description" },
  { value: "source", label: "Source" },
  { value: "width", label: "Width" },
  { value: "height", label: "Height" },
  { value: "size", label: "Size (W×H)" },
  { value: "characters", label: "Count" },
  { value: "manufacturer", label: "Manufacturer" },
  { value: "system", label: "System" },
  { value: "chip", label: "Chip" },
  { value: "locale", label: "Locale" },
];

// Re-export IS_PINNED_OPTIONS from shared module for backward compatibility
export { IS_PINNED_OPTIONS } from "@/core/lib/filters/filterOptions";

export const ORIGIN_OPTIONS: { value: OriginFilterValue; label: string }[] = [
  { value: "built-in", label: "Built-in" },
  { value: "created", label: "Created" },
  { value: "binary", label: "Binary Import" },
  { value: "text", label: "Text Import" },
  { value: "font", label: "Font Import" },
  { value: "image", label: "Image Import" },
  { value: "shared", label: "Shared Link" },
  { value: "copied", label: "Copied" },
];

export interface LibraryFiltersProps {
  /** Current search query */
  searchQuery: string;
  /** Callback when search query changes */
  onSearchChange: (query: string) => void;
  /** Available sizes for filtering */
  availableSizes: { width: number; height: number }[];
  /** Current width filters (multi-select) */
  widthFilters: number[];
  /** Current height filters (multi-select) */
  heightFilters: number[];
  /** Callback when size filters change */
  onSizeFilterChange: (widths: number[], heights: number[]) => void;
  /** Available character counts from library */
  availableCharacterCounts?: number[];
  /** Current character count filters (multi-select) */
  characterCountFilters?: number[];
  /** Callback when character count filters change */
  onCharacterCountFilterChange?: (counts: number[]) => void;
  /** Available manufacturers from library */
  availableManufacturers?: string[];
  /** Available systems from library */
  availableSystems?: string[];
  /** Current manufacturer filters (multi-select) */
  manufacturerFilters?: string[];
  /** Current system filters (multi-select) */
  systemFilters?: string[];
  /** Callback when manufacturer filters change */
  onManufacturerFilterChange?: (manufacturers: string[]) => void;
  /** Callback when system filters change */
  onSystemFilterChange?: (systems: string[]) => void;
  /** Available chips from library */
  availableChips?: string[];
  /** Current chip filters (multi-select) */
  chipFilters?: string[];
  /** Callback when chip filters change */
  onChipFilterChange?: (chips: string[]) => void;
  /** Available locales from library */
  availableLocales?: string[];
  /** Current locale filters (multi-select) */
  localeFilters?: string[];
  /** Callback when locale filters change */
  onLocaleFilterChange?: (locales: string[]) => void;
  /** Available tags from library */
  availableTags?: string[];
  /** Current tag filters (multi-select) */
  tagFilters?: string[];
  /** Callback when tag filters change */
  onTagFilterChange?: (tags: string[]) => void;
  /** Available sources from library */
  availableSources?: string[];
  /** Current source filters (multi-select) */
  sourceFilters?: string[];
  /** Callback when source filters change */
  onSourceFilterChange?: (sources: string[]) => void;
  /** Current isPinned filters (multi-select) */
  isPinnedFilters?: IsPinnedFilterValue[];
  /** Callback when isPinned filters change */
  onIsPinnedFiltersChange?: (values: IsPinnedFilterValue[]) => void;
  /** Available origins from library */
  availableOrigins?: OriginFilterValue[];
  /** Current origin filters (multi-select) */
  originFilters?: OriginFilterValue[];
  /** Callback when origin filters change */
  onOriginFilterChange?: (values: OriginFilterValue[]) => void;
  /** Current sort field */
  sortField?: SortField;
  /** Current sort direction */
  sortDirection?: SortDirection;
  /** Callback when sort field changes */
  onSortFieldChange?: (field: SortField) => void;
  /** Callback when sort direction is toggled */
  onSortDirectionToggle?: () => void;
  /** Total count of items */
  totalCount: number;
  /** Filtered count of items */
  filteredCount: number;
  /** Pagination state (optional - only shown when provided) */
  pagination?: PaginatedResult<unknown>;
  /** Callback when page size changes */
  onPageSizeChange?: (pageSize: PageSize) => void;
  /** Callback when page changes */
  onPageChange?: (page: number) => void;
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
  /** Callback to export selected items */
  onExportSelected?: () => void;
}

/**
 * Filter controls for the character set library with multi-select support
 */
export function LibraryFilters({
  searchQuery,
  onSearchChange,
  availableSizes,
  widthFilters,
  heightFilters,
  onSizeFilterChange,
  availableCharacterCounts = [],
  characterCountFilters = [],
  onCharacterCountFilterChange,
  availableManufacturers = [],
  availableSystems = [],
  manufacturerFilters = [],
  systemFilters = [],
  onManufacturerFilterChange,
  onSystemFilterChange,
  availableChips = [],
  chipFilters = [],
  onChipFilterChange,
  availableLocales = [],
  localeFilters = [],
  onLocaleFilterChange,
  availableTags = [],
  tagFilters = [],
  onTagFilterChange,
  availableSources = [],
  sourceFilters = [],
  onSourceFilterChange,
  isPinnedFilters = [],
  onIsPinnedFiltersChange,
  availableOrigins = [],
  originFilters = [],
  onOriginFilterChange,
  sortField = "updatedAt",
  sortDirection = "desc",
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
}: LibraryFiltersProps) {
  // State for collapsible filter section
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  // Get all manufacturers from the library
  const allManufacturers = useMemo(() => {
    return [...availableManufacturers].sort();
  }, [availableManufacturers]);

  // Get systems from the library - show all if no manufacturer selected
  const systemsForManufacturers = useMemo(() => {
    return [...availableSystems].sort();
  }, [availableSystems]);

  // Get unique widths and heights
  const availableWidths = useMemo(() => {
    return Array.from(new Set(availableSizes.map((s) => s.width))).sort((a, b) => a - b);
  }, [availableSizes]);

  const availableHeights = useMemo(() => {
    return Array.from(new Set(availableSizes.map((s) => s.height))).sort((a, b) => a - b);
  }, [availableSizes]);

  const handleClearFilters = useCallback(() => {
    onSearchChange("");
    onSizeFilterChange([], []);
    onCharacterCountFilterChange?.([]);
    onManufacturerFilterChange?.([]);
    onSystemFilterChange?.([]);
    onChipFilterChange?.([]);
    onLocaleFilterChange?.([]);
    onTagFilterChange?.([]);
    onSourceFilterChange?.([]);
    onIsPinnedFiltersChange?.([]);
    onOriginFilterChange?.([]);
  }, [
    onSearchChange,
    onSizeFilterChange,
    onCharacterCountFilterChange,
    onManufacturerFilterChange,
    onSystemFilterChange,
    onChipFilterChange,
    onLocaleFilterChange,
    onTagFilterChange,
    onSourceFilterChange,
    onIsPinnedFiltersChange,
    onOriginFilterChange,
  ]);

  const hasActiveFilters =
    searchQuery.length > 0 ||
    widthFilters.length > 0 ||
    heightFilters.length > 0 ||
    characterCountFilters.length > 0 ||
    manufacturerFilters.length > 0 ||
    systemFilters.length > 0 ||
    chipFilters.length > 0 ||
    localeFilters.length > 0 ||
    tagFilters.length > 0 ||
    sourceFilters.length > 0 ||
    isPinnedFilters.length > 0 ||
    originFilters.length > 0;

  // Count active dropdown filter categories for badge
  const activeDropdownFilterCount = [
    widthFilters.length > 0,
    heightFilters.length > 0,
    characterCountFilters.length > 0,
    manufacturerFilters.length > 0,
    systemFilters.length > 0,
    chipFilters.length > 0,
    localeFilters.length > 0,
    tagFilters.length > 0,
    sourceFilters.length > 0,
    isPinnedFilters.length > 0,
    originFilters.length > 0,
  ].filter(Boolean).length;

  // Render tool-specific filter dropdowns
  const renderFilters = useCallback(
    () => (
      <>
        {/* Origin filter (combines Type and Origin) */}
        {onOriginFilterChange && (
          <MultiSelectDropdown
            label="Origin"
            options={ORIGIN_OPTIONS.filter((opt) => availableOrigins.includes(opt.value))}
            selected={originFilters}
            onChange={onOriginFilterChange}
            placeholder="Origin"
            allOptionLabel="Any origin"
            className="min-w-[200px]"
          />
        )}

        {/* Width filter */}
        <MultiSelectDropdown
          label="Width"
          options={availableWidths.map((w) => ({ value: w, label: `${w}px` }))}
          selected={widthFilters}
          onChange={(widths) => onSizeFilterChange(widths, heightFilters)}
          placeholder="Width"
          allOptionLabel="Any width"
          className="min-w-[200px]"
          numericSort
        />

        {/* Height filter */}
        <MultiSelectDropdown
          label="Height"
          options={availableHeights.map((h) => ({ value: h, label: `${h}px` }))}
          selected={heightFilters}
          onChange={(heights) => onSizeFilterChange(widthFilters, heights)}
          placeholder="Height"
          allOptionLabel="Any height"
          className="min-w-[200px]"
          numericSort
        />

        {/* Character count filter */}
        {onCharacterCountFilterChange && (
          <MultiSelectDropdown
            label="Count"
            options={availableCharacterCounts.map((c) => ({ value: c, label: `${c} chars` }))}
            selected={characterCountFilters}
            onChange={onCharacterCountFilterChange}
            placeholder="Count"
            allOptionLabel="Any count"
            className="min-w-[200px]"
            numericSort
          />
        )}

        {/* Manufacturer filter */}
        {onManufacturerFilterChange && (
          <MultiSelectDropdown
            label="Manufacturer"
            options={allManufacturers.map((m) => ({ value: m, label: m }))}
            selected={manufacturerFilters}
            onChange={onManufacturerFilterChange}
            placeholder="Manufacturer"
            allOptionLabel="Any manufacturer"
            className="min-w-[200px]"
          />
        )}

        {/* System filter */}
        {onSystemFilterChange && (
          <MultiSelectDropdown
            label="System"
            options={systemsForManufacturers.map((s) => ({ value: s, label: s }))}
            selected={systemFilters}
            onChange={onSystemFilterChange}
            placeholder="System"
            allOptionLabel="Any system"
            className="min-w-[200px]"
          />
        )}

        {/* Chip filter */}
        {onChipFilterChange && (
          <MultiSelectDropdown
            label="Chip"
            options={availableChips.map((c) => ({ value: c, label: c }))}
            selected={chipFilters}
            onChange={onChipFilterChange}
            placeholder="Chip"
            allOptionLabel="Any chip"
            className="min-w-[200px]"
          />
        )}

        {/* Locale filter */}
        {onLocaleFilterChange && (
          <MultiSelectDropdown
            label="Locale"
            options={availableLocales.map((l) => ({ value: l, label: l }))}
            selected={localeFilters}
            onChange={onLocaleFilterChange}
            placeholder="Locale"
            allOptionLabel="Any locale"
            className="min-w-[200px]"
          />
        )}

        {/* Tags filter */}
        {onTagFilterChange && availableTags.length > 0 && (
          <MultiSelectDropdown
            label="Tags"
            options={availableTags.map((t) => ({ value: t, label: t }))}
            selected={tagFilters}
            onChange={onTagFilterChange}
            placeholder="Tags"
            allOptionLabel="Any tag"
            className="min-w-[200px]"
          />
        )}

        {/* Source filter */}
        {onSourceFilterChange && availableSources.length > 0 && (
          <MultiSelectDropdown
            label="Source"
            options={availableSources.map((s) => ({ value: s, label: s }))}
            selected={sourceFilters}
            onChange={onSourceFilterChange}
            placeholder="Source"
            allOptionLabel="Any source"
            className="min-w-[200px]"
          />
        )}

        {/* Pinned filter */}
        {onIsPinnedFiltersChange && (
          <MultiSelectDropdown
            label="Pinned"
            options={IS_PINNED_OPTIONS}
            selected={isPinnedFilters}
            onChange={onIsPinnedFiltersChange}
            placeholder="Pinned"
            allOptionLabel="Any"
            className="min-w-[200px]"
          />
        )}
      </>
    ),
    [
      availableOrigins,
      originFilters,
      onOriginFilterChange,
      availableWidths,
      widthFilters,
      heightFilters,
      onSizeFilterChange,
      availableHeights,
      availableCharacterCounts,
      characterCountFilters,
      onCharacterCountFilterChange,
      allManufacturers,
      manufacturerFilters,
      onManufacturerFilterChange,
      systemsForManufacturers,
      systemFilters,
      onSystemFilterChange,
      availableChips,
      chipFilters,
      onChipFilterChange,
      availableLocales,
      localeFilters,
      onLocaleFilterChange,
      availableTags,
      tagFilters,
      onTagFilterChange,
      availableSources,
      sourceFilters,
      onSourceFilterChange,
      isPinnedFilters,
      onIsPinnedFiltersChange,
    ],
  );

  return (
    <LibraryFiltersBase<SortField>
      // Search
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
      searchPlaceholder="Search character sets..."
      // Filter toggle
      filtersExpanded={filtersExpanded}
      onFiltersExpandedChange={setFiltersExpanded}
      activeFilterCount={activeDropdownFilterCount}
      // Filter grid
      renderFilters={renderFilters}
      // Results
      totalCount={totalCount}
      filteredCount={filteredCount}
      itemLabel="character sets"
      itemLabelSingular="character set"
      hasActiveFilters={hasActiveFilters}
      // Sort
      sortField={sortField}
      sortDirection={sortDirection}
      sortOptions={SORT_OPTIONS}
      onSortFieldChange={onSortFieldChange}
      onSortDirectionToggle={onSortDirectionToggle}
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
      onExportSelected={onExportSelected}
      // View mode
      viewMode={viewMode}
      onViewModeChange={onViewModeChange}
      // Clear filters
      onClearFilters={handleClearFilters}
    />
  );
}

/**
 * Compact filter bar for smaller spaces
 */
export function LibraryFiltersCompact({
  searchQuery,
  onSearchChange,
  totalCount,
}: {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  totalCount: number;
}) {
  return (
    <LibraryFiltersCompactBase searchQuery={searchQuery} onSearchChange={onSearchChange} totalCount={totalCount} />
  );
}
