"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useToast } from "@/core/components/toast/useToast";
import { paginateItems } from "@/core/lib/pagination/paginationUtils";
import { DeleteConfirmModal, DeleteMultipleConfirmModal } from "@/core/library/components/DeleteConfirmModal";
import { LibraryGridEmptyResultsBase, LibraryGridErrorBase } from "@/core/library/components/LibraryGridBase";
import { RenameModal } from "@/core/library/components/RenameModal";
import { useLibraryItemActions } from "@/core/library/hooks/useLibraryItemActions";
import { useLibraryPageState } from "@/core/library/hooks/useLibraryPageState";
import { useLibrarySortPagination } from "@/core/library/hooks/useLibrarySortPagination";
import { LibraryPageLayout } from "@/core/library/layout/LibraryPageLayout";
import { SongFilters } from "@/tools/chiptune/components/library/SongFilters";
import { SongGrid } from "@/tools/chiptune/components/library/SongGrid";
import { useChiptuneLibrary } from "@/tools/chiptune/hooks/useChiptuneLibrary";
import {
  createEmptySongFilters,
  filterAndSortSongs,
  getAvailableAuthors,
  getAvailableChipOptions,
  getAvailableTags,
  hasActiveSongFilters,
  type SongFilterState,
  type SongSortField,
} from "@/tools/chiptune/lib/library/filters";
import {
  CHIPTUNE_STORAGE_KEY_PAGE_SIZE,
  CHIPTUNE_STORAGE_KEY_SORT_DIRECTION,
  CHIPTUNE_STORAGE_KEY_SORT_FIELD,
} from "@/tools/chiptune/lib/storage/keys";
import { CHIPTUNE_BASE_PATH, CHIPTUNE_EDIT_PATH } from "@/tools/chiptune/lib/toolConfig";
import type { SongMetadata } from "@/tools/chiptune/lib/types";
import { useLibraryAgentTools } from "@/tools/chiptune/views/useLibraryAgentTools";

/** Most recently touched first — a song library is a work-in-progress list. */
const DEFAULT_SORT_FIELD: SongSortField = "updatedAt";

/**
 * The song library — the tool's landing page.
 */
