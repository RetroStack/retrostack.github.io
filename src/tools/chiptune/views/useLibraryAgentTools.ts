/**
 * The song library's agent tools, bound to the library page's state.
 *
 * Listing reads the same filter and sort functions the page renders with;
 * changing the view sets the page's own filters, sort and pagination, so the
 * user sees what the agent asked for.
 *
 * @module tools/chiptune/views/useLibraryAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { ToastContextType } from "@/core/components/toast/ToastProvider";
import type { IsPinnedFilterValue, SortDirection, ViewMode } from "@/core/lib/filters/types";
import type { PageSize } from "@/core/lib/pagination/paginationUtils";
import type { UseChiptuneLibraryResult } from "@/tools/chiptune/hooks/useChiptuneLibrary";
import { describeSongItem } from "@/tools/chiptune/lib/agent/describe";
import { LIBRARY_SPECS } from "@/tools/chiptune/lib/agent/library/specs";
import { chiptunePageHref, goToBinding } from "@/tools/chiptune/lib/agent/navigation";
import {
  createEmptySongFilters,
  filterAndSortSongs,
  type SongFilterState,
  type SongSortField,
} from "@/tools/chiptune/lib/library/filters";
import type { SongListItem } from "@/tools/chiptune/lib/library/listItem";

export interface LibraryAgentState {
  songs: SongListItem[];
  loading: boolean;
  /** Why the library could not be read, as the page shows it. */
  error: string | null;
  storageBackend: UseChiptuneLibraryResult["storageBackend"];
  library: Pick<UseChiptuneLibraryResult, "getById" | "saveAs" | "rename" | "togglePinned" | "deleteSong" | "refresh">;
  filters: SongFilterState;
  setFilters(filters: SongFilterState): void;
  sortField: SongSortField;
  sortDirection: SortDirection;
  setSortField(field: SongSortField): void;
  setSortDirection(direction: SortDirection): void;
  setCurrentPage(page: number): void;
  setPageSize(size: PageSize): void;
  setViewMode(mode: ViewMode): void;
  /** The songs on screen now: filtered, sorted and paginated. */
  visible: SongListItem[];
  totalFiltered: number;
  push(href: string): void;
  toast: ToastContextType;
}

interface QueryInput {
  clearFilters?: boolean;
  search?: string;
  chips?: string[];
  tags?: string[];
  authors?: string[];
  pinned?: string;
  sort?: string;
  direction?: string;
}

const FILTER_FIELDS = ["clearFilters", "search", "chips", "tags", "authors", "pinned"] as const;

/** The page's filters with the query's fields applied; fields left out keep the page's. */
function applyQuery(current: SongFilterState, query: QueryInput): SongFilterState {
  const filters = query.clearFilters ? createEmptySongFilters() : current;
  return {
    searchQuery: query.search ?? filters.searchQuery,
    chipFilters: query.chips ?? filters.chipFilters,
    tagFilters: query.tags ?? filters.tagFilters,
    authorFilters: query.authors ?? filters.authorFilters,
    isPinnedFilters:
      query.pinned === undefined ? filters.isPinnedFilters : query.pinned === "any" ? [] : [query.pinned as IsPinnedFilterValue],
  };
}

export function useLibraryAgentTools(state: LibraryAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const find = (id: string) => {
    const song = latest.current.songs.find((item) => item.id === id);
    if (!song) throw new AgentToolError("not-found", `No song with id "${id}" in the library (see chiptune_list_songs).`);
    return song;
  };

  useAgentTools(
    LIBRARY_SPECS,
    {
      chiptune_list_songs: async (input, ctx) => {
        if (latest.current.error) {
          // What the page's Retry button does: read storage again.
          await latest.current.library.refresh();
          await ctx.waitFor(() => !latest.current.loading, { what: "the library to load" });
          const failure = latest.current.error;
          if (failure) throw new AgentToolError("unavailable", `The library could not be read: ${failure}`);
        }
        const { songs, filters, sortField, sortDirection, storageBackend } = latest.current;
        const matched = filterAndSortSongs(
          songs,
          applyQuery(filters, input),
          (input.sort as SongSortField | undefined) ?? sortField,
          (input.direction as SortDirection | undefined) ?? sortDirection,
        );
        const offset = input.offset ?? 0;
        const page = matched.slice(offset, offset + (input.limit ?? 50));
        return { total: songs.length, matched: matched.length, offset, storage: storageBackend, songs: page.map(describeSongItem) };
      },
      chiptune_set_library_view: (input, ctx) => {
        // A new filter sends the page back to page 1, so a page asked for in
        // the same call is set after it; the filters are only replaced when
        // the call changes them, as the page only resets when they change.
        const filtersChanged = FILTER_FIELDS.some((field) => input[field] !== undefined);
        ctx.commit(() => {
          const current = latest.current;
          if (filtersChanged) current.setFilters(applyQuery(current.filters, input));
          if (input.sort) current.setSortField(input.sort as SongSortField);
          if (input.direction) current.setSortDirection(input.direction as SortDirection);
          if (input.view) current.setViewMode(input.view as ViewMode);
          if (input.pageSize) current.setPageSize((input.pageSize === "all" ? "all" : Number(input.pageSize)) as PageSize);
        });
        if (input.page || filtersChanged) ctx.commit(() => latest.current.setCurrentPage(input.page ?? 1));
        const { visible, totalFiltered } = latest.current;
        return { matched: totalFiltered, onScreen: visible.map(describeSongItem) };
      },
      chiptune_duplicate_song: async ({ id, name, open }) => {
        const { library, toast, push } = latest.current;
        const stored = await library.getById(find(id).id);
        if (!stored) throw new AgentToolError("not-found", `No song with id "${id}" in the library.`);
        const newId = await library.saveAs(stored, name ?? `${stored.metadata.name} (Copy)`);
        toast.success("Song duplicated");
        return open === false ? { id: newId } : navigateAfterCall(push, chiptunePageHref("edit", newId), { id: newId });
      },
      chiptune_rename_song: async ({ id, name }) => {
        // The card offers no Rename on a built-in song.
        if (find(id).isBuiltIn) throw new AgentToolError("conflict", `"${find(id).name}" is a built-in song; duplicate it to rename the copy.`);
        await latest.current.library.rename(id, name);
        latest.current.toast.success("Song renamed");
        return { id, name };
      },
      chiptune_pin_song: async ({ id, pinned }) => {
        if ((find(id).isPinned === true) !== pinned) await latest.current.library.togglePinned(id);
        return { id, pinned };
      },
      chiptune_delete_songs: {
        run: async ({ ids }) => {
          for (const id of ids) {
            if (find(id).isBuiltIn) throw new AgentToolError("conflict", `"${find(id).name}" is a built-in song and cannot be deleted.`);
          }
          for (const id of ids) await latest.current.library.deleteSong(id);
          latest.current.toast.success(ids.length === 1 ? "Song deleted" : `${ids.length} songs deleted`);
          return { deleted: ids };
        },
        // Ask only about a deletion that can happen; otherwise the call fails
        // without putting a question to the user first.
        needsConfirm: ({ ids }) => ids.every((id) => latest.current.songs.some((song) => song.id === id && !song.isBuiltIn)),
      },
      chiptune_go_to: goToBinding(state.push),
    },
    { ready: !state.loading },
  );
}
