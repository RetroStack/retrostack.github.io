/**
 * Binary Editor Library
 *
 * Component for browsing and managing saved ROM documents.
 * Features:
 * - Filter by file size, origin, tags, pinned status
 * - Sort by various fields
 * - Pagination
 * - Multi-select with bulk operations
 * - Grid and list views
 * - Recent files
 *
 * @module components/binary-editor/library/BinaryEditorLibrary
 */
"use client";

import { useState, useCallback, memo, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useBinaryLibrary } from "@/hooks/binary-editor/useBinaryLibrary";
import { useCharacterRomSync } from "@/hooks/binary-editor/useCharacterRomSync";
import { LibraryFilters } from "./LibraryFilters";
import { LibraryGrid, type LibraryViewMode } from "./LibraryGrid";
import { CharacterRomSection } from "./CharacterRomSection";
import { useToast } from "@/hooks/useToast";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  getRecentFiles,
  clearRecentFiles,
  type RecentFile,
} from "@/lib/binary-editor/storage/storage";
import { formatRelativeTime } from "@/lib/binary-editor/utils/formatting";
import { MetadataEditModal } from "@/components/binary-editor/modals/MetadataEditModal";
import type { BinaryDocumentMetadata } from "@/lib/binary-editor/types";

/**
 * Props for BinaryEditorLibrary
 */
export interface BinaryEditorLibraryProps {
  /** Callback when document is selected */
  onSelectDocument: (id: string) => void;
  /** Whether to show as modal/sidebar */
  variant?: "full" | "compact";
  /** Close callback for modal */
  onClose?: () => void;
}

/**
 * Recent file item component
 */
interface RecentFileItemProps {
  file: RecentFile;
  onOpen: (id: string) => void;
}

const RecentFileItem = memo(function RecentFileItem({
  file,
  onOpen,
}: RecentFileItemProps) {
  return (
    <button
      onClick={() => onOpen(file.id)}
      className="flex items-center gap-2 px-3 py-2 rounded hover:bg-retro-grid/20 transition-colors text-left w-full"
    >
      <svg
        className="w-4 h-4 text-gray-500 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <span className="text-sm text-gray-300 truncate">{file.name}</span>
      <span className="text-xs text-gray-500 flex-shrink-0">
        {formatRelativeTime(new Date(file.openedAt).getTime())}
      </span>
    </button>
  );
});

/**
 * Empty state component
 */
function EmptyState({ onOpenFile }: { onOpenFile: () => void }) {
  return (
    <div className="text-center py-12">
      <svg
        className="w-16 h-16 mx-auto text-gray-600 mb-4"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
        />
      </svg>
      <h3 className="text-lg font-medium text-white mb-2">No saved documents</h3>
      <p className="text-gray-400 mb-4">
        Open a ROM file to get started
      </p>
      <Button variant="pink" onClick={onOpenFile}>
        Open File
      </Button>
    </div>
  );
}

/**
 * BinaryEditorLibrary Component
 */
