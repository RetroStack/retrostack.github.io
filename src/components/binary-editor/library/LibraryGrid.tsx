/**
 * Binary Editor Library Grid Component
 *
 * Grid layout for displaying binary documents in the library.
 * Features:
 * - Responsive grid layout
 * - Grid and list view modes
 * - Selection mode for bulk operations
 * - Loading skeleton
 * - Empty state
 * - Error state
 *
 * @module components/binary-editor/library/LibraryGrid
 */
"use client";

import type { SerializedBinaryDocument } from "@/lib/binary-editor/types";
import { LibraryCard, LibraryCardCompact, LibraryCardEmpty } from "./LibraryCard";
import { ErrorIcon } from "@/components/ui/icons/StatusIcons";
import { CheckboxIcon } from "@/components/ui/icons/UIIcons";

/**
 * View mode options
 */
export type LibraryViewMode = "grid" | "list";

export interface LibraryGridProps {
  /** Documents to display */
  documents: SerializedBinaryDocument[];
  /** View mode (grid or list) */
  viewMode?: LibraryViewMode;
  /** Whether library is loading */
  loading?: boolean;
  /** Error message if load failed */
  error?: string | null;
  /** Whether selection mode is active */
  selectionMode?: boolean;
  /** Currently selected document IDs */
  selectedIds?: Set<string>;
  /** Callback when document selection changes */
  onSelect?: (id: string, selected: boolean) => void;
  /** Callback when document is opened (clicked) */
  onOpen?: (id: string) => void;
  /** Callback when delete is clicked */
  onDelete?: (id: string) => void;
  /** Callback when pin is toggled */
  onTogglePin?: (id: string) => void;
  /** Callback when export is clicked */
  onExport?: (id: string) => void;
  /** Callback when duplicate is clicked */
  onDuplicate?: (id: string) => void;
  /** Callback when rename is clicked */
  onRename?: (id: string) => void;
  /** Callback when edit metadata is clicked */
  onEditMetadata?: (id: string) => void;
  /** Callback when "Open in Character Editor" is clicked (for character ROMs) */
  onOpenInCharacterEditor?: (id: string) => void;
  /** Callback when filters should be cleared (for empty filtered state) */
  onClearFilters?: () => void;
  /** Callback when open file is clicked (for empty card) */
  onOpenFile?: () => void;
  /** Callback when create new is clicked (for empty card) */
  onCreate?: () => void;
  /** Callback to retry loading */
  onRetry?: () => void;
  /** Whether to show empty state card */
  showEmptyCard?: boolean;
}

/**
 * Loading skeleton card
 */
