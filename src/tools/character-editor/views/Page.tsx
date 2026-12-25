"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { LibraryGridEmptyResultsBase, LibraryGridErrorBase } from "@/core/library/components/LibraryGridBase";
import { LibraryGrid } from "@/tools/character-editor/components/library/LibraryGrid";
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
import { LibraryStandardModals } from "@/core/library/components/LibraryStandardModals";
import { StorageFallbackNotice } from "@/core/library/components/StorageFallbackNotice";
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
  createEmptyFilterState,
  SORT_FIELDS,
} from "@/tools/character-editor/lib/library/filters";
import { duplicateSet, editHref, exportHref, CHARACTER_EDITOR_PATH } from "@/tools/character-editor/lib/library/setActions";
import { useLibraryAgentTools } from "@/tools/character-editor/views/useLibraryAgentTools";
import {
  CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD,
  CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION,
  CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE,
} from "@/tools/character-editor/lib/storage/keys";
import { useLibraryFilterState } from "@/core/library/hooks/useLibraryFilterState";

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

  // Filter state: the one object the filter functions take
  const { filters: filterState, setField, setFields, setManufacturers, clear: handleClearFilters } = useLibraryFilterState(createEmptyFilterState);

  // Sort and pagination state with localStorage persistence. New filters start the list at its first page.
  const sortPagination = useLibrarySortPagination<SortField>({
    defaultSortField: DEFAULT_SORT_FIELD,
    sortFields: SORT_FIELDS,
    storageKeys: {
      sortField: CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD,
      sortDirection: CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION,
      pageSize: CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE,
    },
    resetOn: filterState,
  });
  const {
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
  } = filterState;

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
    isItemPinned: (item) => item.metadata.isPinned === true,
    deleteItem: deleteSet,
    renameItem: rename,
    updateMetadata: (id, metadata) => updateMetadata(id, metadata as Parameters<typeof updateMetadata>[1]),
    togglePinned,
    itemLabel: "character set",
    duplicateItem: (id) => duplicateSet({ getById, saveAs, nameExists }, id),
    onDuplicated: (newId) => router.push(editHref(newId)),
    isSelectable: (set) => !set.metadata.isBuiltIn,
  });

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

  const handleImport = useCallback(() => {
    router.push(`${CHARACTER_EDITOR_PATH}/import`);
  }, [router]);

  const handleCreate = useCallback(() => {
    router.push(`${CHARACTER_EDITOR_PATH}/add`);
  }, [router]);

  const handleExportSelected = useCallback(() => {
    if (pageState.selectedIds.size === 0) return;

    const ids = Array.from(pageState.selectedIds);
    // Use the export wizard for both single and multiple selections
    router.push(exportHref(ids));
  }, [pageState.selectedIds, router]);

  // Filter handlers (tool-specific due to different filter types)
  const handleSearchChange = useCallback((query: string) => setField("searchQuery", query), [setField]);

  const handleSizeFilterChange = useCallback((widths: number[], heights: number[]) => setFields({ widthFilters: widths, heightFilters: heights }), [setFields]);

  const handleManufacturerFilterChange = useCallback(
    // Systems the chosen manufacturers do not make are no longer offered, and are dropped from the ones chosen
    (manufacturers: string[]) => setManufacturers(manufacturers, (systems) => filterInvalidSystems(systems, characterSets, manufacturers)),
    [setManufacturers, characterSets],
  );

  const handleSystemFilterChange = useCallback((systems: string[]) => setField("systemFilters", systems), [setField]);
  const handleChipFilterChange = useCallback((chips: string[]) => setField("chipFilters", chips), [setField]);
  const handleLocaleFilterChange = useCallback((locales: string[]) => setField("localeFilters", locales), [setField]);
  const handleCharacterCountFilterChange = useCallback((counts: number[]) => setField("characterCountFilters", counts), [setField]);
  const handleTagFilterChange = useCallback((tags: string[]) => setField("tagFilters", tags), [setField]);
  const handleSourceFilterChange = useCallback((sources: string[]) => setField("sourceFilters", sources), [setField]);
  const handleIsPinnedFiltersChange = useCallback((values: IsPinnedFilterValue[]) => setField("isPinnedFilters", values), [setField]);
  const handleOriginFilterChange = useCallback((values: OriginFilterValue[]) => setField("originFilters", values), [setField]);

  /** Sets every filter at once, as the filter bar's controls would one by one. */
  const applyFilters = useCallback(
    (next: LibraryFilterState) =>
      setFields({
        ...next,
        // Systems no longer offered for the chosen manufacturers drop, as choosing a manufacturer drops them.
        systemFilters: next.manufacturerFilters.length > 0 ? filterInvalidSystems(next.systemFilters, characterSets, next.manufacturerFilters) : next.systemFilters,
      }),
    [setFields, characterSets],
  );

  // Select all callback (needs access to paginatedResult)
  const handleSelectAll = useCallback(() => {
    itemActions.handleSelectVisible(paginatedResult.items);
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
      addButton={{ href: `${CHARACTER_EDITOR_PATH}/add` }}
      importButton={{ href: `${CHARACTER_EDITOR_PATH}/import` }}
      exportButton={{ href: `${CHARACTER_EDITOR_PATH}/export-all` }}
      isOwnerMode={isOwnerMode}
      tourTooltip="Restart onboarding tour"
      addTooltip="Create a new character set from scratch"
      importTooltip="Import from binary, image, font, or code"
      exportTooltip="Export multiple character sets to JSON"
      renderFilters={() => (
        <LibraryFilters
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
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
          <StorageFallbackNotice backend={storageBackend} itemsLabel="character sets" />
          {error ? (
            <LibraryGridErrorBase error={error} onRetry={refresh} />
          ) : hasActiveFilters && filteredSets.length === 0 ? (
            <LibraryGridEmptyResultsBase onClearFilters={handleClearFilters} />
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
              onDuplicate={itemActions.handleDuplicate}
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
          {/* Delete (one, and the selection) and Rename */}
          <LibraryStandardModals
            pageState={pageState}
            actions={itemActions}
            itemLabel="character set"
            itemTitle="Character Set"
            deleteItemName={setToDelete?.metadata.name ?? null}
            deleteMultipleNames={characterSets.filter((set) => pageState.deleteMultipleIds.includes(set.metadata.id)).map((set) => set.metadata.name)}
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