export function BinaryEditorLibrary({
  onSelectDocument,
  variant = "full",
  onClose,
}: BinaryEditorLibraryProps) {
  const router = useRouter();
  const { showToast } = useToast();

  // Use the library hook
  const library = useBinaryLibrary();

  // Use the character ROM sync hook
  const characterRomSync = useCharacterRomSync();

  // Local state
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>(() => getRecentFiles());
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteMultipleIds, setDeleteMultipleIds] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [viewMode, setViewMode] = useState<LibraryViewMode>("grid");
  const [editMetadataId, setEditMetadataId] = useState<string | null>(null);
  const [isSavingMetadata, setIsSavingMetadata] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameName, setRenameName] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);

  // Get document name for delete confirmation
  const deleteDocName = useMemo(() => {
    if (!deleteId) return "";
    const doc = library.documents.find((d) => d.metadata.id === deleteId);
    return doc?.metadata.name || "";
  }, [deleteId, library.documents]);

  // Get metadata for editing
  const editMetadata = useMemo(() => {
    if (!editMetadataId) return null;
    const doc = library.documents.find((d) => d.metadata.id === editMetadataId);
    return doc?.metadata || null;
  }, [editMetadataId, library.documents]);

  // Handle open document
  const handleOpen = useCallback(
    (id: string) => {
      onSelectDocument(id);
      router.push(`/tools/binary-rom-editor/edit?id=${id}`);
    },
    [onSelectDocument, router]
  );

  // Handle open character ROM (from Character Editor)
  const handleOpenCharacterRom = useCallback(
    (binaryId: string, characterSetId: string) => {
      // Navigate to edit page with both IDs
      router.push(`/tools/binary-rom-editor/edit?charSetId=${characterSetId}`);
    },
    [router]
  );

  // Handle delete document
  const handleDelete = useCallback(async () => {
    if (!deleteId) return;

    try {
      await library.deleteDocument(deleteId);
      showToast("Document deleted", "success");
    } catch (error) {
      console.error("Failed to delete document:", error);
      showToast("Failed to delete document", "error");
    } finally {
      setDeleteId(null);
    }
  }, [deleteId, library, showToast]);

  // Handle delete multiple documents
  const handleDeleteMultiple = useCallback(async () => {
    if (deleteMultipleIds.length === 0) return;

    try {
      await library.deleteMultiple(deleteMultipleIds);
      showToast(`${deleteMultipleIds.length} document(s) deleted`, "success");
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (error) {
      console.error("Failed to delete documents:", error);
      showToast("Failed to delete documents", "error");
    } finally {
      setDeleteMultipleIds([]);
    }
  }, [deleteMultipleIds, library, showToast]);

  // Handle toggle pin
  const handleTogglePin = useCallback(
    async (id: string) => {
      try {
        await library.togglePinned(id);
      } catch (error) {
        console.error("Failed to toggle pin:", error);
        showToast("Failed to toggle pin", "error");
      }
    },
    [library, showToast]
  );

  // Handle duplicate document
  const handleDuplicate = useCallback(
    async (id: string) => {
      try {
        const doc = await library.getById(id);
        if (doc) {
          const newName = `${doc.name} (Copy)`;
          const newId = await library.saveAs(doc, newName);
          showToast(`Created "${newName}"`, "success");
          // Navigate to the new document
          router.push(`/tools/binary-rom-editor/edit?id=${newId}`);
        }
      } catch (error) {
        console.error("Failed to duplicate document:", error);
        showToast("Failed to duplicate document", "error");
      }
    },
    [library, showToast, router]
  );

  // Handle rename (quick name change)
  const handleRename = useCallback(
    (id: string) => {
      const doc = library.documents.find((d) => d.metadata.id === id);
      if (doc) {
        setRenameId(id);
        setRenameName(doc.metadata.name);
      }
    },
    [library.documents]
  );

  // Confirm rename
  const confirmRename = useCallback(async () => {
    if (!renameId || !renameName.trim()) return;

    try {
      setIsRenaming(true);
      const doc = library.documents.find((d) => d.metadata.id === renameId);
      if (doc) {
        await library.updateMetadata(renameId, {
          ...doc.metadata,
          name: renameName.trim(),
          updatedAt: Date.now(),
        });
        showToast("Document renamed", "success");
      }
    } catch (error) {
      console.error("Failed to rename:", error);
      showToast("Failed to rename document", "error");
    } finally {
      setIsRenaming(false);
      setRenameId(null);
      setRenameName("");
    }
  }, [renameId, renameName, library, showToast]);

  // Handle edit metadata
  const handleEditMetadata = useCallback((id: string) => {
    setEditMetadataId(id);
  }, []);

  // Handle save metadata
  const handleSaveMetadata = useCallback(
    async (updatedMetadata: BinaryDocumentMetadata) => {
      setIsSavingMetadata(true);
      try {
        await library.updateMetadata(updatedMetadata.id, updatedMetadata);
        showToast("Document updated", "success");
        setEditMetadataId(null);
      } catch (error) {
        console.error("Failed to update metadata:", error);
        showToast("Failed to update document", "error");
      } finally {
        setIsSavingMetadata(false);
      }
    },
    [library, showToast]
  );

  // Handle selection
  const handleSelect = useCallback((id: string, selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  // Handle select all
  const handleSelectAll = useCallback(() => {
    const allIds = library.paginatedDocuments.items.map((d) => d.metadata.id);
    setSelectedIds(new Set(allIds));
  }, [library.paginatedDocuments.items]);

  // Handle clear selection
  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  }, []);

  // Handle bulk delete
  const handleBulkDelete = useCallback(() => {
    setDeleteMultipleIds(Array.from(selectedIds));
  }, [selectedIds]);

  // Handle clear recent files
  const handleClearRecent = useCallback(() => {
    clearRecentFiles();
    setRecentFiles([]);
    showToast("Recent files cleared", "success");
  }, [showToast]);

  // Handle open file picker
  const handleOpenFile = useCallback(() => {
    router.push("/tools/binary-rom-editor");
  }, [router]);

  // Handle create new document
  const handleNewDocument = useCallback(() => {
    router.push("/tools/binary-rom-editor/new");
  }, [router]);

  if (library.loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <svg
          className="animate-spin h-8 w-8 text-retro-cyan"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      </div>
    );
  }

  if (variant === "compact") {
    // Compact sidebar view - simplified without filters
    return (
      <div className="flex flex-col h-full bg-retro-navy">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-retro-grid/30">
          <h3 className="text-sm font-medium text-white">Library</h3>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 text-gray-400 hover:text-white transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Search */}
        <div className="px-2 py-2">
          <input
            type="text"
            placeholder="Search..."
            value={library.filters.searchQuery}
            onChange={(e) => library.setSearchQuery(e.target.value)}
            className="w-full bg-retro-dark border border-retro-grid/50 rounded px-2 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
          />
        </div>

        {/* Documents list */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {library.filteredDocuments.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-sm">
              No documents found
            </div>
          ) : (
            library.filteredDocuments.map((doc) => (
              <button
                key={doc.metadata.id}
                onClick={() => handleOpen(doc.metadata.id)}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-retro-grid/20 transition-colors text-left group"
              >
                {doc.metadata.isPinned && (
                  <svg className="w-3 h-3 text-retro-amber flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                  </svg>
                )}
                <svg className="w-4 h-4 text-retro-pink flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7" />
                </svg>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-white truncate">{doc.metadata.name}</div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Recent files */}
        {recentFiles.length > 0 && (
          <div className="border-t border-retro-grid/30">
            <div className="px-3 py-2 flex items-center justify-between">
              <span className="text-xs text-gray-400 uppercase tracking-wider">Recent</span>
              <button
                onClick={handleClearRecent}
                className="text-xs text-gray-500 hover:text-white"
              >
                Clear
              </button>
            </div>
            <div className="px-1 pb-2">
              {recentFiles.slice(0, 5).map((file) => (
                <RecentFileItem key={file.id} file={file} onOpen={handleOpen} />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full page view
  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Your Documents</h2>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          <Button variant="cyan" onClick={handleOpenFile}>
            Open File
          </Button>
          <Button variant="pink" onClick={handleNewDocument}>
            New Document
          </Button>
        </div>
      </div>


      {/* Filters */}
      {library.totalCount > 0 && (
        <LibraryFilters
          searchQuery={library.filters.searchQuery}
          onSearchChange={library.setSearchQuery}
          availableFileSizeRanges={library.availableFileSizeRanges}
          fileSizeFilters={library.filters.fileSizeFilters}
          onFileSizeFilterChange={library.setFileSizeFilters}
          availableOrigins={library.availableOrigins}
          originFilters={library.filters.originFilters}
          onOriginFilterChange={library.setOriginFilters}
          availableTags={library.availableTags}
          tagFilters={library.filters.tagFilters}
          onTagFilterChange={library.setTagFilters}
          isPinnedFilters={library.filters.isPinnedFilters}
          onIsPinnedFilterChange={library.setIsPinnedFilters}
          sortField={library.sortField}
          sortDirection={library.sortDirection}
          onSortFieldChange={library.setSortField}
          onSortDirectionChange={library.setSortDirection}
          pagination={library.paginatedDocuments}
          pageSize={library.pageSize}
          onPageSizeChange={library.setPageSize}
          onPageChange={library.setCurrentPage}
          collapsed={library.filtersCollapsed}
          onCollapsedChange={library.setFiltersCollapsed}
          totalCount={library.totalCount}
          activeFilterCount={library.activeFilterCount}
          onClearFilters={library.clearFilters}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          selectionMode={selectionMode}
          onEnterSelectionMode={() => setSelectionMode(true)}
          selectedCount={selectedIds.size}
          onSelectAll={handleSelectAll}
          onCancelSelection={handleClearSelection}
          onDeleteSelected={handleBulkDelete}
        />
      )}

      {/* Document grid/list */}
      {library.totalCount === 0 ? (
        <EmptyState onOpenFile={handleOpenFile} />
      ) : (
        <LibraryGrid
          documents={library.paginatedDocuments.items}
          viewMode={viewMode}
          loading={library.loading}
          error={library.error}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onSelect={handleSelect}
          onOpen={handleOpen}
          onDelete={setDeleteId}
          onTogglePin={handleTogglePin}
          onDuplicate={handleDuplicate}
          onRename={handleRename}
          onEditMetadata={handleEditMetadata}
        />
      )}

      {/* Character ROM section from Character Editor */}
      {!selectionMode && (
        <CharacterRomSection
          documents={characterRomSync.characterRoms}
          loading={characterRomSync.loading}
          error={characterRomSync.error}
          defaultCollapsed={library.totalCount > 0} // Collapsed if there are binary documents
          onOpen={handleOpenCharacterRom}
          onRetry={characterRomSync.refresh}
        />
      )}

      {/* Recent files section */}
      {recentFiles.length > 0 && !selectionMode && (
        <div className="pt-6 border-t border-retro-grid/30">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-white">Recent Files</h3>
            <button
              onClick={handleClearRecent}
              className="text-sm text-gray-400 hover:text-white transition-colors"
            >
              Clear Recent
            </button>
          </div>
          <div className="space-y-1">
            {recentFiles.map((file) => (
              <RecentFileItem key={file.id} file={file} onOpen={handleOpen} />
            ))}
          </div>
        </div>
      )}

      {/* Delete confirmation dialog (single) */}
      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Document"
        message={`Are you sure you want to delete "${deleteDocName}"? This action cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
        variant="danger"
      />

      {/* Delete confirmation dialog (multiple) */}
      <ConfirmDialog
        isOpen={deleteMultipleIds.length > 0}
        title="Delete Documents"
        message={`Are you sure you want to delete ${deleteMultipleIds.length} document(s)? This action cannot be undone.`}
        confirmLabel="Delete All"
        cancelLabel="Cancel"
        onConfirm={handleDeleteMultiple}
        onCancel={() => setDeleteMultipleIds([])}
        variant="danger"
      />

      {/* Metadata edit modal */}
      <MetadataEditModal
        isOpen={!!editMetadataId}
        onClose={() => setEditMetadataId(null)}
        metadata={editMetadata}
        onSave={handleSaveMetadata}
        isSaving={isSavingMetadata}
      />

      {/* Rename modal */}
      {renameId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => {
              setRenameId(null);
              setRenameName("");
            }}
          />

          {/* Modal */}
          <div className="relative bg-retro-navy border border-retro-grid/50 rounded-lg p-6 w-full max-w-md shadow-xl">
            <h3 className="text-lg font-semibold text-white mb-4">Rename Document</h3>
            <input
              type="text"
              value={renameName}
              onChange={(e) => setRenameName(e.target.value)}
              className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
              placeholder="Enter new name"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && renameName.trim()) {
                  confirmRename();
                } else if (e.key === "Escape") {
                  setRenameId(null);
                  setRenameName("");
                }
              }}
            />

            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => {
                  setRenameId(null);
                  setRenameName("");
                }}
                className="px-4 py-2 text-sm text-gray-400 hover:text-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmRename}
                disabled={!renameName.trim() || isRenaming}
                className="px-4 py-2 text-sm bg-retro-cyan text-retro-dark rounded hover:bg-retro-cyan/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isRenaming ? "Renaming..." : "Rename"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BinaryEditorLibrary;