function LibraryCardSkeleton() {
  return (
    <div className="card-retro p-4 flex flex-col gap-3 animate-pulse">
      {/* Header skeleton */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1">
          <div className="h-4 bg-retro-grid/30 rounded w-3/4" />
          <div className="h-3 bg-retro-grid/20 rounded w-1/2 mt-2" />
        </div>
        <div className="w-6 h-6 bg-retro-grid/20 rounded" />
      </div>

      {/* Preview skeleton */}
      <div className="h-20 bg-black/30 rounded flex items-center justify-center">
        <div className="w-8 h-8 bg-retro-grid/20 rounded" />
      </div>

      {/* Footer skeleton */}
      <div className="pt-2 border-t border-retro-grid/30">
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            <div className="h-5 w-16 bg-retro-grid/20 rounded" />
            <div className="h-5 w-16 bg-retro-grid/20 rounded" />
          </div>
          <div className="h-6 w-12 bg-retro-grid/20 rounded" />
        </div>
        <div className="flex justify-between mt-2">
          <div className="h-3 w-24 bg-retro-grid/10 rounded" />
          <div className="h-3 w-24 bg-retro-grid/10 rounded" />
        </div>
      </div>
    </div>
  );
}

/**
 * List skeleton row
 */
function LibraryListSkeleton() {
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
 * Empty state component
 */
function EmptyState({
  hasFilters,
  onClearFilters,
  onOpenFile,
  onCreate,
}: {
  hasFilters: boolean;
  onClearFilters?: () => void;
  onOpenFile?: () => void;
  onCreate?: () => void;
}) {
  if (hasFilters) {
    return (
      <div className="col-span-full flex flex-col items-center justify-center py-12 text-center">
        <CheckboxIcon className="w-12 h-12 text-gray-600 mb-4" />
        <p className="text-gray-400 mb-2">No documents match your filters</p>
        {onClearFilters && (
          <button
            onClick={onClearFilters}
            className="text-sm text-retro-cyan hover:text-retro-cyan/80 transition-colors"
          >
            Clear filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="col-span-full">
      <LibraryCardEmpty onOpen={onOpenFile} onCreate={onCreate} />
    </div>
  );
}

/**
 * Error state component
 */
function ErrorState({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="col-span-full flex flex-col items-center justify-center py-12 text-center">
      <ErrorIcon className="w-12 h-12 text-red-500 mb-4" />
      <p className="text-red-400 mb-2">{error}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="text-sm text-retro-cyan hover:text-retro-cyan/80 transition-colors"
        >
          Try again
        </button>
      )}
    </div>
  );
}

/**
 * Grid layout for displaying binary documents
 */
export function LibraryGrid({
  documents,
  viewMode = "grid",
  loading = false,
  error = null,
  selectionMode = false,
  selectedIds = new Set(),
  onSelect,
  onOpen,
  onDelete,
  onTogglePin,
  onExport,
  onDuplicate,
  onRename,
  onEditMetadata,
  onOpenInCharacterEditor,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onClearFilters,
  onOpenFile,
  onCreate,
  onRetry,
  showEmptyCard = true,
}: LibraryGridProps) {
  // Show error state
  if (error) {
    return (
      <div className="grid grid-cols-1 gap-4">
        <ErrorState error={error} onRetry={onRetry} />
      </div>
    );
  }

  // Show loading skeletons
  if (loading) {
    if (viewMode === "list") {
      return (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <LibraryListSkeleton key={i} />
          ))}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <LibraryCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  // Show empty state
  if (documents.length === 0 && showEmptyCard) {
    return (
      <div className="grid grid-cols-1 gap-4">
        <EmptyState hasFilters={false} onOpenFile={onOpenFile} onCreate={onCreate} />
      </div>
    );
  }

  // List view
  if (viewMode === "list") {
    return (
      <div className="space-y-2">
        {documents.map((doc) => {
          const isSelected = selectedIds.has(doc.metadata.id);

          return (
            <LibraryCardCompact
              key={doc.metadata.id}
              document={doc}
              isSelected={isSelected}
              selectionMode={selectionMode}
              onSelect={
                onSelect
                  ? (selected) => onSelect(doc.metadata.id, selected)
                  : undefined
              }
              onClick={onOpen ? () => onOpen(doc.metadata.id) : undefined}
              onDelete={onDelete ? () => onDelete(doc.metadata.id) : undefined}
              onTogglePinned={onTogglePin ? () => onTogglePin(doc.metadata.id) : undefined}
            />
          );
        })}
      </div>
    );
  }

  // Grid view
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {documents.map((doc) => {
        const isSelected = selectedIds.has(doc.metadata.id);

        return (
          <LibraryCard
            key={doc.metadata.id}
            document={doc}
            isSelected={isSelected}
            selectionMode={selectionMode}
            onSelect={
              onSelect
                ? (selected) => onSelect(doc.metadata.id, selected)
                : undefined
            }
            onEdit={onOpen ? () => onOpen(doc.metadata.id) : undefined}
            onExport={onExport ? () => onExport(doc.metadata.id) : undefined}
            onDelete={onDelete ? () => onDelete(doc.metadata.id) : undefined}
            onDuplicate={onDuplicate ? () => onDuplicate(doc.metadata.id) : undefined}
            onRename={onRename ? () => onRename(doc.metadata.id) : undefined}
            onEditMetadata={onEditMetadata ? () => onEditMetadata(doc.metadata.id) : undefined}
            onTogglePinned={onTogglePin ? () => onTogglePin(doc.metadata.id) : undefined}
            onOpenInCharacterEditor={
              onOpenInCharacterEditor
                ? () => onOpenInCharacterEditor(doc.metadata.id)
                : undefined
            }
          />
        );
      })}
    </div>
  );
}
