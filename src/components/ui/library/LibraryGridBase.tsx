/**
 * Library Grid Base Component
 *
 * Shared base component for library grids across tools.
 * Provides:
 * - Grid and list view layouts
 * - Loading skeleton states
 * - Empty and error states
 * - Consistent spacing and responsive breakpoints
 *
 * Uses render props pattern to allow tool-specific card rendering.
 *
 * @module components/ui/library/LibraryGridBase
 */
"use client";

import { type ReactNode } from "react";
import { SadFaceIcon, ErrorIcon } from "@/components/ui/icons/StatusIcons";

/**
 * View mode options
 */
export type ViewMode = "grid" | "list";

/**
 * Props for LibraryGridBase component
 */
export interface LibraryGridBaseProps<T> {
  /** Items to display */
  items: T[];
  /** View mode (grid or list) */
  viewMode?: ViewMode;
  /** Whether library is loading */
  loading?: boolean;
  /** Error message if load failed */
  error?: string | null;
  /** Number of skeleton cards to show when loading (default: 8 for list, 4 for grid) */
  skeletonCount?: { grid?: number; list?: number };
  /** Get unique ID from item for React keys */
  getItemId: (item: T) => string;
  /** Render a grid card for an item */
  renderCard: (item: T) => ReactNode;
  /** Render a list (compact) card for an item */
  renderCompactCard: (item: T) => ReactNode;
  /** Render the empty state */
  renderEmptyState: () => ReactNode;
  /** Render custom loading skeleton for grid (optional) */
  renderGridSkeleton?: () => ReactNode;
  /** Render custom loading skeleton for list (optional) */
  renderListSkeleton?: () => ReactNode;
  /** Callback to retry loading on error */
  onRetry?: () => void;
  /** Grid CSS class for grid view (default: grid-fluid gap-4) */
  gridClassName?: string;
  /** List CSS class for list view (default: space-y-2) */
  listClassName?: string;
  /** Additional container CSS class */
  className?: string;
}

/**
 * Default skeleton card for grid view.
 * Exported for use by tool-specific grids that don't use LibraryGridBase.
 */
export function LibraryGridSkeleton() {
  return (
    <div className="card-retro p-4 animate-pulse">
      {/* Title skeleton */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex-1">
          <div className="h-4 bg-retro-grid/30 rounded w-3/4" />
          <div className="h-3 bg-retro-grid/20 rounded w-full mt-2" />
        </div>
        <div className="w-6 h-6 bg-retro-grid/20 rounded" />
      </div>

      {/* Preview skeleton */}
      <div className="h-16 bg-black/30 rounded mb-3" />

      {/* Metadata skeleton */}
      <div className="flex gap-2 mb-3">
        <div className="h-4 w-12 bg-retro-grid/20 rounded" />
        <div className="h-4 w-16 bg-retro-grid/20 rounded" />
      </div>

      {/* Footer skeleton */}
      <div className="flex items-center justify-between pt-2 border-t border-retro-grid/30">
        <div className="h-3 w-20 bg-retro-grid/20 rounded" />
        <div className="flex gap-1">
          <div className="h-6 w-12 bg-retro-grid/20 rounded" />
          <div className="h-6 w-14 bg-retro-grid/20 rounded" />
        </div>
      </div>
    </div>
  );
}

/**
 * Default skeleton row for list view.
 * Exported for use by tool-specific grids that don't use LibraryGridBase.
 */
export function LibraryListSkeleton() {
  return (
    <div className="flex items-center gap-4 p-3 bg-retro-dark/50 rounded border border-retro-grid/30 animate-pulse">
      <div className="w-6 h-6 bg-retro-grid/20 rounded" />
      <div className="flex-1">
        <div className="h-4 bg-retro-grid/30 rounded w-48" />
        <div className="h-3 bg-retro-grid/20 rounded w-32 mt-1" />
      </div>
      <div className="h-3 w-16 bg-retro-grid/20 rounded" />
      <div className="h-3 w-20 bg-retro-grid/20 rounded" />
    </div>
  );
}

/**
 * Default error state component
 */
function DefaultErrorState({
  error,
  onRetry,
}: {
  error: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
        <ErrorIcon className="w-8 h-8 text-red-400" />
      </div>

      <h3 className="text-lg font-medium text-red-400 mb-2">Failed to load library</h3>
      <p className="text-sm text-gray-500 mb-4">{error}</p>

      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 text-sm bg-retro-cyan/20 text-retro-cyan rounded hover:bg-retro-cyan/30 transition-colors"
        >
          Try again
        </button>
      )}
    </div>
  );
}

