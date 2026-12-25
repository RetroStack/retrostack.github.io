"use client";

/**
 * Export All: the library's documents, chosen by hand or by the filters,
 * saved as stored in one JSON file. The owner's Export button on the library
 * leads here.
 *
 * @module tools/binary-editor/views/export-all/Page
 */

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/core/components/Button";
import { CheckmarkIcon } from "@/core/components/icons/StatusIcons";
import { useToast } from "@/core/components/toast/useToast";
import { LibraryGridEmptyResultsBase, LibraryGridErrorBase } from "@/core/library/components/LibraryGridBase";
import { downloadText } from "@/core/lib/downloadFile";
import { createLogger } from "@/core/lib/log";
import { couldNot } from "@/core/lib/storage/storageErrors";
import { formatFileSize } from "@/core/lib/utils/formatting";
import { PageLayout } from "@/layout/PageLayout";
import { LibraryFilters } from "@/tools/binary-editor/components/library/LibraryFilters";
import { useBinaryLibrary } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { exportAllFile, exportedDocumentsMessage } from "@/tools/binary-editor/lib/export/exportAll";
import { BINARY_EDITOR_PATH } from "@/tools/binary-editor/lib/library/documentActions";
import { BACK_TO_LIBRARY } from "@/tools/binary-editor/lib/messages";
import type { SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { useExportAllAgentTools } from "@/tools/binary-editor/views/export-all/useExportAllAgentTools";

const log = createLogger("binary-editor");

export function Page() {
  // The tool's own documents: a character ROM is the Character ROM Editor's, and is exported from there.
  const library = useBinaryLibrary({ includeCharacterRoms: false });
  const { showToast } = useToast();
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());

  useExportAllAgentTools({ library, showToast, push: router.push });

  const shown = library.filteredDocuments;
  // In the library's order, whatever order they were picked in.
  const selected = useMemo(() => library.documents.filter((doc) => selectedIds.has(doc.metadata.id)), [library.documents, selectedIds]);
  const selectedBytes = selected.reduce((total, doc) => total + doc.metadata.fileSize, 0);

  const toggle = useCallback((id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);
  const idsOf = (documents: SerializedBinaryDocument[]) => documents.map((doc) => doc.metadata.id);

  const handleExport = () => {
    try {
      const { json, filename } = exportAllFile(selected);
      downloadText(json, filename, "application/json");
      showToast(exportedDocumentsMessage(selected.length), "success");
    } catch (error) {
      log.error("the documents could not be exported:", error);
      showToast(couldNot("export the documents", error), "error");
    }
  };

  const layout = (content: ReactNode) => (
    <PageLayout
      title="Export All Documents"
      titleColor="amber"
      description="Choose the documents to save in one JSON file, as the library stores them."
      backUrl={BINARY_EDITOR_PATH}
      backText={BACK_TO_LIBRARY}
    >
      {content}
    </PageLayout>
  );

  if (library.error) return layout(<LibraryGridErrorBase error={library.error} onRetry={library.refresh} />);

  if (library.loading) {
    return layout(
      <div className="flex flex-col gap-2" aria-busy="true">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="h-14 bg-retro-navy/30 rounded-lg animate-pulse" />
        ))}
      </div>,
    );
  }

  if (library.totalCount === 0) return layout(<p className="py-12 text-center text-sm text-gray-400">The library holds no documents to export.</p>);

  return layout(
    <>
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
        collapsed={library.filtersCollapsed}
        onCollapsedChange={library.setFiltersCollapsed}
        totalCount={library.totalCount}
        activeFilterCount={library.activeFilterCount}
        onClearFilters={library.clearFilters}
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 py-3 px-4 bg-retro-navy/30 rounded-lg border border-retro-grid/30">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-gray-400" role="status">
            <span className="text-retro-cyan font-medium">{selected.length}</span> selected
            {selected.length > 0 && ` (${formatFileSize(selectedBytes)} of data)`}
          </span>
          <Button variant="cyan" size="sm" onClick={() => setSelectedIds(new Set(idsOf(shown)))}>
            Select All
          </Button>
          <Button variant="violet" size="sm" title="Add the documents the filters show to the selection" onClick={() => setSelectedIds(new Set([...selectedIds, ...idsOf(shown)]))}>
            Add Filtered
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
            Clear Selection
          </Button>
        </div>
        <Button variant="amber" onClick={handleExport} disabled={selected.length === 0}>
          {selected.length > 0 ? `Export (${selected.length})` : "Export"}
        </Button>
      </div>

      <div className="mt-6 flex flex-col gap-2">
        {shown.length === 0 ? (
          <LibraryGridEmptyResultsBase onClearFilters={library.clearFilters} />
        ) : (
          shown.map((doc) => <DocumentRow key={doc.metadata.id} document={doc} selected={selectedIds.has(doc.metadata.id)} onToggle={toggle} />)
        )}
      </div>
    </>,
  );
}

/** A document as a row to tick. */
function DocumentRow({ document, selected, onToggle }: { document: SerializedBinaryDocument; selected: boolean; onToggle: (id: string) => void }) {
  const { metadata } = document;
  const maker = [metadata.manufacturer, metadata.system].filter(Boolean).join(" ");
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={() => onToggle(metadata.id)}
      className={`w-full p-3 rounded-lg border text-left transition-colors flex items-center gap-4 ${
        selected ? "border-retro-cyan bg-retro-cyan/10" : "border-retro-grid/30 bg-retro-navy/30 hover:border-retro-grid/50"
      }`}
    >
      <span
        aria-hidden="true"
        className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${selected ? "border-retro-cyan bg-retro-cyan" : "border-gray-500"}`}
      >
        {selected && <CheckmarkIcon className="w-3 h-3 text-retro-dark" />}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium text-gray-200 truncate">{metadata.name}</span>
        <span className="block text-xs text-gray-400 truncate">
          {metadata.fileName} - {formatFileSize(metadata.fileSize)}
          {maker && ` - ${maker}`}
          {metadata.isBuiltIn && " - Built-in"}
        </span>
      </span>
    </button>
  );
}
