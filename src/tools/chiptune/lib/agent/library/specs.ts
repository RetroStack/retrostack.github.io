/**
 * The agent tools on Chiptune Studio's pages around the editor: the song
 * library, a new song, import, a shared link and export.
 *
 * @module tools/chiptune/lib/agent/library/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument } from "@/core/agent/lib/files";
import { deleteConfirm, directionArgument, libraryViewArguments, listFilterArguments, listPageArguments, namesArgument, pinnedArgument } from "@/core/agent/lib/libraryArguments";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { chiptuneDuplicateSong } from "@/tools/chiptune/lib/agent/duplicate";
import { chiptuneGoTo } from "@/tools/chiptune/lib/agent/navigation";
import { SONG_TEMPLATES } from "@/tools/chiptune/lib/content/templates";
import { EXPORT_FORMATS } from "@/tools/chiptune/lib/export/build";
import { SONG_SORT_OPTIONS } from "@/tools/chiptune/lib/library/filters";
import { SONG_NAME_MAX_LENGTH } from "@/tools/chiptune/lib/model/songName";

const SORT_FIELDS = SONG_SORT_OPTIONS.map((option) => option.value) as [string, ...string[]];
const TEMPLATE_IDS = SONG_TEMPLATES.map((template) => template.id) as [string, ...string[]];

/** A song, by the id chiptune_list_songs gives, or by its exact name. */
const SONG_REF = s.string({ minLength: 1, description: "The song's id, or its exact name" });

/** What narrows and orders the library, shared by the list and the view. */
const libraryQuery = {
  search: s.string({ description: "Words in the song's name" }),
  chips: s.array(s.enumOf(["ay", "sid", "ay+sid"]), { description: "Chip combinations to include" }),
  tags: s.array(s.string()),
  authors: s.array(s.string()),
  pinned: pinnedArgument,
  sort: s.enumOf(SORT_FIELDS),
  direction: directionArgument,
};

export const chiptuneListSongs = defineAgentTool({
  name: "chiptune_list_songs",
  title: "List the songs",
  description: "List the songs in the library, filtered and sorted like the library page. Returns each song's id for the other tools.",
  inputSchema: s.object({
    ...libraryQuery,
    ...listFilterArguments,
    ...listPageArguments("Songs"),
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
    ...libraryViewArguments,
  }),
  effect: "view",
  untrustedOutput: true,
});

