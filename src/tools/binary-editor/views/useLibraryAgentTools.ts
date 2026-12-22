/**
 * The Binary ROM Editor library's agent tools, bound to the library page.
 *
 * Listing reads the same filter and sort functions the page renders with;
 * changing the view sets the page's own filters, sort and pagination. The
 * card actions go through the library hook and the shared document actions,
 * with the toasts the page shows.
 *
 * @module tools/binary-editor/views/useLibraryAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { readFileArgument } from "@/core/agent/lib/files";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { deleteQuestion } from "@/core/agent/lib/confirmText";
import type { ViewMode } from "@/core/lib/filters/types";
import type { UseBinaryLibraryResult } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { decodedForEditor } from "@/tools/binary-editor/lib/agent/openFile";
import { LIBRARY_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import {
  applyMetadataEdit,
  BINARY_EDITOR_PATH,
  characterEditorHref,
  duplicateDocument,
  editorHref,
  exportHref,
  handOffFile,
  isQuotaError,
} from "@/tools/binary-editor/lib/library/documentActions";
import {
  createEmptyFilterState,
  filterAndSortDocuments,
  type DateRangeFilter,
  type FileSizeRange,
  type IsPinnedFilterValue,
  type LibraryFilterState,
  type PageSize,
  type SortDirection,
  type SortField,
} from "@/tools/binary-editor/lib/library/filters";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";
import type { DocumentOrigin, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { formatFileSize } from "@/tools/binary-editor/lib/utils/formatting";

export interface BinaryLibraryAgentState {
  library: UseBinaryLibraryResult;
  setViewMode(mode: ViewMode): void;
  push(href: string): void;
  toast: { success(message: string): void };
}

interface QueryInput {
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

const FILTER_FIELDS = ["clearFilters", "search", "origin", "fileSize", "updated", "tags", "manufacturers", "systems", "chips", "locales", "sources", "pinned"] as const;

/** The page's filters with the query's fields applied; fields left out keep the page's. */
function applyQuery(current: LibraryFilterState, query: QueryInput): LibraryFilterState {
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
    isPinnedFilters: query.pinned === undefined ? filters.isPinnedFilters : query.pinned === "any" ? [] : [query.pinned as IsPinnedFilterValue],
  };
}

