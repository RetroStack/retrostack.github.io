/**
 * The Binary ROM Editor's documents as an agent's calls see them, from every
 * page that lists them: the library, and Export All. Listing reads the same
 * filter and sort functions the pages render with.
 *
 * @module tools/binary-editor/lib/agent/library
 */

import { describeEntityDetails, listPage, pinnedFiltersFrom } from "@/core/agent/lib/library";
import { resolveByIdOrName } from "@/core/agent/lib/lookup";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { UseBinaryLibraryResult } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import {
  createEmptyFilterState,
  filterAndSortDocuments,
  type DateRangeFilter,
  type FileSizeRange,
  type LibraryFilterState,
  type SortDirection,
  type SortField,
} from "@/tools/binary-editor/lib/library/filters";
import type { DocumentOrigin, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

export interface QueryInput {
  clearFilters?: boolean;
  search?: string;
  origin?: string[];
  fileSize?: string[];
  updated?: string[];
  tags?: string[];
  manufacturers?: string[];
  systems?: string[];
  chips?: string[];
  locales?: string[];
  sources?: string[];
  pinned?: string;
}

/** The page's filters with the query's fields applied; fields left out keep the page's. */
export function applyQuery(current: LibraryFilterState, query: QueryInput): LibraryFilterState {
  const filters = query.clearFilters ? createEmptyFilterState() : current;
  return {
    ...filters,
    searchQuery: query.search ?? filters.searchQuery,
    originFilters: (query.origin as DocumentOrigin[] | undefined) ?? filters.originFilters,
    fileSizeFilters: (query.fileSize as FileSizeRange[] | undefined) ?? filters.fileSizeFilters,
    dateRangeFilters: (query.updated as DateRangeFilter[] | undefined) ?? filters.dateRangeFilters,
    tagFilters: query.tags ?? filters.tagFilters,
    manufacturerFilters: query.manufacturers ?? filters.manufacturerFilters,
    systemFilters: query.systems ?? filters.systemFilters,
    chipFilters: query.chips ?? filters.chipFilters,
    localeFilters: query.locales ?? filters.localeFilters,
    sourceFilters: query.sources ?? filters.sourceFilters,
    isPinnedFilters: pinnedFiltersFrom(query.pinned, filters.isPinnedFilters),
  };
}

/** A document as list and view calls return it. */
export function describeDocument(library: Pick<UseBinaryLibraryResult, "isCharacterRom">, doc: SerializedBinaryDocument) {
  const { metadata } = doc;
  return {
    id: metadata.id,
    name: metadata.name,
    fileName: metadata.fileName,
    size: metadata.fileSize,
    origin: metadata.origin,
    ...(library.isCharacterRom(doc) && { characterRom: true }),
    ...(metadata.isBuiltIn && { builtIn: true }),
    pinned: metadata.isPinned === true,
    ...describeEntityDetails(metadata),
    updated: new Date(metadata.updatedAt).toISOString(),
  };
}

/** The library's documents; `unavailable` when the library could not be read. */
export function libraryDocuments(library: Pick<UseBinaryLibraryResult, "error" | "documents">): SerializedBinaryDocument[] {
  if (library.error) throw new AgentToolError("unavailable", `The library could not be read: ${library.error}`);
  return library.documents;
}

/** A document by its id, or by its exact name when one document has it. */
export function findDocument(documents: readonly SerializedBinaryDocument[], ref: string): SerializedBinaryDocument {
  return resolveByIdOrName(documents, ref, { id: (doc) => doc.metadata.id, name: (doc) => doc.metadata.name, one: "document", many: "documents", listTool: "binrom_list_documents" });
}

/** What `binrom_list_documents` returns: the page's filters and sort, with the call's applied over them. */
export function listDocuments(
  library: UseBinaryLibraryResult,
  input: QueryInput & { sort?: string; direction?: string; filterValues?: boolean; recent?: boolean; offset?: number; limit?: number },
  /** The documents opened lately, most recent first, on a page that shows them. */
  recent?: readonly SerializedBinaryDocument[],
) {
  const docs = libraryDocuments(library);
  if (input.recent && !recent) throw new AgentToolError("conflict", "Only the library page keeps the documents opened lately.");
  // The strip's order is when each was opened: the filters and the sort are the grid's.
  const matched = input.recent
    ? [...recent!]
    : filterAndSortDocuments(
        docs,
        applyQuery(library.filters, input),
        (input.sort as SortField | undefined) ?? library.sortField,
        (input.direction as SortDirection | undefined) ?? library.sortDirection,
      );
  const { items, ...counts } = listPage(docs, matched, input, (doc) => describeDocument(library, doc));
  return {
    ...counts,
    storage: library.storageBackend,
    documents: items,
    ...(input.filterValues && {
      filterValues: {
        origin: library.availableOrigins,
        fileSize: library.availableFileSizeRanges,
        tags: library.availableTags,
        manufacturers: library.availableManufacturers,
        systems: library.availableSystems,
        chips: library.availableChips,
        locales: library.availableLocales,
        sources: library.availableSources,
      },
    }),
  };
}
