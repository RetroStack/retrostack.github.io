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

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { deleteQuestion } from "@/core/agent/lib/confirmText";
import type { UseLibrarySortPaginationResult } from "@/core/library/hooks/useLibrarySortPagination";
import type { ViewMode } from "@/core/lib/filters/types";
import type { PageSize } from "@/core/lib/pagination/paginationUtils";
import type { UseCharacterLibraryResult } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { LIBRARY_SPECS } from "@/tools/character-editor/lib/agent/specs";
import {
  createEmptyFilterState,
  filterAndSortCharacterSets,
  getAvailableCharacterCounts,
  getAvailableChips,
  getAvailableLocales,
  getAvailableManufacturers,
  getAvailableOrigins,
  getAvailableSources,
  getAvailableSystems,
  getAvailableTags,
  type IsPinnedFilterValue,
  type LibraryFilterState,
  type OriginFilterValue,
  type SortField,
} from "@/tools/character-editor/lib/library/filters";
import { duplicateSet, editHref, exportHref, metadataFromEdit } from "@/tools/character-editor/lib/library/setActions";
import { getCharacterCount, type SerializedCharacterSet } from "@/tools/character-editor/lib/types";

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

interface QueryInput {
  clearFilters?: boolean;
  search?: string;
  widths?: number[];
  heights?: number[];
  characterCounts?: number[];
  manufacturers?: string[];
  systems?: string[];
  chips?: string[];
  locales?: string[];
  tags?: string[];
  sources?: string[];
  pinned?: string;
  origin?: string[];
}

const FILTER_FIELDS = ["clearFilters", "search", "widths", "heights", "characterCounts", "manufacturers", "systems", "chips", "locales", "tags", "sources", "pinned", "origin"] as const;

/** The page's filters with the query's fields applied; fields left out keep the page's. */
function applyQuery(current: LibraryFilterState, query: QueryInput): LibraryFilterState {
  const filters = query.clearFilters ? createEmptyFilterState() : current;
  return {
    ...filters,
    searchQuery: query.search ?? filters.searchQuery,
    widthFilters: query.widths ?? filters.widthFilters,
    heightFilters: query.heights ?? filters.heightFilters,
    characterCountFilters: query.characterCounts ?? filters.characterCountFilters,
    manufacturerFilters: query.manufacturers ?? filters.manufacturerFilters,
    systemFilters: query.systems ?? filters.systemFilters,
    chipFilters: query.chips ?? filters.chipFilters,
    localeFilters: query.locales ?? filters.localeFilters,
    tagFilters: query.tags ?? filters.tagFilters,
    sourceFilters: query.sources ?? filters.sourceFilters,
    isPinnedFilters: query.pinned === undefined ? filters.isPinnedFilters : query.pinned === "any" ? [] : [query.pinned as IsPinnedFilterValue],
    originFilters: (query.origin as OriginFilterValue[] | undefined) ?? filters.originFilters,
  };
}

