/**
 * Pagination Controls Component
 *
 * Shared pagination controls for library views.
 * Includes page size selector and page navigation buttons.
 *
 * @module core/library/components/PaginationControls
 */
"use client";

import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { FirstPageIcon, LastPageIcon } from "@/core/components/icons/UIIcons";
import { ChevronLeftIcon, ChevronRightIcon } from "@/core/components/icons/NavigationIcons";

export interface PaginationControlsProps {
  /** Current page (1-indexed) */
  currentPage: number;
  /** Total number of pages */
  totalPages: number;
  /** Whether there's a previous page */
  hasPreviousPage: boolean;
  /** Whether there's a next page */
  hasNextPage: boolean;
  /** Total number of items */
  totalItems: number;
  /** Current page size */
  pageSize: number | "all";
  /** Available page size options */
  pageSizeOptions: readonly (number | "all")[];
  /** Callback when page changes */
  onPageChange: (page: number) => void;
  /** Callback when page size changes */
  onPageSizeChange: (size: number | "all") => void;
  /** Minimum items before showing page size selector (default: 20) */
  minItemsForPageSize?: number;
}

/**
 * Pagination controls with page size selector and navigation buttons
 *
 * @example
 * ```tsx
 * <PaginationControls
 *   currentPage={pagination.currentPage}
 *   totalPages={pagination.totalPages}
 *   hasPreviousPage={pagination.hasPreviousPage}
 *   hasNextPage={pagination.hasNextPage}
 *   totalItems={pagination.totalItems}
 *   pageSize={pagination.pageSize}
 *   pageSizeOptions={[20, 50, 100, "all"]}
 *   onPageChange={handlePageChange}
 *   onPageSizeChange={handlePageSizeChange}
 * />
 * ```
 */
export function PaginationControls({
  currentPage,
  totalPages,
  hasPreviousPage,
  hasNextPage,
  totalItems,
  pageSize,
  pageSizeOptions,
  onPageChange,
  onPageSizeChange,
  minItemsForPageSize = 20,
}: PaginationControlsProps) {
  // Convert page size options to dropdown format
  const pageSizeDropdownOptions = pageSizeOptions.map((size) => ({
    value: size,
    label: size === "all" ? "All" : String(size),
  }));

  return (
    <div className="flex items-center gap-3">
      {/* Page size selector - only show if enough items */}
      {totalItems >= minItemsForPageSize && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400">Show:</span>
          <SingleSelectDropdown
            options={pageSizeDropdownOptions}
            value={pageSize}
            onChange={(value) => onPageSizeChange(value as number | "all")}
            ariaLabel="Items per page"
            className="w-20"
            numericSort
          />
        </div>
      )}

      {/* Page navigation - only show if multiple pages */}
      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            onClick={() => onPageChange(1)}
            disabled={!hasPreviousPage}
            className="p-1 text-gray-400 hover:text-retro-cyan disabled:text-gray-600 disabled:cursor-not-allowed transition-colors"
            aria-label="First page"
            title="First page"
          >
            <FirstPageIcon className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onPageChange(currentPage - 1)}
            disabled={!hasPreviousPage}
            className="p-1 text-gray-400 hover:text-retro-cyan disabled:text-gray-600 disabled:cursor-not-allowed transition-colors"
            aria-label="Previous page"
            title="Previous page"
          >
            <ChevronLeftIcon className="w-3.5 h-3.5" />
          </button>

          <span className="px-2 text-xs text-gray-300">
            {currentPage} / {totalPages}
          </span>

          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={!hasNextPage}
            className="p-1 text-gray-400 hover:text-retro-cyan disabled:text-gray-600 disabled:cursor-not-allowed transition-colors"
            aria-label="Next page"
            title="Next page"
          >
            <ChevronRightIcon className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onPageChange(totalPages)}
            disabled={!hasNextPage}
            className="p-1 text-gray-400 hover:text-retro-cyan disabled:text-gray-600 disabled:cursor-not-allowed transition-colors"
            aria-label="Last page"
            title="Last page"
          >
            <LastPageIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
