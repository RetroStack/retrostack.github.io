"use client";

import { couldNotItem } from "@/core/library/lib/messages";
import { downloadProjectFile } from "@/tools/schematics/lib/library/downloadProjectFile";
import { useCallback, useMemo, useState } from "react";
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
import { ProjectFilters } from "@/tools/schematics/components/library/ProjectFilters";
import { ProjectGrid } from "@/tools/schematics/components/library/ProjectGrid";
import { useProjectLibrary } from "@/tools/schematics/hooks/useProjectLibrary";
import { createEmptyProjectFilters, filterAndSortProjects, hasActiveProjectFilters, type ProjectFilterState, type ProjectSortField, PROJECT_SORT_OPTIONS } from "@/tools/schematics/lib/library/filters";
import { SCHEMATICS_IMPORT_PATH, type ProjectListItem, hostedProblemText, IMPORT_HINT } from "@/tools/schematics/lib/library/projectItems";
import { SCHEMATICS_STORAGE_KEY_PAGE_SIZE, SCHEMATICS_STORAGE_KEY_SORT_DIRECTION, SCHEMATICS_STORAGE_KEY_SORT_FIELD } from "@/tools/schematics/lib/storage/keys";
import { useLibraryAgentTools } from "@/tools/schematics/views/useLibraryAgentTools";


/** Alphabetical: the library is a shelf of designs, not a list of work in progress. */
const DEFAULT_SORT_FIELD: ProjectSortField = "name";
/** Every field the library can be sorted by; a stored choice that is none of them is passed over. */
const SORT_FIELDS = PROJECT_SORT_OPTIONS.map((option) => option.value);

