/**
 * The Character ROM Editor library's agent tools, bound to the library page.
 *
 * Listing reads the same filter and sort functions the page renders with;
 * changing the view sets the page's own filters, sort and pagination. The
 * card actions go through the library hook and the shared set actions, with
 * the toasts the page shows.
 *
 * @module tools/character-editor/views/useLibraryAgentTools
 */

import { ITEM_MESSAGES } from "@/core/library/lib/messages";
import { METADATA_SAVED } from "@/tools/character-editor/lib/messages";
import { lockedItemReason } from "@/core/library/lib/lockedItems";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { deleteQuestion } from "@/core/agent/lib/confirmText";
import type { UseLibrarySortPaginationResult } from "@/core/library/hooks/useLibrarySortPagination";
import type { ViewMode } from "@/core/lib/filters/types";
import type { UseCharacterLibraryResult } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { LIBRARY_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { applyQuery, describeSet, FILTER_FIELDS, findSet, listSets } from "@/tools/character-editor/lib/agent/library";
import type { LibraryFilterState, SortField } from "@/tools/character-editor/lib/library/filters";
import { duplicateSet, editHref, exportHref, mergeDetails } from "@/tools/character-editor/lib/library/setActions";
import type { SerializedCharacterSet } from "@/tools/character-editor/lib/types";
import { orNull } from "@/core/agent/lib/lookup";
import { filtersTouched, setLibraryView } from "@/core/agent/lib/library";
import { useLatest } from "@/core/hooks/useLatest";

export interface CharacterLibraryAgentState {
  library: UseCharacterLibraryResult;
  filters: LibraryFilterState;
  applyFilters(next: LibraryFilterState): void;
  sortPagination: UseLibrarySortPaginationResult<SortField>;
  /** What the page shows after filtering, sorting and paging. */
  filteredCount: number;
  onScreen: readonly SerializedCharacterSet[];
  setViewMode(mode: ViewMode): void;
  push(href: string): void;
  toast: { success(message: string): void };
}

export function useLibraryAgentTools(state: CharacterLibraryAgentState): void {
  const latest = useLatest(state);

  const sets = () => {
    const { library } = latest.current;
    if (library.error) throw new AgentToolError("unavailable", `The library could not be read: ${library.error}`);
    return library.characterSets;
  };

  const find = (ref: string) => findSet(sets(), ref);
  const findOrNull = (ref: string) => orNull(() => find(ref));

  useAgentTools(
    LIBRARY_SPECS,
    {
      charrom_list_sets: (input) => {
        const { filters, sortPagination, library } = latest.current;
        return listSets(sets(), input, { filters, sortField: sortPagination.sortField, sortDirection: sortPagination.sortDirection, sizes: library.availableSizes });
      },
      charrom_set_library_view: (input, ctx) => {
        sets();
        // The page goes back to its first page by itself when its filters change.
        setLibraryView(input, ctx, {
          filtersChanged: filtersTouched(input, FILTER_FIELDS),
          resetsPage: false,
          page: () => {
            const { filters, applyFilters, sortPagination, setViewMode } = latest.current;
            return {
              applyFilters: () => applyFilters(applyQuery(filters, input)),
              setSortField: (field) => sortPagination.setSortField(field as SortField),
              setSortDirection: sortPagination.setSortDirection,
              setViewMode: (view) => setViewMode(view as ViewMode),
              setPageSize: sortPagination.setPageSize,
              setCurrentPage: sortPagination.setCurrentPage,
            };
          },
        });
        return { matched: latest.current.filteredCount, onScreen: latest.current.onScreen.map(describeSet) };
      },
      charrom_open_set: ({ ids, in: where }) => {
        const found = ids.map(find);
        const { push } = latest.current;
        if (where === "editor") {
          if (found.length !== 1) throw new AgentToolError("invalid-input", "The editor opens one set at a time.");
          return navigateAfterCall(push, editHref(found[0]!.metadata.id));
        }
        return navigateAfterCall(push, exportHref([...new Set(found.map((set) => set.metadata.id))]));
      },
      charrom_update_set: async ({ id, pinned, ...details }) => {
        const set = find(id);
        const { library, toast } = latest.current;
        const changesDetails = Object.values(details).some((value) => value !== undefined);
        if (changesDetails && set.metadata.isBuiltIn) throw new AgentToolError("conflict", `"${set.metadata.name}" is built in; duplicate it to change the copy.`);
        // A file locked in Files takes no new name or details; pinning is not the file's.
        if (changesDetails && set.metadata.isLocked) throw new AgentToolError("conflict", lockedItemReason(set.metadata.name));
        if (details.name !== undefined && !details.name.trim()) throw new AgentToolError("invalid-input", "A character set needs a name.");
        const { metadata } = set;
        if (!changesDetails) {
          // Pin alone is the card's Pin, which says nothing.
          if (pinned !== undefined && (metadata.isPinned === true) !== pinned) await library.togglePinned(metadata.id);
          return { id: metadata.id, pinned: pinned ?? metadata.isPinned === true };
        }
        const renameOnly = Object.entries(details).every(([key, value]) => key === "name" || value === undefined) && pinned === undefined;
        if (renameOnly) {
          // Rename changes the name alone, as the card's Rename does.
          await library.rename(metadata.id, details.name!.trim());
          toast.success(ITEM_MESSAGES.renamedTo(details.name!.trim()));
          return { id: metadata.id, name: details.name!.trim() };
        }
        const updated = mergeDetails(metadata, details, pinned);
        await library.updateMetadata(metadata.id, updated);
        toast.success(METADATA_SAVED);
        return { id: metadata.id, ...updated };
      },
      charrom_duplicate_set: async ({ id, name, open }) => {
        const set = find(id);
        const { library, push, toast } = latest.current;
        const newId = await duplicateSet(library, set.metadata.id, name);
        if (!newId) throw new AgentToolError("not-found", `"${set.metadata.name}" could not be read.`);
        toast.success(ITEM_MESSAGES.duplicated(set.metadata.name));
        return open === false ? { id: newId } : navigateAfterCall(push, editHref(newId), { id: newId });
      },
      charrom_delete_sets: {
        run: async ({ ids }) => {
          const found = ids.map(find);
          const builtIn = found.find((set) => set.metadata.isBuiltIn);
          if (builtIn) throw new AgentToolError("conflict", `"${builtIn.metadata.name}" is built in and cannot be deleted.`);
          // All of them or none: the sets before a locked one were deleted, and the call failed at it.
          const locked = found.find((set) => set.metadata.isLocked);
          if (locked) throw new AgentToolError("conflict", lockedItemReason(locked.metadata.name));
          const unique = [...new Set(found.map((set) => set.metadata.id))];
          for (const setId of unique) await latest.current.library.deleteSet(setId);
          latest.current.toast.success(
            unique.length === 1 ? ITEM_MESSAGES.deleted(found[0]!.metadata.name) : ITEM_MESSAGES.deletedMany(unique.length, "character set"),
          );
          return { deleted: unique };
        },
        // Ask only about a deletion that can happen; otherwise the call fails without a question.
        needsConfirm: ({ ids }) =>
          latest.current.library.loading ||
          ids.every((ref) => {
            const set = findOrNull(ref);
            return set !== null && !set.metadata.isBuiltIn && !set.metadata.isLocked;
          }),
        confirmation: ({ ids }) => deleteQuestion(ids.map((ref) => findOrNull(ref)?.metadata.name ?? ref), "character sets", "removed from this browser, and undo cannot bring them back."),
      },
      charrom_go_to: (input) => charromGoToBinding(latest.current.push)(input),
    },
    { ready: !state.library.loading || state.library.error !== null },
  );
}