export function useLibraryAgentTools(state: BinaryLibraryAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const describe = (doc: SerializedBinaryDocument) => {
    const { metadata } = doc;
    return {
      id: metadata.id,
      name: metadata.name,
      fileName: metadata.fileName,
      size: metadata.fileSize,
      origin: metadata.origin,
      ...(latest.current.library.isCharacterRom(doc) && { characterRom: true }),
      ...(metadata.isBuiltIn && { builtIn: true }),
      pinned: metadata.isPinned === true,
      ...(metadata.description && { description: metadata.description }),
      ...(metadata.manufacturer && { manufacturer: metadata.manufacturer }),
      ...(metadata.system && { system: metadata.system }),
      ...(metadata.chip && { chip: metadata.chip }),
      ...(metadata.locale && { locale: metadata.locale }),
      ...(metadata.source && { source: metadata.source }),
      ...(metadata.tags?.length && { tags: metadata.tags }),
      updated: new Date(metadata.updatedAt).toISOString(),
    };
  };

  const documents = () => {
    const { library } = latest.current;
    if (library.error) throw new AgentToolError("unavailable", `The library could not be read: ${library.error}`);
    return library.documents;
  };

  /** A document by its id, or by its exact name when one document has it. */
  const find = (ref: string) => {
    const docs = documents();
    const byId = docs.find((doc) => doc.metadata.id === ref);
    if (byId) return byId;
    const named = docs.filter((doc) => doc.metadata.name.trim().toLowerCase() === ref.trim().toLowerCase());
    if (named.length === 1) return named[0]!;
    if (named.length > 1) throw new AgentToolError("invalid-input", `${named.length} documents are named "${ref}"; give one of their ids: ${named.map((doc) => doc.metadata.id).join(", ")}.`);
    throw new AgentToolError("not-found", `No document has the id or name "${ref}" (see binrom_list_documents).`);
  };
  const findOrNull = (ref: string) => {
    try {
      return find(ref);
    } catch {
      return null;
    }
  };
  /** A document the card lets the user change: not a character ROM, and for its details not a built-in. */
  const changeable = (doc: SerializedBinaryDocument, details: boolean) => {
    if (latest.current.library.isCharacterRom(doc)) throw new AgentToolError("conflict", `"${doc.metadata.name}" is a character ROM; change it in the Character Editor.`);
    if (details && doc.metadata.isBuiltIn) throw new AgentToolError("conflict", `"${doc.metadata.name}" is built in; duplicate it to change the copy.`);
  };

  useAgentTools(
    LIBRARY_SPECS,
    {
      binrom_list_documents: (input) => {
        const { library } = latest.current;
        const docs = documents();
        const matched = filterAndSortDocuments(
          docs,
          applyQuery(library.filters, input),
          (input.sort as SortField | undefined) ?? library.sortField,
          (input.direction as SortDirection | undefined) ?? library.sortDirection,
        );
        const offset = input.offset ?? 0;
        return {
          total: docs.length,
          matched: matched.length,
          offset,
          documents: matched.slice(offset, offset + (input.limit ?? 50)).map(describe),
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
      },
      binrom_set_library_view: (input, ctx) => {
        documents();
        const filtersChanged = FILTER_FIELDS.some((field) => input[field] !== undefined);
        ctx.commit(() => {
          const { library, setViewMode } = latest.current;
          if (filtersChanged) {
            const next = applyQuery(library.filters, input);
            library.setSearchQuery(next.searchQuery);
            library.setOriginFilters(next.originFilters);
            library.setFileSizeFilters(next.fileSizeFilters);
            library.setDateRangeFilters(next.dateRangeFilters);
            library.setTagFilters(next.tagFilters);
            library.setManufacturerFilters(next.manufacturerFilters);
            library.setSystemFilters(next.systemFilters);
            library.setChipFilters(next.chipFilters);
            library.setLocaleFilters(next.localeFilters);
            library.setSourceFilters(next.sourceFilters);
            library.setIsPinnedFilters(next.isPinnedFilters);
          }
          if (input.sort) library.setSortField(input.sort as SortField);
          if (input.direction) library.setSortDirection(input.direction as SortDirection);
          if (input.view) setViewMode(input.view as ViewMode);
          if (input.pageSize) library.setPageSize((input.pageSize === "all" ? "all" : Number(input.pageSize)) as PageSize);
        });
        // A new filter sends the page back to page 1, so a page asked for in the same call is set after it.
        if (input.page || filtersChanged) ctx.commit(() => latest.current.library.setCurrentPage(input.page ?? 1));
        const { paginatedDocuments, filteredDocuments } = latest.current.library;
        return { matched: filteredDocuments.length, onScreen: paginatedDocuments.items.map(describe) };
      },
      binrom_open_document: ({ id, in: where }) => {
        const doc = find(id);
        const { library, push } = latest.current;
        if (where === "character-editor") {
          const href = characterEditorHref(library, doc);
          if (!href) throw new AgentToolError("conflict", `"${doc.metadata.name}" is not a character ROM.`);
          return navigateAfterCall(push, href);
        }
        return navigateAfterCall(push, where === "export" ? exportHref(doc.metadata.id) : editorHref(library, doc));
      },
      binrom_update_document: async ({ id, pinned, ...details }) => {
        const doc = find(id);
        const { library, toast } = latest.current;
        const changesDetails = Object.values(details).some((value) => value !== undefined);
        changeable(doc, changesDetails);
        if (!changesDetails) {
          // Pin alone is the card's Pin, which says nothing.
          if (pinned !== undefined && (doc.metadata.isPinned === true) !== pinned) await library.togglePinned(doc.metadata.id);
          return { id: doc.metadata.id, pinned: pinned ?? doc.metadata.isPinned === true };
        }
        if (details.name !== undefined && !details.name.trim()) throw new AgentToolError("invalid-input", "A document needs a name.");
        const { metadata } = doc;
        const renameOnly = Object.entries(details).every(([key, value]) => key === "name" || value === undefined) && pinned === undefined;
        // Rename changes the name alone, as the card's Rename does; anything more is Edit Metadata.
        const updated = renameOnly
          ? { ...metadata, name: details.name!.trim(), updatedAt: Date.now() }
          : applyMetadataEdit(metadata, {
              name: details.name ?? metadata.name,
              description: details.description ?? metadata.description,
              manufacturer: details.manufacturer ?? metadata.manufacturer,
              system: details.system ?? metadata.system,
              chip: details.chip ?? metadata.chip,
              locale: details.locale ?? metadata.locale,
              source: details.source ?? metadata.source,
              tags: details.tags ?? metadata.tags,
              isPinned: pinned ?? metadata.isPinned,
            });
        await library.updateMetadata(metadata.id, updated);
        toast.success(renameOnly ? "Document renamed" : "Document updated");
        return describe({ ...doc, metadata: updated });
      },
      binrom_duplicate_document: async ({ id, name, open }) => {
        const doc = find(id);
        const { library, push, toast } = latest.current;
        const newId = await duplicateDocument(library, doc.metadata.id, name);
        if (!newId) throw new AgentToolError("not-found", `"${doc.metadata.name}" could not be read.`);
        toast.success("Document duplicated");
        return open === false ? { id: newId } : navigateAfterCall(push, `${BINARY_EDITOR_PATH}/edit?id=${newId}`, { id: newId });
      },
      binrom_delete_documents: {
        run: async ({ ids }) => {
          const docs = ids.map(find);
          for (const doc of docs) changeable(doc, false);
          const { library, toast } = latest.current;
          const unique = [...new Set(docs.map((doc) => doc.metadata.id))];
          if (unique.length === 1) await library.deleteDocument(unique[0]!);
          else await library.deleteMultiple(unique);
          toast.success(unique.length === 1 ? "Document deleted" : `${unique.length} documents deleted`);
          return { deleted: unique };
        },
        // Ask only about a deletion that can happen; otherwise the call fails without a question.
        needsConfirm: ({ ids }) =>
          ids.every((ref) => {
            const doc = findOrNull(ref);
            return doc !== null && !latest.current.library.isCharacterRom(doc);
          }),
        confirmation: ({ ids }) => deleteQuestion(ids.map((ref) => findOrNull(ref)?.metadata.name ?? ref), "documents", "removed from this browser, and undo cannot bring them back."),
      },
      binrom_open_file: async ({ file }) => {
        const { bytes: given, name } = await readFileArgument(file);
        if (given.length > MAX_FILE_SIZE) throw new AgentToolError("invalid-input", `File too large. Maximum size is ${formatFileSize(MAX_FILE_SIZE)}.`);
        const { bytes, decodedFrom } = decodedForEditor(given, name);
        try {
          handOffFile(bytes, name);
        } catch (error) {
          if (isQuotaError(error)) throw new AgentToolError("conflict", "This ROM is too large to open this way; import it on the Import page instead.");
          throw error;
        }
        return navigateAfterCall(latest.current.push, `${BINARY_EDITOR_PATH}/edit`, { name, size: bytes.length, ...(decodedFrom && { decodedFrom }) });
      },
      binrom_go_to: (input) => binromGoToBinding(latest.current.push)(input),
    },
    // The character ROMs join the list after the binary documents; a listing before then would miss them.
    { ready: (!state.library.loading && state.library.characterRomsLoaded) || state.library.error !== null },
  );
}