/** The project library, the KiCad Viewer's landing page. */
export function Page() {
  const router = useRouter();
  const toast = useToast();
  const { items, loading, error, hostedProblem, togglePinned, rename, remove, projectFile } = useProjectLibrary();
  const pageState = useLibraryPageState({ initialViewMode: "grid" });
  const [filters, setFilters] = useState<ProjectFilterState>(createEmptyProjectFilters);
  const sortPagination = useLibrarySortPagination<ProjectSortField>({
    defaultSortField: DEFAULT_SORT_FIELD,
    sortFields: SORT_FIELDS,
    defaultSortDirection: "asc",
    storageKeys: { sortField: SCHEMATICS_STORAGE_KEY_SORT_FIELD, sortDirection: SCHEMATICS_STORAGE_KEY_SORT_DIRECTION, pageSize: SCHEMATICS_STORAGE_KEY_PAGE_SIZE },
    // A narrowed list can leave the current page empty; it starts at the first one.
    resetOn: filters,
  });

  const filtered = useMemo(
    () => filterAndSortProjects(items, filters, sortPagination.sortField, sortPagination.sortDirection),
    [items, filters, sortPagination.sortField, sortPagination.sortDirection],
  );
  const page = useMemo(() => paginateItems(filtered, sortPagination.currentPage, sortPagination.pageSize), [filtered, sortPagination.currentPage, sortPagination.pageSize]);

  const itemActions = useLibraryItemActions<ProjectListItem, never>({
    pageState,
    toast,
    items,
    getItemId: (item) => item.id,
    getItemName: (item) => item.name,
    isItemLocked: (item) => item.isLocked === true,
    deleteItem: remove,
    renameItem: rename,
    // A project's details come from its design; there is nothing to edit.
    updateMetadata: async () => {},
    togglePinned,
    itemLabel: "project",
  });

  const open = useCallback(
    (id: string) => {
      const item = items.find((candidate) => candidate.id === id);
      if (item) router.push(item.href);
    },
    [items, router],
  );
  // The browser announces a download; only a file that could not be read is said here.
  const download = useCallback(
    (id: string) => {
      const name = items.find((candidate) => candidate.id === id)?.name ?? "the project";
      projectFile(id).then(downloadProjectFile, (caught: unknown) => toast.error(couldNotItem(`download "${name}"`, caught)));
    },
    [items, projectFile, toast],
  );
  // Only imports can be deleted, so only they are selected by Select all.
  const selectAll = useCallback(() => itemActions.handleSelectAll(page.items.filter((item) => !item.isBuiltIn).map((item) => item.id)), [page.items, itemActions]);
  // And only they by a tap: a built-in's id never reaches a selection, and so never a bulk delete.
  const select = useCallback(
    (id: string, selected: boolean) => {
      if (items.find((item) => item.id === id)?.isBuiltIn) return;
      itemActions.handleSelect(id, selected);
    },
    [items, itemActions],
  );
  const clearFilters = useCallback(() => setFilters(createEmptyProjectFilters()), []);
  const toDelete = pageState.deleteId ? items.find((item) => item.id === pageState.deleteId) : undefined;

  useLibraryAgentTools({
    items,
    loading,
    error,
    hostedProblem,
    library: { togglePinned, rename, remove, projectFile },
    filters,
    setFilters,
    sortField: sortPagination.sortField,
    sortDirection: sortPagination.sortDirection,
    setSortField: sortPagination.setSortField,
    setSortDirection: sortPagination.setSortDirection,
    setCurrentPage: sortPagination.setCurrentPage,
    setPageSize: sortPagination.setPageSize,
    setViewMode: pageState.setViewMode,
    visible: page.items,
    totalFiltered: filtered.length,
    push: router.push,
    toast,
  });

  return (
    <LibraryPageLayout
      title="KiCad Viewer"
      description="Schematics and boards side by side, read-only. Click any pin, wire, pad or track to follow its net across both."
      importButton={{ href: SCHEMATICS_IMPORT_PATH }}
      importTooltip={IMPORT_HINT}
      renderFilters={() => (
        <ProjectFilters
          filters={filters}
          onFiltersChange={setFilters}
          onClearFilters={clearFilters}
          sortField={sortPagination.sortField}
          sortDirection={sortPagination.sortDirection}
          onSortFieldChange={sortPagination.setSortField}
          onSortDirectionToggle={sortPagination.toggleSortDirection}
          totalCount={items.length}
          filteredCount={filtered.length}
          pagination={page}
          onPageSizeChange={sortPagination.setPageSize}
          onPageChange={sortPagination.setCurrentPage}
          viewMode={pageState.viewMode}
          onViewModeChange={pageState.setViewMode}
          selectionMode={pageState.selectionMode}
          onEnterSelectionMode={itemActions.handleEnterSelectionMode}
          selectedCount={pageState.selectedIds.size}
          onSelectAll={selectAll}
          onCancelSelection={itemActions.handleCancelSelection}
          onDeleteSelected={itemActions.handleDeleteSelected}
        />
      )}
      renderContent={() => (
        <>
          {hostedProblem && (
            <p role="status" className="mb-4 rounded border border-retro-amber/40 bg-retro-amber/10 px-4 py-3 text-sm text-retro-amber-text">
              {hostedProblemText(hostedProblem)}
            </p>
          )}
          {error ? (
            <LibraryGridErrorBase error={error} onRetry={() => window.location.reload()} />
          ) : hasActiveProjectFilters(filters) && filtered.length === 0 ? (
            <LibraryGridEmptyResultsBase onClearFilters={clearFilters} />
          ) : (
            <ProjectGrid
              projects={page.items}
              viewMode={pageState.viewMode}
              loading={loading && items.length === 0}
              selectionMode={pageState.selectionMode}
              selectedIds={pageState.selectedIds}
              onSelect={select}
              onOpen={open}
              onRename={itemActions.handleRename}
              onDelete={itemActions.handleDelete}
              onTogglePinned={itemActions.handleTogglePinned}
              onDownload={download}
              onImport={() => router.push(SCHEMATICS_IMPORT_PATH)}
            />
          )}
        </>
      )}
      renderModals={() => (
        <>
          <DeleteConfirmModal
            isOpen={!!toDelete}
            itemName={toDelete?.name ?? ""}
            itemLabel="project"
            onConfirm={itemActions.confirmDelete}
            onCancel={() => pageState.setDeleteId(null)}
          />
          <DeleteMultipleConfirmModal
            isOpen={pageState.deleteMultipleIds.length > 0}
            itemNames={items.filter((item) => pageState.deleteMultipleIds.includes(item.id)).map((item) => item.name)}
            itemLabel="project"
            onConfirm={itemActions.confirmDeleteMultiple}
            onCancel={pageState.clearDeleteMultiple}
          />
          <RenameModal
            isOpen={!!pageState.renameId}
            currentName={pageState.renameName}
            itemLabel="Project"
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
