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

import { ITEM_MESSAGES, deleteItemsQuestion } from "@/core/library/lib/messages";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { ViewMode } from "@/core/lib/filters/types";
import type { UseBinaryLibraryResult } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { decodedForEditor } from "@/tools/binary-editor/lib/agent/openFile";
import { LIBRARY_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import {
  characterEditorHref,
  duplicateDocument,
  editorHref,
  exportHref,
  editHref,
  mergeDetails,
  readRomArgument,
  LibrarySaveError,
  openFileInEditor,
  saveFailureMessage,
} from "@/tools/binary-editor/lib/library/documentActions";
import type { SortField } from "@/tools/binary-editor/lib/library/filters";
import type { SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { orNull } from "@/core/agent/lib/lookup";
import { filtersTouched, setLibraryView } from "@/core/agent/lib/library";
import { applyQuery, describeDocument, findDocument, libraryDocuments, listDocuments } from "@/tools/binary-editor/lib/agent/library";
import { useLatest } from "@/core/hooks/useLatest";
import { DETAILS_SAVED } from "@/tools/binary-editor/lib/messages";
import type { UseRecentDocumentsResult } from "@/tools/binary-editor/hooks/useRecentDocuments";

export interface BinaryLibraryAgentState {
  library: UseBinaryLibraryResult;
  /** The page's Recently opened strip. */
  recent: UseRecentDocumentsResult;
  setViewMode(mode: ViewMode): void;
  push(href: string): void;
  toast: { success(message: string): void };
}

const FILTER_FIELDS = ["clearFilters", "search", "origin", "fileSize", "updated", "tags", "manufacturers", "systems", "chips", "locales", "sources", "pinned"] as const;

export function useLibraryAgentTools(state: BinaryLibraryAgentState): void {
  const latest = useLatest(state);

  const describe = (doc: SerializedBinaryDocument) => describeDocument(latest.current.library, doc);
  const documents = () => libraryDocuments(latest.current.library);

  /** A document by its id, or by its exact name when one document has it. */
  const find = (ref: string) => findDocument(documents(), ref);
  const findOrNull = (ref: string) => orNull(() => find(ref));
  /** A document the card lets the user change: not a character ROM, and for its details not a built-in. */
  const changeable = (doc: SerializedBinaryDocument, details: boolean) => {
    if (latest.current.library.isCharacterRom(doc)) throw new AgentToolError("conflict", `"${doc.metadata.name}" is a character ROM; change it in the Character ROM Editor.`);
    if (details && doc.metadata.isBuiltIn) throw new AgentToolError("conflict", `"${doc.metadata.name}" is built in; duplicate it to change the copy.`);
  };

  useAgentTools(
    LIBRARY_SPECS,
    {
      binrom_list_documents: (input) => listDocuments(latest.current.library, input, latest.current.recent.recent),
      binrom_set_library_view: async (input, ctx) => {
        documents();
        if (input.clearRecent) {
          await latest.current.recent.clear();
          await ctx.waitFor(() => latest.current.recent.recent.length === 0, { what: "the list to clear" });
        }
        setLibraryView(input, ctx, {
          filtersChanged: filtersTouched(input, FILTER_FIELDS),
          resetsPage: true,
          page: () => {
            const { library, setViewMode } = latest.current;
            return {
              applyFilters: () => {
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
              },
              setSortField: (field) => library.setSortField(field as SortField),
              setSortDirection: library.setSortDirection,
              setViewMode: (view) => setViewMode(view as ViewMode),
              setPageSize: library.setPageSize,
              setCurrentPage: library.setCurrentPage,
            };
          },
        });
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
          : mergeDetails(metadata, details, pinned);
        await library.updateMetadata(metadata.id, updated);
        toast.success(renameOnly ? ITEM_MESSAGES.renamedTo(updated.name) : DETAILS_SAVED);
        return describe({ ...doc, metadata: updated });
      },
      binrom_duplicate_document: async ({ id, name, open }) => {
        const doc = find(id);
        const { library, push, toast } = latest.current;
        const newId = await duplicateDocument(library, doc.metadata.id, name);
        if (!newId) throw new AgentToolError("not-found", `"${doc.metadata.name}" could not be read.`);
        toast.success(ITEM_MESSAGES.duplicated(doc.metadata.name));
        return open === false ? { id: newId } : navigateAfterCall(push, editHref(newId), { id: newId });
      },
      binrom_delete_documents: {
        run: async ({ ids }) => {
          const docs = ids.map(find);
          for (const doc of docs) changeable(doc, false);
          const { library, toast } = latest.current;
          const unique = [...new Set(docs.map((doc) => doc.metadata.id))];
          if (unique.length === 1) await library.deleteDocument(unique[0]!);
          else await library.deleteMultiple(unique);
          toast.success(unique.length === 1 ? ITEM_MESSAGES.deleted(docs[0]!.metadata.name) : ITEM_MESSAGES.deletedMany(unique.length, "document"));
          return { deleted: unique };
        },
        // Ask only about a deletion that can happen; otherwise the call fails without a question.
        needsConfirm: ({ ids }) =>
          ids.every((ref) => {
            const doc = findOrNull(ref);
            return doc !== null && !latest.current.library.isCharacterRom(doc);
          }),
        confirmation: ({ ids }) => deleteItemsQuestion(ids.map((ref) => findOrNull(ref)?.metadata.name ?? ref), "documents"),
      },
      binrom_open_file: async ({ file }) => {
        const { bytes: given, name } = await readRomArgument(file);
        const { bytes, decodedFrom, addresses } = decodedForEditor(given, name);
        // As Open File does: staged for the editor, or saved to the library when it is too large for that.
        const opened = await openFileInEditor(bytes, name, addresses, latest.current.library.save).catch((error: unknown) => {
          if (error instanceof LibrarySaveError) throw new AgentToolError("failed", saveFailureMessage(error.cause));
          throw error;
        });
        return navigateAfterCall(latest.current.push, opened.href, { name, size: bytes.length, ...(decodedFrom && { decodedFrom }), ...(opened.id && { id: opened.id }) });
      },
      binrom_go_to: (input) => binromGoToBinding(latest.current.push)(input),
    },
    // The character ROMs join the list after the binary documents; a listing before then would miss them.
    { ready: (!state.library.loading && state.library.characterRomsLoaded) || state.library.error !== null },
  );
}