export function Page() {
  const router = useRouter();
  const toast = useToast();
  const { songs, loading, error, storageBackend, refresh, getById, saveAs, deleteSong, rename, updateMetadata, togglePinned } =
    useChiptuneLibrary();

  const pageState = useLibraryPageState({ initialViewMode: "grid" });

  const sortPagination = useLibrarySortPagination<SongSortField>({
    defaultSortField: DEFAULT_SORT_FIELD,
    defaultSortDirection: "desc",
    storageKeys: {
      sortField: CHIPTUNE_STORAGE_KEY_SORT_FIELD,
      sortDirection: CHIPTUNE_STORAGE_KEY_SORT_DIRECTION,
      pageSize: CHIPTUNE_STORAGE_KEY_PAGE_SIZE,
    },
  });

  const [filters, setFilters] = useState<SongFilterState>(createEmptySongFilters);

  const availableChips = useMemo(() => getAvailableChipOptions(songs), [songs]);
  const availableTags = useMemo(() => getAvailableTags(songs), [songs]);
  const availableAuthors = useMemo(() => getAvailableAuthors(songs), [songs]);

  const filteredSongs = useMemo(
    () => filterAndSortSongs(songs, filters, sortPagination.sortField, sortPagination.sortDirection),
    [songs, filters, sortPagination.sortField, sortPagination.sortDirection],
  );

  const paginatedResult = useMemo(
    () => paginateItems(filteredSongs, sortPagination.currentPage, sortPagination.pageSize),
    [filteredSongs, sortPagination.currentPage, sortPagination.pageSize],
  );

  const itemActions = useLibraryItemActions<(typeof songs)[number], Partial<SongMetadata>>({
    pageState,
    toast,
    items: songs,
    getItemId: (song) => song.id,
    getItemName: (song) => song.name,
    deleteItem: deleteSong,
    renameItem: rename,
    updateMetadata,
    togglePinned,
    itemLabel: "song",
  });

  // A narrowed list can leave the current page empty; go back to the first one.
  useEffect(() => {
    sortPagination.resetToFirstPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const handleEdit = useCallback(
    (id: string) => {
      router.push(`${CHIPTUNE_EDIT_PATH}/?id=${id}`);
    },
    [router],
  );

  const handleExport = useCallback(
    (id: string) => {
      router.push(`${CHIPTUNE_BASE_PATH}/export/?id=${id}`);
    },
    [router],
  );

  const handleCreate = useCallback(() => {
    router.push(`${CHIPTUNE_BASE_PATH}/new/`);
  }, [router]);

  const handleImport = useCallback(() => {
    router.push(`${CHIPTUNE_BASE_PATH}/import/`);
  }, [router]);

  const handleDuplicate = useCallback(
    async (id: string) => {
      try {
        const song = await getById(id);
        if (!song) return;
        const newId = await saveAs(song, `${song.metadata.name} (Copy)`);
        toast.success("Song duplicated");
        router.push(`${CHIPTUNE_EDIT_PATH}/?id=${newId}`);
      } catch (caught) {
        console.error("Failed to duplicate song:", caught);
        toast.error("Failed to duplicate song");
      }
    },
    [getById, saveAs, router, toast],
  );

  const handleExportSelected = useCallback(() => {
    if (pageState.selectedIds.size === 0) return;
    router.push(`${CHIPTUNE_BASE_PATH}/export/?id=${Array.from(pageState.selectedIds).join(",")}`);
  }, [pageState.selectedIds, router]);

  const handleSelectAll = useCallback(() => {
    itemActions.handleSelectAll(paginatedResult.items.filter((song) => !song.isBuiltIn).map((song) => song.id));
  }, [paginatedResult.items, itemActions]);

  const handleClearFilters = useCallback(() => setFilters(createEmptySongFilters()), []);

  useLibraryAgentTools({
    songs,
    loading,
    error,
    storageBackend,
    library: { getById, saveAs, rename, togglePinned, deleteSong, refresh },
    filters,
    setFilters,
    sortField: sortPagination.sortField,
    sortDirection: sortPagination.sortDirection,
    setSortField: sortPagination.setSortField,
    setSortDirection: sortPagination.setSortDirection,
    setCurrentPage: sortPagination.setCurrentPage,
    setPageSize: sortPagination.setPageSize,
    setViewMode: pageState.setViewMode,
    visible: paginatedResult.items,
    totalFiltered: filteredSongs.length,
    push: router.push,
    toast,
  });

  const songToDelete = pageState.deleteId ? songs.find((song) => song.id === pageState.deleteId) : null;
  const filtersActive = hasActiveSongFilters(filters);

  return (
    <LibraryPageLayout
      title="Chiptune Studio"
      description="Compose 8-bit music with the AY-3-8910 and SID sound chips, then export it as audio"
      addButton={{ href: `${CHIPTUNE_BASE_PATH}/new/` }}
      importButton={{ href: `${CHIPTUNE_BASE_PATH}/import/` }}
      addTooltip="Start a new song"
      importTooltip="Import a song file"
      renderFilters={() => (
        <SongFilters
          filters={filters}
          onFiltersChange={setFilters}
          onClearFilters={handleClearFilters}
          availableChips={availableChips}
          availableTags={availableTags}
          availableAuthors={availableAuthors}
          sortField={sortPagination.sortField}
          sortDirection={sortPagination.sortDirection}
          onSortFieldChange={sortPagination.setSortField}
          onSortDirectionToggle={sortPagination.toggleSortDirection}
          totalCount={songs.length}
          filteredCount={filteredSongs.length}
          pagination={paginatedResult}
          onPageSizeChange={sortPagination.setPageSize}
          onPageChange={sortPagination.setCurrentPage}
          viewMode={pageState.viewMode}
          onViewModeChange={pageState.setViewMode}
          selectionMode={pageState.selectionMode}
          onEnterSelectionMode={itemActions.handleEnterSelectionMode}
          selectedCount={pageState.selectedIds.size}
          onSelectAll={handleSelectAll}
          onCancelSelection={itemActions.handleCancelSelection}
          onDeleteSelected={itemActions.handleDeleteSelected}
          onExportSelected={handleExportSelected}
        />
      )}
      renderContent={() => (
        <>
          {storageBackend === "localstorage" && (
            <p
              role="status"
              className="mb-4 rounded border border-retro-amber/40 bg-retro-amber/10 px-4 py-3 text-sm text-retro-amber-text"
            >
              This browser is not providing IndexedDB, so songs are kept in localStorage. They stay on this device but
              are not moved into the database if it becomes available later.
            </p>
          )}
          {error ? (
            <LibraryGridErrorBase error={error} onRetry={refresh} />
          ) : filtersActive && filteredSongs.length === 0 ? (
            <LibraryGridEmptyResultsBase onClearFilters={handleClearFilters} />
          ) : (
            <SongGrid
              songs={paginatedResult.items}
              viewMode={pageState.viewMode}
              loading={loading}
              selectionMode={pageState.selectionMode}
              selectedIds={pageState.selectedIds}
              onSelect={itemActions.handleSelect}
              onEdit={handleEdit}
              onExport={handleExport}
              onDelete={itemActions.handleDelete}
              onDuplicate={handleDuplicate}
              onRename={itemActions.handleRename}
              onTogglePinned={itemActions.handleTogglePinned}
              onCreate={handleCreate}
              onImport={handleImport}
            />
          )}
        </>
      )}
      renderModals={() => (
        <>
          <DeleteConfirmModal
            isOpen={!!pageState.deleteId && !!songToDelete}
            itemName={songToDelete?.name ?? ""}
            itemLabel="song"
            onConfirm={itemActions.confirmDelete}
            onCancel={() => pageState.setDeleteId(null)}
          />

          <DeleteMultipleConfirmModal
            isOpen={pageState.deleteMultipleIds.length > 0}
            count={pageState.deleteMultipleIds.length}
            itemLabel="song"
            onConfirm={itemActions.confirmDeleteMultiple}
            onCancel={pageState.clearDeleteMultiple}
          />

          <RenameModal
            isOpen={!!pageState.renameId}
            currentName={pageState.renameName}
            itemLabel="Song"
            isLoading={pageState.isRenaming}
            onNameChange={pageState.setRenameName}
            onRename={itemActions.confirmRename}
            onClose={pageState.cancelRename}
          />
        </>
      )}
    />
  );
}
