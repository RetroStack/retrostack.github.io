"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  LibraryGrid,
  LibraryGridEmptyResults,
  LibraryGridError,
} from "@/tools/character-editor/components/library/LibraryGrid";
import { MetadataEditModal } from "@/tools/character-editor/components/modals/MetadataEditModal";
import {
  LibraryFilters,
  type SortField,
} from "@/tools/character-editor/components/library/LibraryFilters";
import { OnboardingTour } from "@/core/components/OnboardingTour";
import { useCharacterLibrary } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { useToast } from "@/core/components/toast/useToast";
import { CHARACTER_EDITOR_ONBOARDING_STEPS } from "@/tools/character-editor/lib/onboarding/steps";
import { useToolOnboarding } from "@/core/hooks/useToolContext";
import { useOwnerMode } from "@/core/hooks/useOwnerMode";
import { LibraryPageLayout } from "@/core/library/layout/LibraryPageLayout";
import { useLibraryPageState } from "@/core/library/hooks/useLibraryPageState";
import { useLibraryItemActions } from "@/core/library/hooks/useLibraryItemActions";
import { useLibrarySortPagination } from "@/core/library/hooks/useLibrarySortPagination";
import { DeleteConfirmModal, DeleteMultipleConfirmModal } from "@/core/library/components/DeleteConfirmModal";
import { RenameModal } from "@/core/library/components/RenameModal";
import {
  filterAndSortCharacterSets,
  hasActiveFilters as checkActiveFilters,
  getAvailableManufacturers,
  getAvailableSystems,
  getAvailableChips,
  getAvailableLocales,
  getAvailableCharacterCounts,
  getAvailableTags,
  getAvailableSources,
  getAvailableOrigins,
  filterInvalidSystems,
  paginateItems,
  type LibraryFilterState,
  type IsPinnedFilterValue,
  type OriginFilterValue,
} from "@/tools/character-editor/lib/library/filters";
import { duplicateSet, editHref, exportHref } from "@/tools/character-editor/lib/library/setActions";
import { useLibraryAgentTools } from "@/tools/character-editor/views/useLibraryAgentTools";
import {
  CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD,
  CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION,
  CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE,
} from "@/tools/character-editor/lib/storage/keys";

// Default sort settings
const DEFAULT_SORT_FIELD: SortField = "name";

/**
 * Main library view for the Character ROM Editor
 */
