/**
 * The agent tools on Chiptune Studio's song library.
 *
 * @module tools/chiptune/lib/agent/library/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { PAGE_SIZE_OPTIONS } from "@/core/lib/pagination/paginationUtils";
import { chiptuneGoTo } from "@/tools/chiptune/lib/agent/navigation";
import { SONG_SORT_OPTIONS } from "@/tools/chiptune/lib/library/filters";

const SORT_FIELDS = SONG_SORT_OPTIONS.map((option) => option.value) as [string, ...string[]];

/** What narrows and orders the library, shared by the list and the view. */
const libraryQuery = {
  search: s.string({ description: "Words in the song's name" }),
  chips: s.array(s.enumOf(["ay", "sid", "ay+sid"]), { description: "Chip combinations to include" }),
  tags: s.array(s.string()),
  authors: s.array(s.string()),
  pinned: s.enumOf(["pinned", "not-pinned", "any"]),
  sort: s.enumOf(SORT_FIELDS),
  direction: s.enumOf(["asc", "desc"]),
};

export const chiptuneListSongs = defineAgentTool({
  name: "chiptune_list_songs",
  title: "List the songs",
  description: "List the songs in the library, filtered and sorted like the library page. Returns each song's id for the other tools.",
  inputSchema: s.object({
    ...libraryQuery,
    offset: s.integer({ minimum: 0 }),
    limit: s.integer({ minimum: 1, maximum: 100, description: "Songs to return (default 50)" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const chiptuneSetLibraryView = defineAgentTool({
  name: "chiptune_set_library_view",
  title: "Change the library view",
  description: "Change what the library page shows: filters, sort, page, page size, grid or list. Returns the songs now on screen.",
  inputSchema: s.object({
    ...libraryQuery,
    clearFilters: s.boolean({ description: "Start from no filters, as Clear does; filters given here then apply" }),
    page: s.integer({ minimum: 1 }),
    pageSize: s.enumOf(PAGE_SIZE_OPTIONS.map(String) as [string, ...string[]]),
    view: s.enumOf(["grid", "list"]),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const chiptuneDuplicateSong = defineAgentTool({
  name: "chiptune_duplicate_song",
  title: "Duplicate a song",
  description:
    "Copy a song into a new one, as Duplicate does; a built-in song must be copied to be edited. Opens the copy unless open is false.",
  inputSchema: s.object(
    {
      id: s.string({ minLength: 1 }),
      name: s.string({ description: 'The copy\'s name (default "<name> (Copy)")', minLength: 1, maxLength: 100 }),
      open: s.boolean({ description: "Open the copy in the editor (default true)" }),
    },
    { required: ["id"] },
  ),
  effect: "edit",
});

export const chiptuneRenameSong = defineAgentTool({
  name: "chiptune_rename_song",
  title: "Rename a song",
  description: "Rename a song in the library. Built-in songs cannot be renamed; duplicate one first.",
  inputSchema: s.object({ id: s.string({ minLength: 1 }), name: s.string({ minLength: 1, maxLength: 100 }) }, { required: ["id", "name"] }),
  effect: "edit",
});

export const chiptunePinSong = defineAgentTool({
  name: "chiptune_pin_song",
  title: "Pin a song",
  description: "Pin a song to the top of the library, or unpin it.",
  inputSchema: s.object({ id: s.string({ minLength: 1 }), pinned: s.boolean() }, { required: ["id", "pinned"] }),
  effect: "edit",
});

export const chiptuneDeleteSongs = defineAgentTool({
  name: "chiptune_delete_songs",
  title: "Delete songs",
  description: "Delete songs from the library; the user confirms first. Built-in songs cannot be deleted.",
  inputSchema: s.object({ ids: s.array(s.string({ minLength: 1 }), { minItems: 1, maxItems: 100 }) }, { required: ["ids"] }),
  effect: "destructive",
  confirm: ({ ids }) => ({
    title: ids.length === 1 ? "Delete this song?" : `Delete ${ids.length} songs?`,
    message: "They are removed from your library, and undo cannot bring them back.",
    confirmLabel: "Delete",
  }),
});

export const LIBRARY_SPECS = [
  chiptuneListSongs,
  chiptuneSetLibraryView,
  chiptuneDuplicateSong,
  chiptuneRenameSong,
  chiptunePinSong,
  chiptuneDeleteSongs,
  chiptuneGoTo,
] as const;

export const AGENT_SURFACES = {
  "/tools/chiptune-studio": LIBRARY_SPECS,
} satisfies AgentSurfaces;