/**
 * Base grid layout for library cards
 * Uses render props pattern for tool-specific card rendering
 */
export function LibraryGridBase<T>({
  items,
  viewMode = "grid",
  loading = false,
  error = null,
  skeletonCount = { grid: 4, list: 8 },
  getItemId,
  renderCard,
  renderCompactCard,
  renderEmptyState,
  renderGridSkeleton = LibraryGridSkeleton,
  renderListSkeleton = LibraryListSkeleton,
  onRetry,
  gridClassName = "grid-fluid gap-4",
  listClassName = "space-y-2",
  className = "",
}: LibraryGridBaseProps<T>) {
  // Show error state
  if (error) {
    return (
      <div className={className}>
        <DefaultErrorState error={error} onRetry={onRetry} />
      </div>
    );
  }

  // Show loading skeletons
  if (loading) {
    if (viewMode === "list") {
      return (
        <div className={`${listClassName} ${className}`}>
          {Array.from({ length: skeletonCount.list ?? 8 }).map((_, i) => (
            <div key={i}>{renderListSkeleton()}</div>
          ))}
        </div>
      );
    }

    return (
      <div className={`${gridClassName} ${className}`}>
        {Array.from({ length: skeletonCount.grid ?? 4 }).map((_, i) => (
          <div key={i}>{renderGridSkeleton()}</div>
        ))}
      </div>
    );
  }

  // Show empty state
  if (items.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center py-12 ${className}`}>
        {renderEmptyState()}
      </div>
    );
  }

  // List view
  if (viewMode === "list") {
    return (
      <div className={`${listClassName} ${className}`}>
        {items.map((item) => (
          <div key={getItemId(item)}>{renderCompactCard(item)}</div>
        ))}
      </div>
    );
  }

  // Grid view
  return (
    <div className={`${gridClassName} ${className}`}>
      {items.map((item) => (
        <div key={getItemId(item)}>{renderCard(item)}</div>
      ))}
    </div>
  );
}

/**
 * Empty results state for filtered searches
 */
export function LibraryGridEmptyResultsBase({
  onClearFilters,
  message = "No results found",
  description = "Try adjusting your search or filters",
}: {
  onClearFilters?: () => void;
  message?: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-16 h-16 rounded-full bg-retro-navy/50 flex items-center justify-center mb-4">
        <SadFaceIcon className="w-8 h-8 text-gray-500" />
      </div>

      <h3 className="text-lg font-medium text-gray-300 mb-2">{message}</h3>
      <p className="text-sm text-gray-500 mb-4">{description}</p>

      {onClearFilters && (
        <button
          onClick={onClearFilters}
          className="px-4 py-2 text-sm bg-retro-cyan/20 text-retro-cyan rounded hover:bg-retro-cyan/30 transition-colors"
        >
          Clear all filters
        </button>
      )}
    </div>
  );
}

/**
 * Error state for library loading
 */
export function LibraryGridErrorBase({
  error,
  onRetry,
  title = "Failed to load library",
}: {
  error: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
        <ErrorIcon className="w-8 h-8 text-red-400" />
      </div>

      <h3 className="text-lg font-medium text-red-400 mb-2">{title}</h3>
      <p className="text-sm text-gray-500 mb-4">{error}</p>

      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 text-sm bg-retro-cyan/20 text-retro-cyan rounded hover:bg-retro-cyan/30 transition-colors"
        >
          Try again
        </button>
      )}
    </div>
  );
}