export const chiptuneRenameSong = defineAgentTool({
  name: "chiptune_rename_song",
  title: "Rename a song",
  description: "Rename a song in the library. Built-in songs cannot be renamed; duplicate one first.",
  inputSchema: s.object({ id: SONG_REF, name: s.string({ minLength: 1, maxLength: SONG_NAME_MAX_LENGTH }) }, { required: ["id", "name"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneUpdateSong = defineAgentTool({
  name: "chiptune_update_song",
  title: "Change a song's details",
  description:
    "Change a song's details: its name, description, author or tags, as Edit Metadata does. Only what is given changes; an empty description or author takes it away. Built-in songs cannot be changed; duplicate one first.",
  inputSchema: s.object(
    {
      id: SONG_REF,
      name: s.string({ minLength: 1, maxLength: SONG_NAME_MAX_LENGTH }),
      description: s.string({ maxLength: 2000 }),
      author: s.string({ maxLength: 200 }),
      tags: namesArgument("Replaces the tags"),
    },
    { required: ["id"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptunePinSong = defineAgentTool({
  name: "chiptune_pin_song",
  title: "Pin a song",
  description: "Pin a song to the top of the library, or unpin it.",
  inputSchema: s.object({ id: SONG_REF, pinned: s.boolean() }, { required: ["id", "pinned"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneDeleteSongs = defineAgentTool({
  name: "chiptune_delete_songs",
  title: "Delete songs",
  description: "Delete songs from the library; the user confirms first. Built-in songs cannot be deleted.",
  inputSchema: s.object({ ids: s.array(SONG_REF, { minItems: 1, maxItems: 100 }) }, { required: ["ids"] }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: deleteConfirm("song", "songs"),
});

export const chiptuneListTemplates = defineAgentTool({
  name: "chiptune_list_templates",
  title: "List the templates",
  description: "List the templates a new song can start from, with what each arrangement holds.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: false,
});

export const chiptuneCreateSong = defineAgentTool({
  name: "chiptune_create_song",
  title: "Create a song",
  description: "Create a song from a template, as the New Song page does, and open it in the editor.",
  inputSchema: s.object(
    {
      template: s.enumOf(TEMPLATE_IDS),
      name: s.string({ description: 'The song\'s name (default "Untitled Song")', maxLength: SONG_NAME_MAX_LENGTH }),
      bpm: s.integer({ description: "Tempo in beats per minute (default 120)", minimum: 40, maximum: 300 }),
    },
    { required: ["template"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const chiptuneImportSong = defineAgentTool({
  name: "chiptune_import_song",
  title: "Import a song",
  description:
    "Import a .rsong.json file, a MIDI file or a share link as a new song, and open it. A song that needed repairing, or a MIDI file with more than a chip song holds, is held back with the list of what changed until repair is true.",
  inputSchema: s.object({
    file: fileArgument("The .rsong.json file, or a Standard MIDI File (.mid, as base64)"),
    link: s.string({ description: "A share link, instead of a file", minLength: 1 }),
    repair: s.boolean({ description: "Import a song that needed repairing, or a MIDI file as far as it fits (default false)" }),
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneGetSharedSong = defineAgentTool({
  name: "chiptune_get_shared_song",
  title: "Read the shared song",
  description: "Read the song carried in this page's share link: its name, chips, tracks and length.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const chiptunePlaySharedSong = defineAgentTool({
  name: "chiptune_play_shared_song",
  title: "Play the shared song",
  description:
    "Play or stop the song this page's share link carries, as its Play button does, without saving it. A browser starts audio only after the user has clicked the page: before that the call fails with needs-user-gesture.",
  inputSchema: s.object({ action: s.enumOf(["play", "stop"]) }, { required: ["action"] }),
  effect: "view",
  untrustedOutput: false,
});

export const chiptuneSaveSharedSong = defineAgentTool({
  name: "chiptune_save_shared_song",
  title: "Save the shared song",
  description: "Add the song from this page's share link to the library, and open it in the editor.",
  inputSchema: s.object({}),
  effect: "edit",
  untrustedOutput: false,
});

export const chiptuneGetExportOptions = defineAgentTool({
  name: "chiptune_get_export_options",
  title: "Read the export options",
  description:
    "Read what exporting this song would produce: its length, each WAV size, and what a VGM holds. Each track a VGM leaves out is exported beside it as a register dump (CSV). A page opened for several songs lists them under songs, each with its id.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const chiptuneExportSong = defineAgentTool({
  name: "chiptune_export_song",
  title: "Export the song",
  description:
    "Export the song as WAV, WAV stems, MIDI or VGM (plus register dumps), as the Export button does. A VGM comes with a register dump (CSV) of each track it cannot hold. WAV needs download: true; MIDI and VGM come back as files unless downloaded. A page opened for several songs exports each in turn.",
  inputSchema: s.object(
    {
      format: s.enumOf(EXPORT_FORMATS),
      bitDepth: s.enumOf(["8", "16", "24"], { description: "WAV only (default 16)" }),
      download: downloadArgument,
      ids: s.array(s.string({ minLength: 1 }), { description: "Of several songs on the page, the ones to export, by id or exact name (default: all)" }),
    },
    { required: ["format"] },
  ),
  effect: "export",
  untrustedOutput: true,
});

export const LIBRARY_SPECS = [
  chiptuneListSongs,
  chiptuneSetLibraryView,
  chiptuneDuplicateSong,
  chiptuneRenameSong,
  chiptuneUpdateSong,
  chiptunePinSong,
  chiptuneDeleteSongs,
  chiptuneGoTo,
] as const;
export const NEW_SONG_SPECS = [chiptuneListTemplates, chiptuneCreateSong, chiptuneGoTo] as const;
export const IMPORT_SPECS = [chiptuneImportSong, chiptuneGoTo] as const;
export const SHARED_SPECS = [chiptuneGetSharedSong, chiptunePlaySharedSong, chiptuneSaveSharedSong, chiptuneGoTo] as const;
export const EXPORT_SPECS = [chiptuneGetExportOptions, chiptuneExportSong, chiptuneGoTo] as const;

export const AGENT_SURFACES = {
  "/tools/chiptune-studio": LIBRARY_SPECS,
  "/tools/chiptune-studio/new": NEW_SONG_SPECS,
  "/tools/chiptune-studio/import": IMPORT_SPECS,
  "/tools/chiptune-studio/shared": SHARED_SPECS,
  "/tools/chiptune-studio/export": EXPORT_SPECS,
} satisfies AgentSurfaces;
