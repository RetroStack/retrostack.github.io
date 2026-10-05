/**
 * The agent tools on the Binary ROM Editor's editor page.
 *
 * Byte edits go into the editor's history, so undo brings them back.
 * Bookmarks do not: removing one is destructive and the user confirms it.
 *
 * @module tools/binary-editor/lib/agent/editor/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { BOOKMARK_COLORS, type BookmarkSortBy } from "@/tools/binary-editor/hooks/useBookmarks";
import { binromGoTo } from "@/tools/binary-editor/lib/agent/specs";
import type { DisplayMode, SearchQueryType } from "@/tools/binary-editor/lib/types";

const OFFSET = s.integer({ minimum: 0, description: "A byte's offset from the start of the document" });
const SEARCH_TYPES = ["hex", "text", "wildcard"] as const satisfies readonly SearchQueryType[];
export const AGENT_BOOKMARK_COLORS = BOOKMARK_COLORS.map((color) => color.name.toLowerCase()) as [string, ...string[]];
/** The most bytes one read returns. */
export const MAX_READ_BYTES = 4096;
const DISPLAY_MODES = ["hex", "decimal", "binary", "octal"] as const satisfies readonly DisplayMode[];
const BOOKMARK_SORTS = ["offset", "name", "created"] as const satisfies readonly BookmarkSortBy[];

export const binromGetDocument = defineAgentTool({
  name: "binrom_get_document",
  title: "Read the open document",
  description: "Read the open document: name, details, size, unsaved changes, and the cursor and selection.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const binromReadBytes = defineAgentTool({
  name: "binrom_read_bytes",
  title: "Read bytes",
  description: "Read bytes from the open document as hex and printable text, as the hex grid shows them.",
  inputSchema: s.object(
    { offset: OFFSET, length: s.integer({ minimum: 1, maximum: MAX_READ_BYTES, description: "Bytes to read (default 256)" }) },
    { required: ["offset"] },
  ),
  effect: "read",
  untrustedOutput: true,
});

export const binromWriteBytes = defineAgentTool({
  name: "binrom_write_bytes",
  title: "Write bytes",
  description: "Overwrite bytes in place, as typing into the hex grid does. One undoable step; the document keeps its size.",
  inputSchema: s.object(
    { offset: OFFSET, hex: s.string({ minLength: 2, maxLength: MAX_READ_BYTES * 3, pattern: "^\\s*[0-9A-Fa-f]{2}(\\s*[0-9A-Fa-f]{2})*\\s*$", description: 'Bytes as hex, e.g. "C3 00 10"' }) },
    { required: ["offset", "hex"] },
  ),
  effect: "edit",
});

export const binromSetCursor = defineAgentTool({
  name: "binrom_set_cursor",
  title: "Move the cursor",
  description: "Move the cursor to an offset, an end, or a bookmark, as Go To Offset and the shortcuts do.",
  inputSchema: s.object({ offset: OFFSET, to: s.enumOf(["start", "end", "next-bookmark", "previous-bookmark"]) }),
  effect: "view",
});

export const binromSelectBytes = defineAgentTool({
  name: "binrom_select_bytes",
  title: "Select bytes",
  description: "Select a range, everything, nothing, or a detected character ROM region, as the grid does.",
  inputSchema: s.object({
    start: OFFSET,
    end: s.integer({ minimum: 0, description: "The last selected byte (inclusive)" }),
    all: s.boolean(),
    none: s.boolean(),
    region: s.integer({ minimum: 0, description: "A region's index from binrom_find_character_roms" }),
  }),
  effect: "view",
});

export const binromCopyBytes = defineAgentTool({
  name: "binrom_copy_bytes",
  title: "Copy the selection",
  description: "Return the selected bytes as the hex text Copy puts on the clipboard.",
  inputSchema: s.object({}),
  effect: "read",
});

export const binromCutBytes = defineAgentTool({
  name: "binrom_cut_bytes",
  title: "Cut the selection",
  description: "Remove the selected bytes, as Cut does, returning them as hex. One undoable step; the document shrinks.",
  inputSchema: s.object({}),
  effect: "edit",
});

export const binromPasteBytes = defineAgentTool({
  name: "binrom_paste_bytes",
  title: "Paste bytes",
  description:
    "Paste bytes as Paste does: in place of the selection, or over the bytes at the cursor up to the end. Hex text is read as bytes, other text as characters.",
  inputSchema: s.object({ text: s.string({ minLength: 1, maxLength: 65536, description: 'What would be on the clipboard, e.g. "C3 00 10" or "HELLO"' }) }, { required: ["text"] }),
  effect: "edit",
});

