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

import { useState, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/core/components/Button";
import { LibraryFilters } from "@/tools/binary-editor/components/library/LibraryFilters";
import { LibraryGrid, type LibraryViewMode } from "@/tools/binary-editor/components/library/LibraryGrid";
import { useFileDrop } from "@/core/hooks/useFileDrop";
import { useBinaryLibrary } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { useToast } from "@/core/components/toast/useToast";
import { useOwnerMode } from "@/core/hooks/useOwnerMode";
import { useToolOnboarding } from "@/core/hooks/useToolContext";
import { OnboardingTour } from "@/core/components/OnboardingTour";
import { BINARY_EDITOR_ONBOARDING_STEPS } from "@/tools/binary-editor/lib/onboarding/steps";
import { setPendingFile } from "@/core/lib/rom/handoff";
import { MAX_FILE_SIZE, SESSION_TRANSFER_LIMIT } from "@/tools/binary-editor/lib/storage/keys";
import { formatFileSize } from "@/tools/binary-editor/lib/utils/formatting";
import { bytesToBase64, readFileAsBytes } from "@/tools/binary-editor/lib/utils/conversion";
import { MetadataEditModal } from "@/tools/binary-editor/components/modals/MetadataEditModal";
import { ChipIcon } from "@/core/components/icons/UIIcons";
import { UploadFileIcon } from "@/core/components/icons/FileIcons";
import { PlusIcon } from "@/core/components/icons/UIIcons";
import { LibraryPageLayout } from "@/core/library/layout/LibraryPageLayout";
import { useLibraryPageState } from "@/core/library/hooks/useLibraryPageState";
import { useLibraryItemActions } from "@/core/library/hooks/useLibraryItemActions";
import { DeleteConfirmModal, DeleteMultipleConfirmModal } from "@/core/library/components/DeleteConfirmModal";
import { RenameModal } from "@/core/library/components/RenameModal";
import type { BinaryDocumentMetadata } from "@/tools/binary-editor/lib/types";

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
  });

  // File input ref for file selection
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isLoading, setIsLoading] = useState(false);

  // Metadata saving state
  const [isSavingMetadata, setIsSavingMetadata] = useState(false);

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
        toast.error(`File too large. Maximum size is ${formatFileSize(MAX_FILE_SIZE)}.`);
        return;
      }

      setIsLoading(true);

      try {
        const bytes = await readFileAsBytes(file);

        // Store file data in sessionStorage for the editor page to pick up.
        //
        // bytesToBase64 builds the binary string one byte at a time. The
        // previous btoa(String.fromCharCode.apply(null, [...])) spread every
        // byte as a separate argument, which exceeds the engine's argument
        // limit and throws RangeError somewhere above ~120k bytes - so any ROM
        // of 128 KiB or larger failed to open at all.
        setPendingFile(bytesToBase64(bytes), file.name);

        // Navigate to editor
        router.push("/tools/binary-rom-editor/edit");
      } catch (error) {
        console.error("Failed to read file:", error);

        // These were previously indistinguishable, and all of them told the
        // user to "try again" - advice that could never work.
        const isQuota =
          error instanceof DOMException &&
          (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED");

        if (isQuota) {
          toast.error(
            `This ROM is too large to open this way. Try a file under ${formatFileSize(SESSION_TRANSFER_LIMIT)}.`,
          );
        } else {
          toast.error("Failed to read file. Please try again.");
        }
      } finally {
        setIsLoading(false);
      }
    },
    [router, toast],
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
    router.push("/tools/binary-rom-editor/add");
  }, [router]);

  // Handle import
  const handleImport = useCallback(() => {
    router.push("/tools/binary-rom-editor/import");
  }, [router]);

  // Handle export document
  const handleExport = useCallback(
    (id: string) => {
      router.push(`/tools/binary-rom-editor/export?id=${id}`);
    },
    [router],
  );

  // Handle duplicate (works for both binary docs and character ROMs)
  const handleDuplicate = useCallback(
    async (id: string) => {
      try {
        let doc;
        // Check if this is a character ROM (IDs start with 'char-')
        if (id.startsWith("char-")) {
          const charSetId = id.replace("char-", "");
          doc = await library.loadCharacterRom(charSetId);
        } else {
          doc = await library.getById(id);
        }

        if (doc) {
          // Create as a new binary document (not linked to character ROM);
          // saveAs mints the fresh identity and resets provenance.
          const newId = await library.saveAs(doc, `${doc.name} (Copy)`);
          toast.success("Document duplicated");
          router.push(`/tools/binary-rom-editor/edit?id=${newId}`);
        }
      } catch (error) {
        console.error("Failed to duplicate document:", error);
        toast.error("Failed to duplicate document");
      }
    },
    [library, router, toast],
  );

  // Handle open document (including character ROMs)
  const handleOpen = useCallback(
    (id: string) => {
      // Find the document to check if it's a character ROM
      const doc = library.documents.find((d) => d.metadata.id === id);
      if (doc && library.isCharacterRom(doc)) {
        // For character ROMs, pass the original character set ID
        const charSetId = library.getCharacterSetId(doc);
        if (charSetId) {
          router.push(`/tools/binary-rom-editor/edit?charSetId=${charSetId}`);
          return;
        }
      }
      // Regular binary document
      router.push(`/tools/binary-rom-editor/edit?id=${id}`);
    },
    [router, library],
  );

  // Handle open in Character Editor (for character ROMs)
  const handleOpenInCharacterEditor = useCallback(
    (id: string) => {
      const doc = library.documents.find((d) => d.metadata.id === id);
      if (doc && library.isCharacterRom(doc)) {
        const charSetId = library.getCharacterSetId(doc);
        if (charSetId) {
          router.push(`/tools/character-rom-editor/edit?id=${charSetId}`);
        }
      }
    },
    [router, library],
  );

  // Handle save metadata (custom pattern with isSavingMetadata state)
  const handleSaveMetadata = useCallback(
    async (updatedMetadata: BinaryDocumentMetadata) => {
      setIsSavingMetadata(true);
      try {
        await library.updateMetadata(updatedMetadata.id, updatedMetadata);
        toast.success("Document updated");
        pageState.setEditMetadataId(null);
      } catch (error) {
        console.error("Failed to update metadata:", error);
        toast.error("Failed to update document");
      } finally {
        setIsSavingMetadata(false);
      }
    },
    [library, toast, pageState],
  );

  // Select all callback (needs access to paginatedDocuments)
  const handleSelectAll = useCallback(() => {
    const allIds = library.paginatedDocuments.items.map((d) => d.metadata.id);
    itemActions.handleSelectAll(allIds);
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
      exportButton={{ href: "/tools/binary-rom-editor/export-all" }}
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
          {library.totalCount > 0 ? (
            <div className="mb-8">
              <LibraryGrid
                documents={library.paginatedDocuments.items}
                viewMode={viewMode}
                loading={library.loading}
                error={library.error}
                selectionMode={pageState.selectionMode}
                selectedIds={pageState.selectedIds}
                onSelect={itemActions.handleSelect}
                onOpen={handleOpen}
                onExport={handleExport}
                onDelete={itemActions.handleDelete}
                onDuplicate={handleDuplicate}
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
              {!library.loading && !library.error && library.filteredDocuments.length === 0 && (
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
          {/* Delete confirmation dialog (single) */}
          <DeleteConfirmModal
            isOpen={!!pageState.deleteId}
            itemName={deleteDocName}
            itemLabel="document"
            onConfirm={itemActions.confirmDelete}
            onCancel={() => pageState.setDeleteId(null)}
          />

          {/* Delete confirmation dialog (multiple) */}
          <DeleteMultipleConfirmModal
            isOpen={pageState.deleteMultipleIds.length > 0}
            count={pageState.deleteMultipleIds.length}
            itemLabel="document"
            onConfirm={itemActions.confirmDeleteMultiple}
            onCancel={pageState.clearDeleteMultiple}
          />

          {/* Rename modal */}
          <RenameModal
            isOpen={!!pageState.renameId}
            currentName={pageState.renameName}
            itemLabel="Document"
            isLoading={pageState.isRenaming}
            onNameChange={pageState.setRenameName}
            onRename={itemActions.confirmRename}
            onClose={pageState.cancelRename}
          />

          {/* Metadata edit modal */}
          <MetadataEditModal
            isOpen={!!pageState.editMetadataId}
            onClose={() => pageState.setEditMetadataId(null)}
            metadata={editMetadata}
            onSave={handleSaveMetadata}
            isSaving={isSavingMetadata}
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
