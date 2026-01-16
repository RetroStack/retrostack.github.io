/**
 * Binary ROM Editor - Library Page
 *
 * Main landing page for the Binary ROM Editor, providing a library-first
 * experience similar to the Character ROM Editor. Features:
 * - Full-page library view with Header/Footer/Container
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
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { NeonText } from "@/components/effects/NeonText";
import { Tooltip } from "@/components/ui/Tooltip";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LibraryFilters } from "@/components/binary-editor/library/LibraryFilters";
import { LibraryGrid, type LibraryViewMode } from "@/components/binary-editor/library/LibraryGrid";
import { useBinaryLibrary } from "@/hooks/binary-editor/useBinaryLibrary";
import { useToast } from "@/hooks/useToast";
import { useOwnerMode } from "@/hooks/useOwnerMode";
import { useOnboarding } from "@/hooks/useOnboarding";
import { OnboardingTour } from "@/components/character-editor/help/OnboardingTour";
import { BINARY_EDITOR_ONBOARDING_STEPS } from "@/lib/binary-editor/onboarding/steps";
import { BINARY_EDITOR_STORAGE_KEY_ONBOARDING, MAX_FILE_SIZE } from "@/lib/binary-editor/storage/keys";
import { formatFileSize } from "@/lib/binary-editor/utils/formatting";
import { readFileAsBytes } from "@/lib/binary-editor/utils/conversion";
import { MetadataEditModal } from "@/components/binary-editor/modals/MetadataEditModal";

/**
 * Main library page for the Binary ROM Editor
 */
