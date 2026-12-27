/**
 * The song library's agent tools, bound to the library page's state.
 *
 * Listing reads the same filter and sort functions the page renders with;
 * changing the view sets the page's own filters, sort and pagination, so the
 * user sees what the agent asked for.
 *
 * @module tools/chiptune/views/useLibraryAgentTools
 */

import { ITEM_MESSAGES, deleteItemsQuestion } from "@/core/library/lib/messages";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { ToastContextType } from "@/core/components/toast/ToastProvider";
import type { SortDirection, ViewMode } from "@/core/lib/filters/types";
import type { PageSize } from "@/core/lib/pagination/paginationUtils";
import type { UseChiptuneLibraryResult } from "@/tools/chiptune/hooks/useChiptuneLibrary";
import { describeSongItem } from "@/tools/chiptune/lib/agent/describe";
import { LIBRARY_SPECS } from "@/tools/chiptune/lib/agent/library/specs";
import { chiptunePageHref, goToBinding } from "@/tools/chiptune/lib/agent/navigation";
import {
  createEmptySongFilters,
  filterAndSortSongs,
  getAvailableAuthors,
  getAvailableChipOptions,
  getAvailableTags,
  type SongFilterState,
  type SongSortField,
} from "@/tools/chiptune/lib/library/filters";
import type { SongListItem } from "@/tools/chiptune/lib/library/listItem";
import { duplicateSong } from "@/tools/chiptune/lib/library/songActions";
import { songDetailsFrom } from "@/tools/chiptune/lib/library/songDetails";
import { SONG_DETAILS_SAVED } from "@/tools/chiptune/lib/messages";
import { orNull, resolveByIdOrName } from "@/core/agent/lib/lookup";
import { filtersTouched, listPage, pinnedFiltersFrom, setLibraryView } from "@/core/agent/lib/library";
import { useLatest } from "@/core/hooks/useLatest";

export interface LibraryAgentState {
  songs: SongListItem[];
  loading: boolean;
  /** Why the library could not be read, as the page shows it. */
  error: string | null;
  storageBackend: UseChiptuneLibraryResult["storageBackend"];
  library: Pick<UseChiptuneLibraryResult, "getById" | "saveAs" | "rename" | "updateMetadata" | "togglePinned" | "deleteMany" | "refresh">;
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
      pinnedFiltersFrom(query.pinned, filters.isPinnedFilters),
  };
}

export function useLibraryAgentTools(state: LibraryAgentState): void {
  const latest = useLatest(state);

  /** A song by its id, or by its exact name when exactly one song has it. */
  const find = (ref: string) =>
    resolveByIdOrName(latest.current.songs, ref, { id: (item) => item.id, name: (item) => item.name, one: "song", many: "songs", listTool: "chiptune_list_songs" });
  const findOrNull = (ref: string) => orNull(() => find(ref));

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
        const { items, ...counts } = listPage(songs, matched, input, describeSongItem);
        const values = (options: { value: string }[]) => options.map((option) => option.value);
        return {
          ...counts,
          storage: storageBackend,
          songs: items,
          // What the filter bar offers: the chips, tags and authors the library holds.
          ...(input.filterValues && {
            filterValues: { chips: values(getAvailableChipOptions(songs)), tags: values(getAvailableTags(songs)), authors: values(getAvailableAuthors(songs)) },
          }),
        };
      },
      chiptune_set_library_view: (input, ctx) => {
        // A new filter sends the page back to page 1, so a page asked for in
        // the same call is set after it; the filters are only replaced when
        // the call changes them, as the page only resets when they change.
        setLibraryView(input, ctx, {
          filtersChanged: filtersTouched(input, FILTER_FIELDS),
          resetsPage: true,
          page: () => {
            const current = latest.current;
            return {
              applyFilters: () => current.setFilters(applyQuery(current.filters, input)),
              setSortField: (field) => current.setSortField(field as SongSortField),
              setSortDirection: current.setSortDirection,
              setViewMode: (view) => current.setViewMode(view as ViewMode),
              setPageSize: current.setPageSize,
              setCurrentPage: current.setCurrentPage,
            };
          },
        });
        const { visible, totalFiltered } = latest.current;
        return { matched: totalFiltered, onScreen: visible.map(describeSongItem) };
      },
      chiptune_duplicate_song: async ({ id, name, open }) => {
        const { library, toast, push } = latest.current;
        const song = find(id);
        const newId = await duplicateSong(library, song.id, name);
        if (!newId) throw new AgentToolError("not-found", `No song with id "${id}" in the library.`);
        toast.success(ITEM_MESSAGES.duplicated(song.name));
        return open === false ? { id: newId } : navigateAfterCall(push, chiptunePageHref("edit", newId), { id: newId });
      },
      chiptune_rename_song: async ({ id, name }) => {
        const song = find(id);
        // The card offers no Rename on a built-in song.
        if (song.isBuiltIn) throw new AgentToolError("conflict", `"${song.name}" is a built-in song; duplicate it to rename the copy.`);
        await latest.current.library.rename(song.id, name);
        latest.current.toast.success(ITEM_MESSAGES.renamedTo(name));
        return { id: song.id, name };
      },
      chiptune_update_song: async ({ id, ...typed }) => {
        const song = find(id);
        // The card offers no Edit Metadata on a built-in song.
        if (song.isBuiltIn) throw new AgentToolError("conflict", `"${song.name}" is a built-in song; duplicate it to change the copy.`);
        const details = songDetailsFrom(typed);
        if (details === null) throw new AgentToolError("invalid-input", "A song needs a name.");
        if (Object.keys(details).length === 0) throw new AgentToolError("invalid-input", "Nothing to change: give a name, description, author or tags.");
        await latest.current.library.updateMetadata(song.id, details);
        latest.current.toast.success(SONG_DETAILS_SAVED);
        return describeSongItem({ ...song, ...details });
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
          await latest.current.library.deleteMany(songs.map((song) => song.id));
          latest.current.toast.success(songs.length === 1 ? ITEM_MESSAGES.deleted(songs[0]!.name) : ITEM_MESSAGES.deletedMany(songs.length, "song"));
          return { deleted: songs.map((song) => song.id) };
        },
        // Ask only about a deletion that can happen; otherwise the call fails
        // without putting a question to the user first.
        needsConfirm: ({ ids }) =>
          ids.every((id) => {
            const song = findOrNull(id);
            return song !== null && !song.isBuiltIn;
          }),
        confirmation: ({ ids }) => deleteItemsQuestion(ids.map((id) => findOrNull(id)?.name ?? id), "songs"),
      },
      // Built per call: the resolver reads the song list as it is then.
      chiptune_go_to: (input) => goToBinding(latest.current.push, (ref) => find(ref).id)(input),
    },
    { ready: !state.loading },
  );
}