export function Page() {
  const router = useRouter();
  const toast = useToast();
  const library = useCharacterLibrary();
  const {
    characterSets,
    loading,
    error,
    storageBackend,
    refresh,
    deleteSet,
    saveAs,
    rename,
    updateMetadata,
    togglePinned,
    availableSizes,
    getById,
    nameExists,
  } = library;

  // Onboarding tour
  const onboarding = useToolOnboarding({
    steps: CHARACTER_EDITOR_ONBOARDING_STEPS,
    enabled: true,
  });

  // Owner mode (hidden feature)
  const { isOwnerMode } = useOwnerMode();

  // Page state (view mode, selection, modals)
  const pageState = useLibraryPageState({ initialViewMode: "grid" });

  // Sort and pagination state with localStorage persistence
  const sortPagination = useLibrarySortPagination<SortField>({
    defaultSortField: DEFAULT_SORT_FIELD,
    storageKeys: {
      sortField: CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD,
      sortDirection: CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION,
      pageSize: CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE,
    },
  });

  // Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [widthFilters, setWidthFilters] = useState<number[]>([]);
  const [heightFilters, setHeightFilters] = useState<number[]>([]);
  const [characterCountFilters, setCharacterCountFilters] = useState<number[]>([]);
  const [manufacturerFilters, setManufacturerFilters] = useState<string[]>([]);
  const [systemFilters, setSystemFilters] = useState<string[]>([]);
  const [chipFilters, setChipFilters] = useState<string[]>([]);
  const [localeFilters, setLocaleFilters] = useState<string[]>([]);
  const [tagFilters, setTagFilters] = useState<string[]>([]);
  const [sourceFilters, setSourceFilters] = useState<string[]>([]);
  const [isPinnedFilters, setIsPinnedFilters] = useState<IsPinnedFilterValue[]>([]);
  const [originFilters, setOriginFilters] = useState<OriginFilterValue[]>([]);

  // Get available filter options from character sets using pure functions
  const availableManufacturers = useMemo(() => getAvailableManufacturers(characterSets), [characterSets]);

  const availableSystems = useMemo(
    () => getAvailableSystems(characterSets, manufacturerFilters),
    [characterSets, manufacturerFilters],
  );

  const availableChips = useMemo(() => getAvailableChips(characterSets), [characterSets]);

  const availableLocales = useMemo(() => getAvailableLocales(characterSets), [characterSets]);

  const availableCharacterCounts = useMemo(() => getAvailableCharacterCounts(characterSets), [characterSets]);

  const availableTags = useMemo(() => getAvailableTags(characterSets), [characterSets]);

  const availableSources = useMemo(() => getAvailableSources(characterSets), [characterSets]);
  const availableOrigins = useMemo(() => getAvailableOrigins(characterSets), [characterSets]);

  // Build filter state object for pure functions
  const filterState: LibraryFilterState = useMemo(
    () => ({
      searchQuery,
      widthFilters,
      heightFilters,
      characterCountFilters,
      manufacturerFilters,
      systemFilters,
      chipFilters,
      localeFilters,
      tagFilters,
      sourceFilters,
      isPinnedFilters,
      originFilters,
    }),
    [
      searchQuery,
      widthFilters,
      heightFilters,
      characterCountFilters,
      manufacturerFilters,
      systemFilters,
      chipFilters,
      localeFilters,
      tagFilters,
      sourceFilters,
      isPinnedFilters,
      originFilters,
    ],
  );

  // Filter and sort character sets using pure function
  const filteredSets = useMemo(
    () => filterAndSortCharacterSets(characterSets, filterState, sortPagination.sortField, sortPagination.sortDirection),
    [characterSets, filterState, sortPagination.sortField, sortPagination.sortDirection],
  );

  // Apply pagination to filtered results
  const paginatedResult = useMemo(
    () => paginateItems(filteredSets, sortPagination.currentPage, sortPagination.pageSize),
    [filteredSets, sortPagination.currentPage, sortPagination.pageSize],
  );

  // Item actions (delete, rename, metadata, toggle pin, selection)
  const itemActions = useLibraryItemActions({
    pageState,
    toast,
    items: characterSets,
    getItemId: (item) => item.metadata.id,
    getItemName: (item) => item.metadata.name,
    isItemLocked: (item) => item.metadata.isLocked === true,
    deleteItem: deleteSet,
    renameItem: rename,
    updateMetadata: (id, metadata) => updateMetadata(id, metadata as Parameters<typeof updateMetadata>[1]),
    togglePinned,
    itemLabel: "character set",
  });

  // Reset to page 1 when filters change
  useEffect(() => {
    sortPagination.resetToFirstPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterState]);

  // Navigation handlers (tool-specific)
  const handleEdit = useCallback(
    (id: string) => {
      router.push(editHref(id));
    },
    [router],
  );

  const handleExport = useCallback(
    (id: string) => {
      router.push(exportHref([id]));
    },
    [router],
  );

  const handleDuplicate = useCallback(
    async (id: string) => {
      try {
        const newId = await duplicateSet({ getById, saveAs, nameExists }, id);
        if (newId) {
          toast.success("Character set duplicated");
          router.push(editHref(newId));
        }
      } catch (e) {
        console.error("Failed to duplicate:", e);
        toast.error("Failed to duplicate character set");
      }
    },
    [getById, saveAs, nameExists, router, toast],
  );

  const handleImport = useCallback(() => {
    router.push("/tools/character-rom-editor/import");
  }, [router]);

  const handleCreate = useCallback(() => {
    router.push("/tools/character-rom-editor/add");
  }, [router]);

  const handleExportSelected = useCallback(() => {
    if (pageState.selectedIds.size === 0) return;

    const ids = Array.from(pageState.selectedIds);
    // Use the export wizard for both single and multiple selections
    router.push(exportHref(ids));
  }, [pageState.selectedIds, router]);

  // Filter handlers (tool-specific due to different filter types)
  const handleSizeFilterChange = useCallback((widths: number[], heights: number[]) => {
    setWidthFilters(widths);
    setHeightFilters(heights);
  }, []);

  const handleManufacturerFilterChange = useCallback(
    (manufacturers: string[]) => {
      setManufacturerFilters(manufacturers);
      // Clear system filters that are no longer valid for the selected manufacturers
      if (manufacturers.length > 0) {
        setSystemFilters((prev) => filterInvalidSystems(prev, characterSets, manufacturers));
      }
    },
    [characterSets],
  );

  const handleSystemFilterChange = useCallback((systems: string[]) => {
    setSystemFilters(systems);
  }, []);

  const handleChipFilterChange = useCallback((chips: string[]) => {
    setChipFilters(chips);
  }, []);

  const handleLocaleFilterChange = useCallback((locales: string[]) => {
    setLocaleFilters(locales);
  }, []);

  const handleCharacterCountFilterChange = useCallback((counts: number[]) => {
    setCharacterCountFilters(counts);
  }, []);

  const handleTagFilterChange = useCallback((tags: string[]) => {
    setTagFilters(tags);
  }, []);

  const handleSourceFilterChange = useCallback((sources: string[]) => {
    setSourceFilters(sources);
  }, []);

  const handleIsPinnedFiltersChange = useCallback((values: IsPinnedFilterValue[]) => {
    setIsPinnedFilters(values);
  }, []);

  const handleOriginFilterChange = useCallback((values: OriginFilterValue[]) => {
    setOriginFilters(values);
  }, []);

  /** Sets every filter at once, as the filter bar's controls would one by one. */
  const applyFilters = useCallback(
    (next: LibraryFilterState) => {
      setSearchQuery(next.searchQuery);
      handleSizeFilterChange(next.widthFilters, next.heightFilters);
      setCharacterCountFilters(next.characterCountFilters);
      setManufacturerFilters(next.manufacturerFilters);
      // Systems no longer offered for the chosen manufacturers drop, as choosing a manufacturer drops them.
      setSystemFilters(next.manufacturerFilters.length > 0 ? filterInvalidSystems(next.systemFilters, characterSets, next.manufacturerFilters) : next.systemFilters);
      setChipFilters(next.chipFilters);
      setLocaleFilters(next.localeFilters);
      setTagFilters(next.tagFilters);
      setSourceFilters(next.sourceFilters);
      setIsPinnedFilters(next.isPinnedFilters);
      setOriginFilters(next.originFilters);
    },
    [handleSizeFilterChange, characterSets],
  );

  const handleClearFilters = useCallback(() => {
    setSearchQuery("");
    setWidthFilters([]);
    setHeightFilters([]);
    setCharacterCountFilters([]);
    setManufacturerFilters([]);
    setSystemFilters([]);
    setChipFilters([]);
    setLocaleFilters([]);
    setTagFilters([]);
    setSourceFilters([]);
    setIsPinnedFilters([]);
    setOriginFilters([]);
  }, []);

  // Select all callback (needs access to paginatedResult)
  const handleSelectAll = useCallback(() => {
    const selectableIds = paginatedResult.items.filter((set) => !set.metadata.isBuiltIn).map((set) => set.metadata.id);
    itemActions.handleSelectAll(selectableIds);
  }, [paginatedResult.items, itemActions]);

  useLibraryAgentTools({
    library,
    filters: filterState,
    applyFilters,
    sortPagination,
    filteredCount: filteredSets.length,
    onScreen: paginatedResult.items,
    setViewMode: pageState.setViewMode,
    push: router.push,
    toast,
  });

  // Use pure function to check if filters are active
  const hasActiveFilters = checkActiveFilters(filterState);

  // Find the set being deleted for confirmation
  const setToDelete = pageState.deleteId ? characterSets.find((s) => s.metadata.id === pageState.deleteId) : null;

  // Find the set for metadata editing
  const setToEditMetadata = pageState.editMetadataId ? characterSets.find((s) => s.metadata.id === pageState.editMetadataId) : null;

  return (
    <LibraryPageLayout
      title="Character ROM Editor"
      description="Design, edit, and export character sets for vintage computer systems"
      onTourStart={onboarding.start}
      showTourButton={onboarding.hasCompleted || onboarding.hasDismissed}
      addButton={{ href: "/tools/character-rom-editor/add" }}
      importButton={{ href: "/tools/character-rom-editor/import" }}
      exportButton={{ href: "/tools/character-rom-editor/export-all" }}
      isOwnerMode={isOwnerMode}
      tourTooltip="Restart onboarding tour"
      addTooltip="Create a new character set from scratch"
      importTooltip="Import from binary, image, font, or code"
      exportTooltip="Export multiple character sets to JSON"
      renderFilters={() => (
        <LibraryFilters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          availableSizes={availableSizes}
          widthFilters={widthFilters}
          heightFilters={heightFilters}
          onSizeFilterChange={handleSizeFilterChange}
          availableCharacterCounts={availableCharacterCounts}
          characterCountFilters={characterCountFilters}
          onCharacterCountFilterChange={handleCharacterCountFilterChange}
          availableManufacturers={availableManufacturers}
          availableSystems={availableSystems}
          manufacturerFilters={manufacturerFilters}
          systemFilters={systemFilters}
          onManufacturerFilterChange={handleManufacturerFilterChange}
          onSystemFilterChange={handleSystemFilterChange}
          availableChips={availableChips}
          chipFilters={chipFilters}
          onChipFilterChange={handleChipFilterChange}
          availableLocales={availableLocales}
          localeFilters={localeFilters}
          onLocaleFilterChange={handleLocaleFilterChange}
          availableTags={availableTags}
          tagFilters={tagFilters}
          onTagFilterChange={handleTagFilterChange}
          availableSources={availableSources}
          sourceFilters={sourceFilters}
          onSourceFilterChange={handleSourceFilterChange}
          isPinnedFilters={isPinnedFilters}
          onIsPinnedFiltersChange={handleIsPinnedFiltersChange}
          availableOrigins={availableOrigins}
          originFilters={originFilters}
          onOriginFilterChange={handleOriginFilterChange}
          sortField={sortPagination.sortField}
          sortDirection={sortPagination.sortDirection}
          onSortFieldChange={sortPagination.setSortField}
          onSortDirectionToggle={sortPagination.toggleSortDirection}
          totalCount={characterSets.length}
          filteredCount={filteredSets.length}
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
              This browser is not providing IndexedDB, so character sets are kept in localStorage. They stay
              on this device but are not moved into the database if it becomes available later.
            </p>
          )}
          {error ? (
            <LibraryGridError error={error} onRetry={refresh} />
          ) : hasActiveFilters && filteredSets.length === 0 ? (
            <LibraryGridEmptyResults onClearFilters={handleClearFilters} />
          ) : (
            <LibraryGrid
              characterSets={paginatedResult.items}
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
              onEditMetadata={itemActions.handleEditMetadata}
              onTogglePinned={itemActions.handleTogglePinned}
              onImport={handleImport}
              onCreate={handleCreate}
            />
          )}
        </>
      )}
      renderModals={() => (
        <>
          {/* Delete confirmation modal */}
          <DeleteConfirmModal
            isOpen={!!pageState.deleteId && !!setToDelete}
            itemName={setToDelete?.metadata.name ?? ""}
            itemLabel="character set"
            onConfirm={itemActions.confirmDelete}
            onCancel={() => pageState.setDeleteId(null)}
          />

          {/* Delete multiple confirmation modal */}
          <DeleteMultipleConfirmModal
            isOpen={pageState.deleteMultipleIds.length > 0}
            count={pageState.deleteMultipleIds.length}
            itemLabel="character set"
            onConfirm={itemActions.confirmDeleteMultiple}
            onCancel={pageState.clearDeleteMultiple}
          />

          {/* Rename modal */}
          <RenameModal
            isOpen={!!pageState.renameId}
            currentName={pageState.renameName}
            itemLabel="Character Set"
            isLoading={pageState.isRenaming}
            onNameChange={pageState.setRenameName}
            onRename={itemActions.confirmRename}
            onClose={pageState.cancelRename}
          />

          {/* Edit metadata modal */}
          {setToEditMetadata && (
            <MetadataEditModal
              isOpen={!!pageState.editMetadataId}
              onClose={() => pageState.setEditMetadataId(null)}
              metadata={setToEditMetadata.metadata}
              onSave={itemActions.handleSaveMetadata}
            />
          )}

          {/* Onboarding tour */}
          <OnboardingTour
            isActive={onboarding.isActive}
            currentStep={onboarding.currentStepData}
            stepIndex={onboarding.currentStep}
            totalSteps={onboarding.totalSteps}
            isFirstStep={onboarding.isFirstStep}
            isLastStep={onboarding.isLastStep}
            onNext={onboarding.next}
            onPrev={onboarding.prev}
            onSkip={onboarding.skip}
          />
        </>
      )}
    />
  );
}