export function BinaryEditorLibraryPage() {
  const router = useRouter();
  const toast = useToast();
  const { isOwnerMode } = useOwnerMode();

  // Library hook - includes character ROMs in unified view
  const library = useBinaryLibrary();

  // Onboarding tour
  const onboarding = useOnboarding({
    steps: BINARY_EDITOR_ONBOARDING_STEPS,
    storageKey: BINARY_EDITOR_STORAGE_KEY_ONBOARDING,
  });

  // File input ref for file selection
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Drag and drop state
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // View mode state
  const [viewMode, setViewMode] = useState<LibraryViewMode>("grid");

  // Selection mode state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Delete confirmation state
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteMultipleIds, setDeleteMultipleIds] = useState<string[]>([]);

  // Rename state
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameName, setRenameName] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);

  // Edit metadata state
  const [editMetadataId, setEditMetadataId] = useState<string | null>(null);
  const [isSavingMetadata, setIsSavingMetadata] = useState(false);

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

        // Store file data in sessionStorage for the editor page to pick up
        const base64 = btoa(String.fromCharCode.apply(null, Array.from(bytes)));
        sessionStorage.setItem("binary-editor-pending-file", base64);
        sessionStorage.setItem("binary-editor-pending-filename", file.name);

        // Navigate to editor
        router.push("/tools/binary-rom-editor/edit");
      } catch (error) {
        console.error("Failed to read file:", error);
        toast.error("Failed to read file. Please try again.");
      } finally {
        setIsLoading(false);
      }
    },
    [router, toast]
  );

  // Handle drag events
  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const file = e.dataTransfer.files[0];
      if (file) {
        handleFileSelect(file);
      }
    },
    [handleFileSelect]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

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
    [handleFileSelect]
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
    [router]
  );

  // Handle delete document
  const handleDelete = useCallback(async () => {
    if (!deleteId) return;

    try {
      await library.deleteDocument(deleteId);
      toast.success("Document deleted");
    } catch (error) {
      console.error("Failed to delete document:", error);
      toast.error("Failed to delete document");
    } finally {
      setDeleteId(null);
    }
  }, [deleteId, library, toast]);

  // Handle delete multiple documents
  const handleDeleteMultiple = useCallback(async () => {
    if (deleteMultipleIds.length === 0) return;

    try {
      await library.deleteMultiple(deleteMultipleIds);
      toast.success(`${deleteMultipleIds.length} document(s) deleted`);
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (error) {
      console.error("Failed to delete documents:", error);
      toast.error("Failed to delete documents");
    } finally {
      setDeleteMultipleIds([]);
    }
  }, [deleteMultipleIds, library, toast]);

  // Handle toggle pin
  const handleTogglePin = useCallback(
    async (id: string) => {
      try {
        await library.togglePinned(id);
      } catch (error) {
        console.error("Failed to toggle pin:", error);
        toast.error("Failed to toggle pin");
      }
    },
    [library, toast]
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
          // Create as a new binary document (not linked to character ROM)
          const duplicatedDoc = {
            ...doc,
            id: crypto.randomUUID(),
            name: `${doc.name} (Copy)`,
            metadata: {
              ...doc.metadata,
              id: crypto.randomUUID(),
              name: `${doc.metadata.name} (Copy)`,
              origin: "created" as const,
              linkedCharacterSetId: undefined,
              characterEditorId: undefined,
              isBuiltIn: false,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            },
          };
          const newId = await library.save(duplicatedDoc);
          toast.success("Document duplicated");
          router.push(`/tools/binary-rom-editor/edit?id=${newId}`);
        }
      } catch (error) {
        console.error("Failed to duplicate document:", error);
        toast.error("Failed to duplicate document");
      }
    },
    [library, router, toast]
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
    [router, library]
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
    [router, library]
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
        toast.success("Document renamed");
      }
    } catch (error) {
      console.error("Failed to rename:", error);
      toast.error("Failed to rename document");
    } finally {
      setIsRenaming(false);
      setRenameId(null);
      setRenameName("");
    }
  }, [renameId, renameName, library, toast]);

  // Handle edit metadata
  const handleEditMetadata = useCallback((id: string) => {
    setEditMetadataId(id);
  }, []);

  // Handle save metadata
  const handleSaveMetadata = useCallback(
    async (updatedMetadata: import("@/lib/binary-editor/types").BinaryDocumentMetadata) => {
      setIsSavingMetadata(true);
      try {
        await library.updateMetadata(updatedMetadata.id, updatedMetadata);
        toast.success("Document updated");
        setEditMetadataId(null);
      } catch (error) {
        console.error("Failed to update metadata:", error);
        toast.error("Failed to update document");
      } finally {
        setIsSavingMetadata(false);
      }
    },
    [library, toast]
  );

  // Selection handlers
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

  const handleSelectAll = useCallback(() => {
    const allIds = library.paginatedDocuments.items.map((d) => d.metadata.id);
    setSelectedIds(new Set(allIds));
  }, [library.paginatedDocuments.items]);

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  }, []);

  const handleBulkDelete = useCallback(() => {
    setDeleteMultipleIds(Array.from(selectedIds));
  }, [selectedIds]);

  return (
    <div
      className="min-h-screen flex flex-col safe-top"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      <Header />

      <main className="flex-1 bg-retro-dark pt-24 pb-12">
        <Container>
          {/* Page header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <Link
                href="/tools"
                className="text-xs text-gray-500 hover:text-retro-cyan transition-colors mb-2 inline-flex items-center gap-1"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back to Tools
              </Link>
              <h1 className="text-2xl sm:text-3xl font-display">
                <NeonText color="cyan">Binary ROM Editor</NeonText>
              </h1>
              <p className="text-sm text-gray-400 mt-2">
                View and edit ROM files with hex editing, pattern search, and checksum verification
              </p>
            </div>

            <div className="flex gap-2">
              {/* Tour button - subtle gray style matching character editor */}
              <Tooltip content="Take a tour of the Binary ROM Editor" position="bottom">
                <button
                  onClick={onboarding.start}
                  className="text-xs text-gray-500 hover:text-retro-cyan transition-colors flex items-center mr-2"
                >
                  <svg className="w-4 h-4 min-[1120px]:mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span className="hidden min-[1120px]:inline">Tour</span>
                </button>
              </Tooltip>
              <Tooltip content="Create a new empty document" position="bottom">
                <Button variant="pink" onClick={handleCreate}>
                  <svg className="w-4 h-4 min-[1120px]:mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span className="hidden min-[1120px]:inline">Add ROM</span>
                </Button>
              </Tooltip>
              <Tooltip content="Import from Intel HEX, S-Record, or other formats" position="bottom">
                <Button variant="cyan" onClick={handleImport}>
                  <svg className="w-4 h-4 min-[1120px]:mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                  <span className="hidden min-[1120px]:inline">Import ROM</span>
                </Button>
              </Tooltip>
              {isOwnerMode && (
                <Tooltip content="Export all documents (owner mode)" position="bottom">
                  <Button href="/tools/binary-rom-editor/export-all" variant="amber">
                    <svg className="w-4 h-4 min-[1120px]:mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                      />
                    </svg>
                    <span className="hidden min-[1120px]:inline">Export All</span>
                  </Button>
                </Tooltip>
              )}
            </div>
          </div>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileInputChange}
            accept=".bin,.rom,.chr,.fnt,.dat,.hex,.img,.prg,.nes,.sfc,.smc,.gb,.gbc,.gba,.n64,.z64,.v64,.md,.smd,.gen,.gg,.sms,.pce,.a26,.a78,.lnx,.jag,.cdi,.nds,.3ds,.cia,.xci,.nsp,.wad,.dol,.gcm,.iso,.wbfs,.cso,.pbp,.chd,.srec,.s19,.s28,.s37,.ihex"
            className="hidden"
          />

          {/* Drag overlay */}
          {isDragging && (
            <div className="fixed inset-0 z-50 bg-retro-dark/90 flex items-center justify-center">
              <div className="text-center">
                <svg className="w-16 h-16 mx-auto text-retro-cyan mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                  />
                </svg>
                <p className="text-xl text-retro-cyan">Drop file to open</p>
                <p className="text-sm text-gray-400 mt-2">Maximum file size: {formatFileSize(MAX_FILE_SIZE)}</p>
              </div>
            </div>
          )}

          {/* Library content */}
          {library.totalCount > 0 ? (
            <>
              {/* Filters */}
              <div className="mb-6">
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
                  onViewModeChange={setViewMode}
                  selectionMode={selectionMode}
                  onEnterSelectionMode={() => setSelectionMode(true)}
                  selectedCount={selectedIds.size}
                  onSelectAll={handleSelectAll}
                  onCancelSelection={handleClearSelection}
                  onDeleteSelected={handleBulkDelete}
                />
              </div>

              {/* Document grid */}
              <div className="mb-8">
                <LibraryGrid
                  documents={library.paginatedDocuments.items}
                  viewMode={viewMode}
                  loading={library.loading}
                  error={library.error}
                  selectionMode={selectionMode}
                  selectedIds={selectedIds}
                  onSelect={handleSelect}
                  onOpen={handleOpen}
                  onExport={handleExport}
                  onDelete={setDeleteId}
                  onDuplicate={handleDuplicate}
                  onRename={handleRename}
                  onEditMetadata={handleEditMetadata}
                  onTogglePin={handleTogglePin}
                  onOpenInCharacterEditor={handleOpenInCharacterEditor}
                  onClearFilters={library.clearFilters}
                  onOpenFile={handleOpenFile}
                  onCreate={handleCreate}
                  onRetry={library.refresh}
                  showEmptyCard={false}
                />
              </div>
            </>
          ) : (
            /* Empty state - show drop zone */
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
                  <svg
                    className={`w-16 h-16 mx-auto ${isDragging ? "text-retro-cyan" : "text-retro-pink"}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"
                    />
                  </svg>
                </div>

                <h2 className="text-xl font-semibold text-white mb-2">
                  {isDragging ? "Drop file here" : "Open a ROM file to get started"}
                </h2>
                <p className="text-gray-400 mb-6">Drag and drop a file here, or use the buttons above</p>

                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Button variant="pink" size="lg" onClick={handleOpenFile} disabled={isLoading}>
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                      />
                    </svg>
                    Open File
                  </Button>
                  <Button variant="ghost" size="lg" onClick={handleCreate} disabled={isLoading}>
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Create Empty
                  </Button>
                </div>

                <p className="text-xs text-gray-500 mt-6">Maximum file size: {formatFileSize(MAX_FILE_SIZE)}</p>
              </div>
            </div>
          )}

        </Container>
      </main>

      <Footer />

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
    </div>
  );
}
