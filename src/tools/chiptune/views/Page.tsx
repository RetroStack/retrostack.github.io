"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useToast } from "@/core/components/toast/useToast";
import { paginateItems } from "@/core/lib/pagination/paginationUtils";
import { LibraryStandardModals } from "@/core/library/components/LibraryStandardModals";
import { LibraryGridEmptyResultsBase, LibraryGridErrorBase } from "@/core/library/components/LibraryGridBase";
import { StorageFallbackNotice } from "@/core/library/components/StorageFallbackNotice";
import { useLibraryItemActions } from "@/core/library/hooks/useLibraryItemActions";
import { useLibraryPageState } from "@/core/library/hooks/useLibraryPageState";
import { useLibrarySortPagination } from "@/core/library/hooks/useLibrarySortPagination";
import { LibraryPageLayout } from "@/core/library/layout/LibraryPageLayout";
import { SongFilters } from "@/tools/chiptune/components/library/SongFilters";
import { SongDetailsModal } from "@/tools/chiptune/components/library/SongDetailsModal";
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
  SONG_SORT_OPTIONS,
} from "@/tools/chiptune/lib/library/filters";
import {
  CHIPTUNE_STORAGE_KEY_PAGE_SIZE,
  CHIPTUNE_STORAGE_KEY_SORT_DIRECTION,
  CHIPTUNE_STORAGE_KEY_SORT_FIELD,
} from "@/tools/chiptune/lib/storage/keys";
import { SONG_DETAILS_SAVED } from "@/tools/chiptune/lib/messages";
import { CHIPTUNE_BASE_PATH, editHref } from "@/tools/chiptune/lib/toolConfig";
import type { SongMetadata } from "@/tools/chiptune/lib/types";
import { useLibraryAgentTools } from "@/tools/chiptune/views/useLibraryAgentTools";

/** Most recently touched first — a song library is a work-in-progress list. */
const DEFAULT_SORT_FIELD: SongSortField = "updatedAt";
/** Every field the library can be sorted by; a stored choice that is none of them is passed over. */
const SORT_FIELDS = SONG_SORT_OPTIONS.map((option) => option.value);

/**
 * The song library — the tool's landing page.
 */
export function Page() {
  const router = useRouter();
  const toast = useToast();
  const { songs, loading, error, storageBackend, refresh, getById, saveAs, deleteSong, deleteMany, rename, updateMetadata, togglePinned } =
    useChiptuneLibrary();

  const pageState = useLibraryPageState({ initialViewMode: "grid" });

  const [filters, setFilters] = useState<SongFilterState>(createEmptySongFilters);

  const sortPagination = useLibrarySortPagination<SongSortField>({
    defaultSortField: DEFAULT_SORT_FIELD,
    sortFields: SORT_FIELDS,
    defaultSortDirection: "desc",
    storageKeys: {
      sortField: CHIPTUNE_STORAGE_KEY_SORT_FIELD,
      sortDirection: CHIPTUNE_STORAGE_KEY_SORT_DIRECTION,
      pageSize: CHIPTUNE_STORAGE_KEY_PAGE_SIZE,
    },
    // A narrowed list can leave the current page empty; it starts at the first one.
    resetOn: filters,
  });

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
    isItemPinned: (song) => song.isPinned === true,
    deleteItem: deleteSong,
    // Several at once: deleted together, and the library read once afterwards.
    deleteMultiple: deleteMany,
    renameItem: rename,
    updateMetadata,
    togglePinned,
    itemLabel: "song",
    messages: { metadataSaved: SONG_DETAILS_SAVED, metadataAction: (name) => `update "${name}"` },
    duplicateItem: async (id) => {
      const song = await getById(id);
      return song ? saveAs(song, `${song.metadata.name} (Copy)`) : null;
    },
    onDuplicated: (newId) => router.push(editHref(newId)),
    isSelectable: (song) => !song.isBuiltIn,
  });

  const handleEdit = useCallback(
    (id: string) => {
      router.push(editHref(id));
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

  const handleExportSelected = useCallback(() => {
    if (pageState.selectedIds.size === 0) return;
    router.push(`${CHIPTUNE_BASE_PATH}/export/?id=${Array.from(pageState.selectedIds).join(",")}`);
  }, [pageState.selectedIds, router]);

  const handleSelectAll = useCallback(() => {
    itemActions.handleSelectVisible(paginatedResult.items);
  }, [paginatedResult.items, itemActions]);

  const handleClearFilters = useCallback(() => setFilters(createEmptySongFilters()), []);

  useLibraryAgentTools({
    songs,
    loading,
    error,
    storageBackend,
    library: { getById, saveAs, rename, updateMetadata, togglePinned, deleteMany, refresh },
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
          <StorageFallbackNotice backend={storageBackend} itemsLabel="songs" />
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
              onDuplicate={itemActions.handleDuplicate}
              onRename={itemActions.handleRename}
              onEditMetadata={itemActions.handleEditMetadata}
              onTogglePinned={itemActions.handleTogglePinned}
              onCreate={handleCreate}
              onImport={handleImport}
            />
          )}
        </>
      )}
      renderModals={() => (
        <>
          <LibraryStandardModals
            pageState={pageState}
            actions={itemActions}
            itemLabel="song"
            itemTitle="Song"
            deleteItemName={songToDelete?.name ?? null}
            deleteMultipleNames={songs.filter((song) => pageState.deleteMultipleIds.includes(song.id)).map((song) => song.name)}
          />
          <SongDetailsModal
            isOpen={pageState.editMetadataId !== null}
            onClose={() => pageState.setEditMetadataId(null)}
            song={songs.find((song) => song.id === pageState.editMetadataId) ?? null}
            onSave={itemActions.handleSaveMetadata}
            isSaving={itemActions.isSavingMetadata}
          />
        </>
      )}
    />
  );
}