export const binromSearchBytes = defineAgentTool({
  name: "binrom_search_bytes",
  title: "Search the bytes",
  description: "Search the document for hex bytes, text or a wildcard pattern, as Search does. Selects the first match and lists the matches.",
  inputSchema: s.object(
    {
      pattern: s.string({ minLength: 1, maxLength: 1000, description: 'Hex ("A9 00"), text, or hex with ?? for any byte ("A9 ?? 8D")' }),
      type: s.enumOf(SEARCH_TYPES, { description: "hex, text or wildcard (default hex)" }),
      caseSensitive: s.boolean({ description: "Text only" }),
      wholeWord: s.boolean({ description: "Text only" }),
    },
    { required: ["pattern"] },
  ),
  effect: "view",
});

export const binromSetSearchView = defineAgentTool({
  name: "binrom_set_search_view",
  title: "Move through the matches",
  description: "Go to the next, previous or a numbered search match, or close the results, as the panel does.",
  inputSchema: s.object({ step: s.enumOf(["next", "previous"]), match: s.integer({ minimum: 0 }), clear: s.boolean() }),
  effect: "view",
});

export const binromListBookmarks = defineAgentTool({
  name: "binrom_list_bookmarks",
  title: "List the bookmarks",
  description: "List the open document's bookmarks, in the order the bookmarks panel shows them.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const binromSetBookmark = defineAgentTool({
  name: "binrom_set_bookmark",
  title: "Add or change a bookmark",
  description: "Bookmark an offset, or change the bookmark already there, as the bookmarks panel and Ctrl+B do.",
  inputSchema: s.object(
    {
      offset: OFFSET,
      name: s.string({ minLength: 1, maxLength: 100, description: 'Default "Bookmark at 0x<offset>"' }),
      color: s.enumOf(AGENT_BOOKMARK_COLORS),
      note: s.string({ maxLength: 1000 }),
    },
    { required: ["offset"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const binromRemoveBookmarks = defineAgentTool({
  name: "binrom_remove_bookmarks",
  title: "Remove bookmarks",
  description: "Remove the bookmarks at some offsets, or all of them, as the bookmarks panel does. Undo does not bring them back.",
  inputSchema: s.object({ offsets: s.array(OFFSET, { minItems: 1, maxItems: 100 }), all: s.boolean() }),
  effect: "destructive",
  confirm: ({ offsets, all }) => ({
    title: all ? "Remove every bookmark?" : offsets?.length === 1 ? "Remove this bookmark?" : `Remove ${offsets?.length ?? 0} bookmarks?`,
    message: "Undo does not bring bookmarks back.",
    confirmLabel: "Remove",
  }),
});

export const binromInspectBytes = defineAgentTool({
  name: "binrom_inspect_bytes",
  title: "Inspect bytes",
  description: "Read the bytes at an offset as integers, floats, text and bits, as the Data Inspector does.",
  inputSchema: s.object({ offset: s.integer({ minimum: 0, description: "Default: the selection's start, or the cursor" }) }),
  effect: "read",
  untrustedOutput: true,
});

export const binromGetChecksums = defineAgentTool({
  name: "binrom_get_checksums",
  title: "Checksum the document",
  description: "Calculate the open document's CRC32, MD5, SHA-1 and SHA-256, as the File Info panel shows them.",
  inputSchema: s.object({}),
  effect: "read",
});

export const binromFindCharacterRoms = defineAgentTool({
  name: "binrom_find_character_roms",
  title: "Find character ROMs",
  description: "Look for character ROM regions in the open document, as Character ROM Detection's Analyze does.",
  inputSchema: s.object({}),
  effect: "read",
});

export const binromOpenCharacterRom = defineAgentTool({
  name: "binrom_open_character_rom",
  title: "Open a region in the Character Editor",
  description: "Open a detected character ROM region in the Character ROM Editor, as the region's button does.",
  inputSchema: s.object({ region: s.integer({ minimum: 0, description: "A region's index from binrom_find_character_roms" }) }, { required: ["region"] }),
  effect: "navigate",
});

export const binromSetView = defineAgentTool({
  name: "binrom_set_view",
  title: "Change the editor's view",
  description: "Show the bytes in hex, decimal, binary or octal, or order the bookmarks, as the header and panel do.",
  inputSchema: s.object({ mode: s.enumOf(DISPLAY_MODES), bookmarkSort: s.enumOf(BOOKMARK_SORTS) }),
  effect: "view",
});

export const EDIT_SPECS = [
  binromGetDocument,
  binromReadBytes,
  binromWriteBytes,
  binromSetCursor,
  binromSelectBytes,
  binromCopyBytes,
  binromCutBytes,
  binromPasteBytes,
  binromSearchBytes,
  binromSetSearchView,
  binromListBookmarks,
  binromSetBookmark,
  binromRemoveBookmarks,
  binromInspectBytes,
  binromGetChecksums,
  binromFindCharacterRoms,
  binromOpenCharacterRom,
  binromSetView,
  binromGoTo,
] as const;

export const AGENT_SURFACES = {
  "/tools/binary-rom-editor/edit": EDIT_SPECS,
} satisfies AgentSurfaces;
