/**
 * Binary ROM Editor - Library Page
 *
 * Main landing page for the Binary ROM Editor, providing a library-first
 * experience similar to the Character ROM Editor. Features:
 * - Full-page library view with PageLayout
 * - Filter, sort, and paginate binary documents
 * - Character ROM integration (view character sets from Character Editor)
 * - File drop zone for quick import
 * - Recent files tracking
 *
 * @module app/tools/binary-rom-editor/BinaryEditorLibraryPage
 */
"use client";

import { couldNot } from "@/core/lib/storage/storageErrors";
import { useState, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/core/components/Button";
import { LibraryFilters } from "@/tools/binary-editor/components/library/LibraryFilters";
import { LibraryGrid, type LibraryViewMode } from "@/tools/binary-editor/components/library/LibraryGrid";
import { useFileDrop } from "@/core/hooks/useFileDrop";
import { useBinaryLibrary } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { isCharacterRomDocument } from "@/tools/binary-editor/lib/integration/characterRomAdapter";
import { useToast } from "@/core/components/toast/useToast";
import { useOwnerMode } from "@/core/hooks/useOwnerMode";
import { useToolOnboarding } from "@/core/hooks/useToolContext";
import { OnboardingTour } from "@/core/components/OnboardingTour";
import { BINARY_EDITOR_ONBOARDING_STEPS } from "@/tools/binary-editor/lib/onboarding/steps";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";
import { fileTooLargeMessage, formatFileSize } from "@/core/lib/utils/formatting";
import { bytesForEditor, undecodedFileMessage } from "@/tools/binary-editor/lib/import/openFile";
import { readFileAsBytes } from "@/tools/binary-editor/lib/utils/conversion";
import {
  characterEditorHref,
  duplicateDocument,
  editorHref,
  exportHref,
  BINARY_EDITOR_PATH,
  COMPARE_PATH,
  editHref,
  LibrarySaveError,
  openFileInEditor,
  saveFailureMessage,
} from "@/tools/binary-editor/lib/library/documentActions";
import { MetadataEditModal } from "@/tools/binary-editor/components/modals/MetadataEditModal";
import { PlusIcon } from "@/core/components/icons/ActionIcons";
import { ChipIcon } from "@/core/components/icons/TechIcons";
import { UploadFileIcon } from "@/core/components/icons/FileIcons";
import { LibraryPageLayout } from "@/core/library/layout/LibraryPageLayout";
import { useLibraryPageState } from "@/core/library/hooks/useLibraryPageState";
import { useLibraryItemActions } from "@/core/library/hooks/useLibraryItemActions";
import { LibraryStandardModals } from "@/core/library/components/LibraryStandardModals";
import { StorageFallbackNotice } from "@/core/library/components/StorageFallbackNotice";
import type { BinaryDocumentMetadata } from "@/tools/binary-editor/lib/types";
import { useLibraryAgentTools } from "@/tools/binary-editor/views/useLibraryAgentTools";
import { DETAILS_SAVED } from "@/tools/binary-editor/lib/messages";
import { createLogger } from "@/core/lib/log";
import { Tooltip } from "@/core/components/Tooltip";
import { CompareIcon } from "@/core/components/icons/ViewIcons";
import { useRecentDocuments } from "@/tools/binary-editor/hooks/useRecentDocuments";
import Link from "next/link";

const log = createLogger("binary-editor");

/**
 * Main library page for the Binary ROM Editor
 */
export function Page() {
  const router = useRouter();
  const toast = useToast();
  const { isOwnerMode } = useOwnerMode();

  // Library hook - includes character ROMs in unified view
  const library = useBinaryLibrary();

  // Onboarding tour
  const onboarding = useToolOnboarding({
    steps: BINARY_EDITOR_ONBOARDING_STEPS,
  });

  // Page state (view mode, selection, modals)
  const pageState = useLibraryPageState({ initialViewMode: "grid" });

  // The documents the editor wrote down as opened, of those the library still holds.
  const recent = useRecentDocuments(library.documents);

  useLibraryAgentTools({ library, recent, setViewMode: pageState.setViewMode, push: router.push, toast });

  // Wrapper function for rename (Binary Editor uses updateMetadata for rename)
  const renameDocument = useCallback(
    async (id: string, name: string) => {
      const doc = library.documents.find((d) => d.metadata.id === id);
      if (doc) {
        await library.updateMetadata(id, {
          ...doc.metadata,
          name,
          updatedAt: Date.now(),
        });
      }
    },
    [library],
  );

  // Item actions (delete, rename, metadata, toggle pin, selection)
  const itemActions = useLibraryItemActions<typeof library.documents[0], BinaryDocumentMetadata>({
    pageState,
    toast,
    items: library.documents,
    getItemId: (item) => item.metadata.id,
    getItemName: (item) => item.metadata.name,
    deleteItem: library.deleteDocument,
    deleteMultiple: library.deleteMultiple,
    renameItem: renameDocument,
    updateMetadata: library.updateMetadata,
    togglePinned: library.togglePinned,
    itemLabel: "document",
    // Works for both binary docs and character ROMs
    duplicateItem: (id) => duplicateDocument(library, id),
    onDuplicated: (newId) => router.push(editHref(newId)),
    // Character sets listed as ROMs cannot be selected, so "all" does not count them.
    isSelectable: (doc) => !isCharacterRomDocument(doc),
    isItemPinned: (item) => item.metadata.isPinned === true,
    messages: { metadataSaved: DETAILS_SAVED, metadataAction: (name) => `update "${name}"` },
  });

  // File input ref for file selection
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isLoading, setIsLoading] = useState(false);

  // Get document name for delete confirmation
  const deleteDocName = useMemo(() => {
    if (!pageState.deleteId) return "";
    const doc = library.documents.find((d) => d.metadata.id === pageState.deleteId);
    return doc?.metadata.name || "";
  }, [pageState.deleteId, library.documents]);

  // Get metadata for editing
  const editMetadata = useMemo(() => {
    if (!pageState.editMetadataId) return null;
    const doc = library.documents.find((d) => d.metadata.id === pageState.editMetadataId);
    return doc?.metadata || null;
  }, [pageState.editMetadataId, library.documents]);

  // Handle file selection
  const handleFileSelect = useCallback(
    async (file: File) => {
      // Validate file size
      if (file.size > MAX_FILE_SIZE) {
        toast.error(fileTooLargeMessage(MAX_FILE_SIZE));
        return;
      }

      setIsLoading(true);

      try {
        // An Intel HEX or S-record file is opened as the bytes it describes.
        const { bytes, addresses } = bytesForEditor(await readFileAsBytes(file), file.name);

        // Staged in the session for the editor to pick up, or saved to the library when it is too large for that.
        const { href } = await openFileInEditor(bytes, file.name, addresses, library.save);
        router.push(href);
      } catch (error) {
        if (error instanceof LibrarySaveError) {
          log.error(`file "${file.name}" could not be added to the library:`, error.cause);
          toast.error(saveFailureMessage(error.cause));
        } else {
          log.error(`file "${file.name}" could not be read:`, error);
          // It said "try again" whatever had happened: advice that could never work.
          toast.error(undecodedFileMessage(error) ?? couldNot("read the file", error));
        }
      } finally {
        setIsLoading(false);
      }
    },
    [router, toast, library.save],
  );

  // Drag and drop onto the whole page surface
  const handleDroppedFiles = useCallback((files: FileList) => handleFileSelect(files[0]), [handleFileSelect]);
  const { isDragging, dropHandlers } = useFileDrop({ onFiles: handleDroppedFiles });

  // Handle file input change
  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        handleFileSelect(file);
      }
      // Reset input to allow selecting same file again
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    },
    [handleFileSelect],
  );

  // Handle open file click
  const handleOpenFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // Handle create new document
  const handleCreate = useCallback(() => {
    router.push(`${BINARY_EDITOR_PATH}/add`);
  }, [router]);

  // Handle import
  const handleImport = useCallback(() => {
    router.push(`${BINARY_EDITOR_PATH}/import`);
  }, [router]);

  // Handle export document
  const handleExport = useCallback(
    (id: string) => {
      router.push(exportHref(id));
    },
    [router],
  );

  // Handle open document (including character ROMs)
  const handleOpen = useCallback(
    (id: string) => {
      const doc = library.documents.find((d) => d.metadata.id === id);
      router.push(doc ? editorHref(library, doc) : editHref(id));
    },
    [router, library],
  );

  // Handle open in Character Editor (for character ROMs)
  const handleOpenInCharacterEditor = useCallback(
    (id: string) => {
      const doc = library.documents.find((d) => d.metadata.id === id);
      const href = doc && characterEditorHref(library, doc);
      if (href) router.push(href);
    },
    [router, library],
  );

  // Select all callback (needs access to paginatedDocuments)
  const handleSelectAll = useCallback(() => {
    itemActions.handleSelectVisible(library.paginatedDocuments.items);
  }, [library.paginatedDocuments.items, itemActions]);

  // Cast viewMode for the filters (they use a different type)
  const viewMode = pageState.viewMode as LibraryViewMode;

  // Render drag overlay
  const renderDragOverlay = useCallback(() => (
    <div className="fixed inset-0 z-50 bg-retro-dark/90 flex items-center justify-center">
      <div className="text-center">
        <UploadFileIcon className="w-16 h-16 mx-auto text-retro-cyan mb-4" />
        <p className="text-xl text-retro-cyan">Drop file to open</p>
        <p className="text-sm text-gray-400 mt-2">Maximum file size: {formatFileSize(MAX_FILE_SIZE)}</p>
      </div>
    </div>
  ), []);

  // Render empty state
  // Still being read. The library comes in two passes, the documents and then the
  // character ROMs once their storage has loaded, so with no documents it is not
  // known to be empty until the second is in.
  const libraryPending = library.loading || (library.totalCount === 0 && !library.characterRomsLoaded);

  const renderEmptyState = () => (
    <div className="mb-8">
      <div
        className={`
          max-w-2xl mx-auto p-8 lg:p-12 rounded-lg border-2 border-dashed
          transition-all duration-200 text-center
          ${isDragging ? "border-retro-cyan bg-retro-cyan/10" : "border-retro-grid/50 hover:border-retro-grid"}
          ${isLoading ? "opacity-50 pointer-events-none" : ""}
        `}
      >
        <div className="mb-6">
          <ChipIcon className={`w-16 h-16 mx-auto ${isDragging ? "text-retro-cyan" : "text-retro-pink"}`} />
        </div>

        <h2 className="text-xl font-semibold text-white mb-2">
          {isDragging ? "Drop file here" : "Open a ROM file to get started"}
        </h2>
        <p className="text-gray-400 mb-6">Drag and drop a file here, or use the buttons above</p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button variant="pink" size="lg" onClick={handleOpenFile} disabled={isLoading}>
            <UploadFileIcon className="w-5 h-5 mr-2" />
            Open File
          </Button>
          <Button variant="ghost" size="lg" onClick={handleCreate} disabled={isLoading}>
            <PlusIcon className="w-5 h-5 mr-2" />
            Create Empty
          </Button>
        </div>

        <p className="text-xs text-gray-400 mt-6">Maximum file size: {formatFileSize(MAX_FILE_SIZE)}</p>
      </div>
    </div>
  );

  return (
    <LibraryPageLayout
      title="Binary ROM Editor"
      description="View and edit ROM files with hex editing, pattern search, and checksum verification"
      onTourStart={onboarding.start}
      showTourButton={true}
      addButton={{ onClick: handleCreate }}
      importButton={{ onClick: handleImport }}
      exportButton={{ href: `${BINARY_EDITOR_PATH}/export-all` }}
      headerExtra={
        <Tooltip content="Compare two ROM files, byte by byte" position="bottom">
          <Button href={COMPARE_PATH} variant="violet" aria-label="Compare">
            <CompareIcon className="w-4 h-4 min-[1120px]:mr-1.5" />
            <span className="hidden min-[1120px]:inline">Compare</span>
          </Button>
        </Tooltip>
      }
      isOwnerMode={isOwnerMode}
      tourTooltip="Take a tour of the Binary ROM Editor"
      addTooltip="Create a new empty document"
      importTooltip="Import from Intel HEX, S-Record, or other formats"
      exportTooltip="Export all documents (owner mode)"
      dragDropConfig={{
        ...dropHandlers,
        isDragging,
        renderDragOverlay,
      }}
      renderFilters={() => (
        <>
          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileInputChange}
            accept=".bin,.rom,.chr,.fnt,.dat,.hex,.img,.prg,.nes,.sfc,.smc,.gb,.gbc,.gba,.n64,.z64,.v64,.md,.smd,.gen,.gg,.sms,.pce,.a26,.a78,.lnx,.jag,.cdi,.nds,.3ds,.cia,.xci,.nsp,.wad,.dol,.gcm,.iso,.wbfs,.cso,.pbp,.chd,.srec,.s19,.s28,.s37,.ihex"
            className="hidden"
          />

          {library.totalCount > 0 ? (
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
              dateRangeFilters={library.filters.dateRangeFilters}
              onDateRangeFilterChange={library.setDateRangeFilters}
              availableManufacturers={library.availableManufacturers}
              manufacturerFilters={library.filters.manufacturerFilters}
              onManufacturerFilterChange={library.setManufacturerFilters}
              availableSystems={library.availableSystems}
              systemFilters={library.filters.systemFilters}
              onSystemFilterChange={library.setSystemFilters}
              availableChips={library.availableChips}
              chipFilters={library.filters.chipFilters}
              onChipFilterChange={library.setChipFilters}
              availableLocales={library.availableLocales}
              localeFilters={library.filters.localeFilters}
              onLocaleFilterChange={library.setLocaleFilters}
              availableSources={library.availableSources}
              sourceFilters={library.filters.sourceFilters}
              onSourceFilterChange={library.setSourceFilters}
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
              onViewModeChange={pageState.setViewMode}
              selectionMode={pageState.selectionMode}
              onEnterSelectionMode={itemActions.handleEnterSelectionMode}
              selectedCount={pageState.selectedIds.size}
              onSelectAll={handleSelectAll}
              onCancelSelection={itemActions.handleCancelSelection}
              onDeleteSelected={itemActions.handleDeleteSelected}
            />
          ) : null}
        </>
      )}
      renderContent={() => (
        <>
          {/* The editor opens files of up to 16 MB, which localStorage has no room for. */}
          <StorageFallbackNotice
            backend={library.storageBackend}
            itemsLabel="documents"
            note="localStorage holds about 5 MB in all, so a large file may not be saved."
          />
          {recent.recent.length > 0 && (
            <section aria-label="Recently opened" className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-gray-400">Recently opened:</span>
              {recent.recent.map((doc) => (
                <Link
                  key={doc.metadata.id}
                  href={editorHref(library, doc)}
                  className="max-w-[16rem] truncate rounded border border-retro-grid/40 bg-retro-navy/40 px-2 py-0.5 text-retro-cyan hover:border-retro-cyan/60 hover:text-retro-pink transition-colors"
                >
                  {doc.metadata.name}
                </Link>
              ))}
              <button type="button" onClick={() => void recent.clear()} className="text-xs text-gray-400 hover:text-white transition-colors">
                Clear
              </button>
            </section>
          )}
          {/* The grid draws the placeholders while the library is read and the reason,
              with Try again, when it could not be. The invitation to get started is
              for a library that was read and holds nothing: it showed for both. */}
          {library.totalCount > 0 || libraryPending || library.error ? (
            <div className="mb-8">
              <LibraryGrid
                documents={library.paginatedDocuments.items}
                viewMode={viewMode}
                loading={libraryPending}
                error={library.error}
                selectionMode={pageState.selectionMode}
                selectedIds={pageState.selectedIds}
                onSelect={itemActions.handleSelect}
                onOpen={handleOpen}
                onExport={handleExport}
                onDelete={itemActions.handleDelete}
                onDuplicate={itemActions.handleDuplicate}
                onRename={itemActions.handleRename}
                onEditMetadata={itemActions.handleEditMetadata}
                onTogglePin={itemActions.handleTogglePinned}
                onOpenInCharacterEditor={handleOpenInCharacterEditor}
                onOpenFile={handleOpenFile}
                onCreate={handleCreate}
                onRetry={library.refresh}
                showEmptyCard={false}
              />

              {/*
                A search that matches nothing.

                The grid is told not to draw an empty card, and the page's own
                empty state only renders when the library is empty — so a filter
                that matched nothing left a blank region under a filter bar still
                reporting the unfiltered total. Nothing said the search was the
                reason, or offered a way back.
              */}
              {!libraryPending && !library.error && library.filteredDocuments.length === 0 && (
                <div className="text-center py-16">
                  <p className="text-gray-400 mb-1">No documents match your filters.</p>
                  {/* The filter bar above already carries a Clear filters
                      button, so this says how many are being hidden rather than
                      offering a second copy of the same control. */}
                  <p className="text-sm text-gray-500">
                    {library.totalCount === 1
                      ? "1 document in the library."
                      : `${library.totalCount} documents in the library.`}
                  </p>
                </div>
              )}
            </div>
          ) : (
            renderEmptyState()
          )}
        </>
      )}
      renderModals={() => (
        <>
          {/* Delete (one, and the selection) and Rename */}
          <LibraryStandardModals
            pageState={pageState}
            actions={itemActions}
            itemLabel="document"
            itemTitle="Document"
            deleteItemName={deleteDocName}
            deleteMultipleNames={library.documents.filter((doc) => pageState.deleteMultipleIds.includes(doc.metadata.id)).map((doc) => doc.metadata.name)}
          />

          {/* Metadata edit modal */}
          <MetadataEditModal
            isOpen={!!pageState.editMetadataId}
            onClose={() => pageState.setEditMetadataId(null)}
            metadata={editMetadata}
            onSave={itemActions.handleSaveMetadata}
            isSaving={itemActions.isSavingMetadata}
          />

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