export function useLibraryAgentTools(state: CharacterLibraryAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const describe = (set: SerializedCharacterSet) => {
    const { metadata, config } = set;
    return {
      id: metadata.id,
      name: metadata.name,
      width: config.width,
      height: config.height,
      characters: getCharacterCount(set),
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

  const sets = () => {
    const { library } = latest.current;
    if (library.error) throw new AgentToolError("unavailable", `The library could not be read: ${library.error}`);
    return library.characterSets;
  };

  /** A set by its id, or by its exact name when one set has it. */
  const find = (ref: string) => {
    const all = sets();
    const byId = all.find((set) => set.metadata.id === ref);
    if (byId) return byId;
    const named = all.filter((set) => set.metadata.name.trim().toLowerCase() === ref.trim().toLowerCase());
    if (named.length === 1) return named[0]!;
    if (named.length > 1) throw new AgentToolError("invalid-input", `${named.length} sets are named "${ref}"; give one of their ids: ${named.map((set) => set.metadata.id).join(", ")}.`);
    throw new AgentToolError("not-found", `No character set has the id or name "${ref}" (see charrom_list_sets).`);
  };
  const findOrNull = (ref: string) => {
    try {
      return find(ref);
    } catch {
      return null;
    }
  };

  useAgentTools(
    LIBRARY_SPECS,
    {
      charrom_list_sets: (input) => {
        const all = sets();
        const { filters, sortPagination } = latest.current;
        const query = applyQuery(filters, input);
        const matched = filterAndSortCharacterSets(all, query, (input.sort as SortField | undefined) ?? sortPagination.sortField, input.direction ?? sortPagination.sortDirection);
        const offset = input.offset ?? 0;
        return {
          total: all.length,
          matched: matched.length,
          offset,
          sets: matched.slice(offset, offset + (input.limit ?? 50)).map(describe),
          ...(input.filterValues && {
            filterValues: {
              sizes: latest.current.library.availableSizes,
              characterCounts: getAvailableCharacterCounts(all),
              manufacturers: getAvailableManufacturers(all),
              systems: getAvailableSystems(all, query.manufacturerFilters),
              chips: getAvailableChips(all),
              locales: getAvailableLocales(all),
              tags: getAvailableTags(all),
              sources: getAvailableSources(all),
              origin: getAvailableOrigins(all),
            },
          }),
        };
      },
      charrom_set_library_view: (input, ctx) => {
        sets();
        const filtersChanged = FILTER_FIELDS.some((field) => input[field] !== undefined);
        ctx.commit(() => {
          const { filters, applyFilters, sortPagination, setViewMode } = latest.current;
          if (filtersChanged) applyFilters(applyQuery(filters, input));
          if (input.sort) sortPagination.setSortField(input.sort as SortField);
          if (input.direction) sortPagination.setSortDirection(input.direction);
          if (input.view) setViewMode(input.view as ViewMode);
          if (input.pageSize) sortPagination.setPageSize((input.pageSize === "all" ? "all" : Number(input.pageSize)) as PageSize);
        });
        // A new filter sends the page back to page 1, so a page asked for in the same call is set after it.
        if (input.page) ctx.commit(() => latest.current.sortPagination.setCurrentPage(input.page!));
        return { matched: latest.current.filteredCount, onScreen: latest.current.onScreen.map(describe) };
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
          toast.success("Character set renamed");
          return { id: metadata.id, name: details.name!.trim() };
        }
        const updated = metadataFromEdit({
          name: details.name ?? metadata.name,
          description: details.description ?? metadata.description,
          source: details.source ?? metadata.source,
          manufacturer: details.manufacturer ?? metadata.manufacturer,
          system: details.system ?? metadata.system,
          chip: details.chip ?? metadata.chip,
          locale: details.locale ?? metadata.locale,
          tags: details.tags ?? metadata.tags ?? [],
          isPinned: pinned ?? metadata.isPinned ?? false,
        });
        await library.updateMetadata(metadata.id, updated);
        toast.success("Metadata updated");
        return { id: metadata.id, ...updated };
      },
      charrom_duplicate_set: async ({ id, name, open }) => {
        const set = find(id);
        const { library, push, toast } = latest.current;
        const newId = await duplicateSet(library, set.metadata.id, name);
        if (!newId) throw new AgentToolError("not-found", `"${set.metadata.name}" could not be read.`);
        toast.success("Character set duplicated");
        return open === false ? { id: newId } : navigateAfterCall(push, editHref(newId), { id: newId });
      },
      charrom_delete_sets: {
        run: async ({ ids }) => {
          const found = ids.map(find);
          const builtIn = found.find((set) => set.metadata.isBuiltIn);
          if (builtIn) throw new AgentToolError("conflict", `"${builtIn.metadata.name}" is built in and cannot be deleted.`);
          const unique = [...new Set(found.map((set) => set.metadata.id))];
          for (const setId of unique) await latest.current.library.deleteSet(setId);
          latest.current.toast.success(unique.length === 1 ? "Character set deleted" : `${unique.length} character sets deleted`);
          return { deleted: unique };
        },
        // Ask only about a deletion that can happen; otherwise the call fails without a question.
        needsConfirm: ({ ids }) =>
          latest.current.library.loading ||
          ids.every((ref) => {
            const set = findOrNull(ref);
            return set !== null && !set.metadata.isBuiltIn;
          }),
        confirmation: ({ ids }) => deleteQuestion(ids.map((ref) => findOrNull(ref)?.metadata.name ?? ref), "character sets", "removed from this browser, and undo cannot bring them back."),
      },
      charrom_go_to: (input) => charromGoToBinding(latest.current.push)(input),
    },
    { ready: !state.library.loading || state.library.error !== null },
  );
}
