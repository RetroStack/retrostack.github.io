"use client";

import { useCallback, useState } from "react";
import { MultiSelectDropdown } from "@/core/components/MultiSelectDropdown";
import { IS_PINNED_OPTIONS } from "@/core/lib/filters/filterOptions";
import type { IsPinnedFilterValue, SortDirection, ViewMode } from "@/core/lib/filters/types";
import { PAGE_SIZE_OPTIONS, type PageSize, type PaginatedResult } from "@/core/lib/pagination/paginationUtils";
import { LibraryFiltersBase } from "@/core/library/components/LibraryFiltersBase";
import {
  BOARD_OPTIONS,
  countActiveProjectFilters,
  hasActiveProjectFilters,
  ORIGIN_OPTIONS,
  PROJECT_SORT_OPTIONS,
  type ProjectBoardFilter,
  type ProjectFilterState,
  type ProjectOriginFilter,
  type ProjectSortField,
} from "@/tools/schematics/lib/library/filters";

export interface ProjectFiltersProps {
  filters: ProjectFilterState;
  onFiltersChange: (filters: ProjectFilterState) => void;
  onClearFilters: () => void;
  sortField: ProjectSortField;
  sortDirection: SortDirection;
  onSortFieldChange: (field: ProjectSortField) => void;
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
}

/** The project library's search, filters, sort, paging and selection bar. */
export function ProjectFilters({
  filters,
  onFiltersChange,
  onClearFilters,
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
}: ProjectFiltersProps) {
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const update = useCallback(
    <K extends keyof ProjectFilterState>(key: K, value: ProjectFilterState[K]) => onFiltersChange({ ...filters, [key]: value }),
    [filters, onFiltersChange],
  );
  const renderFilters = useCallback(
    () => (
      <>
        <MultiSelectDropdown
          label="Origin"
          options={ORIGIN_OPTIONS}
          selected={filters.originFilters}
          onChange={(values) => update("originFilters", values as ProjectOriginFilter[])}
          placeholder="Origin"
          allOptionLabel="Any origin"
          className="min-w-[200px]"
        />
        <MultiSelectDropdown
          label="PCB"
          options={BOARD_OPTIONS}
          selected={filters.boardFilters}
          onChange={(values) => update("boardFilters", values as ProjectBoardFilter[])}
          placeholder="PCB"
          allOptionLabel="With or without"
          className="min-w-[200px]"
        />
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
    [filters, update],
  );

  return (
    <LibraryFiltersBase<ProjectSortField>
      searchQuery={filters.searchQuery}
      onSearchChange={(query) => update("searchQuery", query)}
      searchPlaceholder="Search projects..."
      filtersExpanded={filtersExpanded}
      onFiltersExpandedChange={setFiltersExpanded}
      activeFilterCount={countActiveProjectFilters(filters)}
      renderFilters={renderFilters}
      totalCount={totalCount}
      filteredCount={filteredCount}
      itemLabel="projects"
      itemLabelSingular="project"
      hasActiveFilters={hasActiveProjectFilters(filters)}
      sortField={sortField}
      sortDirection={sortDirection}
      sortOptions={PROJECT_SORT_OPTIONS}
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
      onClearFilters={onClearFilters}
    />
  );
}
