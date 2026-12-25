/**
 * Binary Editor Library Grid Component
 *
 * Grid layout for displaying binary documents in the library.
 * Uses LibraryGridBase for the shared structure (error, loading, empty,
 * grid and list branches) with binary-editor-specific cards.
 *
 * @module components/binary-editor/library/LibraryGrid
 */
"use client";

import type { SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { LibraryCard, LibraryCardCompact, LibraryCardEmpty } from "./LibraryCard";
import { isCharacterRomDocument } from "@/tools/binary-editor/lib/integration/characterRomAdapter";
import { LibraryGridBase, LibraryListSkeleton, type ViewMode } from "@/core/library/components/LibraryGridBase";

/**
 * View mode options
 */
export type LibraryViewMode = ViewMode;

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
  /** Callback when "Open in Character ROM Editor" is clicked (for character ROMs) */
  onOpenInCharacterEditor?: (id: string) => void;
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

const GRID_CLASS = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4";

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
  onOpenFile,
  onCreate,
  onRetry,
  showEmptyCard = true,
}: LibraryGridProps) {
  // The library page renders its own empty state and passes showEmptyCard
  // false; an empty, card-less document list then renders nothing at all.
  if (!error && !loading && documents.length === 0 && !showEmptyCard) {
    return null;
  }

  return (
    <LibraryGridBase<SerializedBinaryDocument>
      items={documents}
      viewMode={viewMode}
      loading={loading}
      error={error}
      skeletonCount={{ grid: 8, list: 8 }}
      getItemId={(doc) => doc.metadata.id}
      renderGridSkeleton={() => <LibraryCardSkeleton />}
      renderListSkeleton={() => <LibraryListSkeleton />}
      onRetry={onRetry}
      gridClassName={GRID_CLASS}
      renderEmptyState={() => <LibraryCardEmpty onOpen={onOpenFile} onCreate={onCreate} />}
      renderCompactCard={(doc) => {
        // A character set seen as a ROM has nothing of its own in this store
        // to pin, delete or select for deleting: Delete said "deleted" and
        // removed nothing, and Pin failed.
        const own = !isCharacterRomDocument(doc);
        return (
          <LibraryCardCompact
            document={doc}
            isSelected={selectedIds.has(doc.metadata.id)}
            selectionMode={selectionMode}
            onSelect={own && onSelect ? (selected) => onSelect(doc.metadata.id, selected) : undefined}
            onClick={onOpen ? () => onOpen(doc.metadata.id) : undefined}
            onDelete={own && onDelete ? () => onDelete(doc.metadata.id) : undefined}
            onTogglePinned={own && onTogglePin ? () => onTogglePin(doc.metadata.id) : undefined}
          />
        );
      }}
      renderCard={(doc) => (
        <LibraryCard
          document={doc}
          isSelected={selectedIds.has(doc.metadata.id)}
          selectionMode={selectionMode}
          onSelect={onSelect && !isCharacterRomDocument(doc) ? (selected) => onSelect(doc.metadata.id, selected) : undefined}
          onEdit={onOpen ? () => onOpen(doc.metadata.id) : undefined}
          onExport={onExport ? () => onExport(doc.metadata.id) : undefined}
          onDelete={onDelete ? () => onDelete(doc.metadata.id) : undefined}
          onDuplicate={onDuplicate ? () => onDuplicate(doc.metadata.id) : undefined}
          onRename={onRename ? () => onRename(doc.metadata.id) : undefined}
          onEditMetadata={onEditMetadata ? () => onEditMetadata(doc.metadata.id) : undefined}
          onTogglePinned={onTogglePin ? () => onTogglePin(doc.metadata.id) : undefined}
          onOpenInCharacterEditor={onOpenInCharacterEditor ? () => onOpenInCharacterEditor(doc.metadata.id) : undefined}
        />
      )}
    />
  );
}
