/**
 * Library Grid Components
 *
 * Grid layout for displaying character sets in the library.
 * Shows LibraryCard components in a responsive fluid grid.
 *
 * Components:
 * - LibraryGrid: Main grid layout (supports grid and list views)
 * - LibraryGridEmptyResults: Empty state for filtered results
 * - LibraryGridError: Error state with retry
 * - LibraryCardSkeleton: Loading placeholder
 *
 * @module components/character-editor/library/LibraryGrid
 */
"use client";

import { LibraryCard, LibraryCardCompact, LibraryCardEmpty } from "./LibraryCard";
import { SerializedCharacterSet } from "@/lib/character-editor/types";
import { SadFaceIcon, ErrorIcon } from "@/components/ui/icons/StatusIcons";
import {
  LibraryGridSkeleton,
  LibraryListSkeleton,
} from "@/components/ui/library/LibraryGridBase";

/**
 * View mode options
 */
export type LibraryViewMode = "grid" | "list";

export interface LibraryGridProps {
  /** Character sets to display */
  characterSets: SerializedCharacterSet[];
  /** View mode (grid or list) */
  viewMode?: LibraryViewMode;
  /** Loading state */
  loading?: boolean;
  /** Whether selection mode is active */
  selectionMode?: boolean;
  /** Currently selected character set IDs */
  selectedIds?: Set<string>;
  /** Callback when character set selection changes */
  onSelect?: (id: string, selected: boolean) => void;
  /** Callback when edit is clicked */
  onEdit?: (id: string) => void;
  /** Callback when export is clicked */
  onExport?: (id: string) => void;
  /** Callback when delete is clicked */
  onDelete?: (id: string) => void;
  /** Callback when duplicate is clicked */
  onDuplicate?: (id: string) => void;
  /** Callback when rename is clicked */
  onRename?: (id: string) => void;
  /** Callback when edit metadata is clicked */
  onEditMetadata?: (id: string) => void;
  /** Callback when pin is toggled */
  onTogglePinned?: (id: string) => void;
  /** Callback when import is clicked (empty state) */
  onImport?: () => void;
  /** Callback when create is clicked (empty state) */
  onCreate?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Grid layout for character set library cards
 */
export function LibraryGrid({
  characterSets,
  viewMode = "grid",
  loading = false,
  selectionMode = false,
  selectedIds = new Set(),
  onSelect,
  onEdit,
  onExport,
  onDelete,
  onDuplicate,
  onRename,
  onEditMetadata,
  onTogglePinned,
  onImport,
  onCreate,
  className = "",
}: LibraryGridProps) {
  // Show loading skeletons (use shared components from base)
  if (loading) {
    if (viewMode === "list") {
      return (
        <div className={`space-y-2 ${className}`}>
          {Array.from({ length: 8 }).map((_, i) => (
            <LibraryListSkeleton key={i} />
          ))}
        </div>
      );
    }

    return (
      <div className={`grid-fluid gap-4 ${className}`}>
        {Array.from({ length: 4 }).map((_, i) => (
          <LibraryGridSkeleton key={i} />
        ))}
      </div>
    );
  }

  // Show empty state
  if (characterSets.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center py-12 ${className}`}>
        <LibraryCardEmpty onImport={onImport} onCreate={onCreate} />
      </div>
    );
  }

  // List view
  if (viewMode === "list") {
    return (
      <div className={`space-y-2 ${className}`}>
        {characterSets.map((characterSet) => {
          const isSelected = selectedIds.has(characterSet.metadata.id);

          return (
            <LibraryCardCompact
              key={characterSet.metadata.id}
              characterSet={characterSet}
              isSelected={isSelected}
              selectionMode={selectionMode}
              onSelect={
                onSelect
                  ? (selected) => onSelect(characterSet.metadata.id, selected)
                  : undefined
              }
              onClick={onEdit ? () => onEdit(characterSet.metadata.id) : undefined}
              onDelete={onDelete ? () => onDelete(characterSet.metadata.id) : undefined}
              onTogglePinned={onTogglePinned ? () => onTogglePinned(characterSet.metadata.id) : undefined}
            />
          );
        })}
      </div>
    );
  }

  // Grid view
  return (
    <div className={`grid-fluid gap-4 ${className}`}>
      {characterSets.map((characterSet) => {
        const isSelected = selectedIds.has(characterSet.metadata.id);

        return (
          <LibraryCard
            key={characterSet.metadata.id}
            characterSet={characterSet}
            isSelected={isSelected}
            selectionMode={selectionMode}
            onSelect={
              onSelect
                ? (selected) => onSelect(characterSet.metadata.id, selected)
                : undefined
            }
            onEdit={onEdit ? () => onEdit(characterSet.metadata.id) : undefined}
            onExport={onExport ? () => onExport(characterSet.metadata.id) : undefined}
            onDelete={onDelete ? () => onDelete(characterSet.metadata.id) : undefined}
            onDuplicate={onDuplicate ? () => onDuplicate(characterSet.metadata.id) : undefined}
            onRename={onRename ? () => onRename(characterSet.metadata.id) : undefined}
            onEditMetadata={onEditMetadata ? () => onEditMetadata(characterSet.metadata.id) : undefined}
            onTogglePinned={onTogglePinned ? () => onTogglePinned(characterSet.metadata.id) : undefined}
          />
        );
      })}
    </div>
  );
}

/**
 * Empty state for filtered results
 */
export function LibraryGridEmptyResults({
  onClearFilters,
}: {
  onClearFilters?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-16 h-16 rounded-full bg-retro-navy/50 flex items-center justify-center mb-4">
        <SadFaceIcon className="w-8 h-8 text-gray-500" />
      </div>

      <h3 className="text-lg font-medium text-gray-300 mb-2">No results found</h3>
      <p className="text-sm text-gray-500 mb-4">
        Try adjusting your search or filters
      </p>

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
export function LibraryGridError({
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
