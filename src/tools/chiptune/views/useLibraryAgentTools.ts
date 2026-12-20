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
import { deleteQuestion } from "@/core/agent/lib/confirmText";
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

  /** A song by its id, or by its exact name when exactly one song has it. */
  const find = (ref: string) => {
    const { songs } = latest.current;
    const byId = songs.find((item) => item.id === ref);
    if (byId) return byId;
    const named = songs.filter((item) => item.name.trim().toLowerCase() === ref.trim().toLowerCase());
    if (named.length === 1) return named[0];
    if (named.length > 1) throw new AgentToolError("invalid-input", `${named.length} songs are named "${ref}"; give one of their ids: ${named.map((item) => item.id).join(", ")}.`);
    throw new AgentToolError("not-found", `No song has the id or name "${ref}" (see chiptune_list_songs).`);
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
        const song = find(id);
        // The card offers no Rename on a built-in song.
        if (song.isBuiltIn) throw new AgentToolError("conflict", `"${song.name}" is a built-in song; duplicate it to rename the copy.`);
        await latest.current.library.rename(song.id, name);
        latest.current.toast.success("Song renamed");
        return { id: song.id, name };
      },
      chiptune_pin_song: async ({ id, pinned }) => {
        const song = find(id);
        if ((song.isPinned === true) !== pinned) await latest.current.library.togglePinned(song.id);
        return { id: song.id, pinned };
      },
      chiptune_delete_songs: {
        run: async ({ ids }) => {
          const songs = ids.map(find);
          for (const song of songs) {
            if (song.isBuiltIn) throw new AgentToolError("conflict", `"${song.name}" is a built-in song and cannot be deleted.`);
          }
          for (const song of songs) await latest.current.library.deleteSong(song.id);
          latest.current.toast.success(songs.length === 1 ? "Song deleted" : `${songs.length} songs deleted`);
          return { deleted: songs.map((song) => song.id) };
        },
        // Ask only about a deletion that can happen; otherwise the call fails
        // without putting a question to the user first.
        needsConfirm: ({ ids }) =>
          ids.every((id) => {
            const song = findOrNull(id);
            return song !== null && !song.isBuiltIn;
          }),
        confirmation: ({ ids }) => deleteQuestion(ids.map((id) => findOrNull(id)?.name ?? id), "songs", "removed from this browser, and undo cannot bring them back."),
      },
      // Built per call: the resolver reads the song list as it is then.
      chiptune_go_to: (input) => goToBinding(latest.current.push, (ref) => find(ref).id)(input),
    },
    { ready: !state.loading },
  );
}
