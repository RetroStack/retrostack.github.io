/**
 * Library Grid Components
 *
 * Grid layout for displaying character sets in the library.
 * Shows LibraryCard components in a responsive fluid grid.
 *
 * The states for a failed load and for a search that finds nothing are the
 * shared ones, in core/library/components/LibraryGridBase.
 *
 * @module components/character-editor/library/LibraryGrid
 */
"use client";

import { LibraryCard, LibraryCardCompact, LibraryCardEmpty } from "./LibraryCard";
import { SerializedCharacterSet } from "@/tools/character-editor/lib/types";
import { LibraryGridSkeleton, LibraryListSkeleton } from "@/core/library/components/LibraryGridBase";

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
              onSelect={onSelect ? (selected) => onSelect(characterSet.metadata.id, selected) : undefined}
              onClick={onEdit ? () => onEdit(characterSet.metadata.id) : undefined}
              onDelete={onDelete ? () => onDelete(characterSet.metadata.id) : undefined}
              onTogglePinned={onTogglePinned ? () => onTogglePinned(characterSet.metadata.id) : undefined}
              onRename={onRename ? () => onRename(characterSet.metadata.id) : undefined}
              onEditMetadata={onEditMetadata ? () => onEditMetadata(characterSet.metadata.id) : undefined}
              onExport={onExport ? () => onExport(characterSet.metadata.id) : undefined}
              onDuplicate={onDuplicate ? () => onDuplicate(characterSet.metadata.id) : undefined}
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
            onSelect={onSelect ? (selected) => onSelect(characterSet.metadata.id, selected) : undefined}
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
