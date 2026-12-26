/**
 * The agent tools on the Binary ROM Editor's editor page.
 *
 * Byte edits go into the editor's history, so undo brings them back.
 * Bookmarks do not: removing one is destructive and the user confirms it.
 * Neither do resetting the document, clearing its history, restoring or
 * deleting a snapshot, opening a file over unsaved changes, or deleting the
 * document; each asks the user first.
 *
 * @module tools/binary-editor/lib/agent/editor/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { OPEN_FILE_OVER_CHANGES, RESET_TO_LAST_SAVED } from "@/tools/binary-editor/lib/confirmQuestions";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { BOOKMARK_COLORS, type BookmarkSortBy } from "@/tools/binary-editor/lib/types";
import { downloadArgument, fileArgument } from "@/core/agent/lib/files";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";
import { formatFileSize } from "@/core/lib/utils/formatting";
import {
  binromDeleteDocuments,
  binromDuplicateDocument,
  binromGoTo,
  binromUpdateDocument,
} from "@/tools/binary-editor/lib/agent/specs";
import type { DisplayMode, EndianMode, SearchQueryType } from "@/tools/binary-editor/lib/types";

const OFFSET = s.integer({ minimum: 0, description: "A byte's offset from the start of the document" });
const SEARCH_TYPES = ["hex", "text", "wildcard"] as const satisfies readonly SearchQueryType[];
export const AGENT_BOOKMARK_COLORS = BOOKMARK_COLORS.map((color) => color.name.toLowerCase()) as [string, ...string[]];
/** The most bytes one read returns. */
export const MAX_READ_BYTES = 4096;
const DISPLAY_MODES = ["hex", "decimal", "binary", "octal"] as const satisfies readonly DisplayMode[];
const BOOKMARK_SORTS = ["offset", "name", "created"] as const satisfies readonly BookmarkSortBy[];
const ENDIAN_MODES = ["little", "big"] as const satisfies readonly EndianMode[];

export const binromGetDocument = defineAgentTool({
  name: "binrom_get_document",
  title: "Read the open document",
  description:
    "Read the open document: name, details, size, unsaved changes, cursor and selection. `modifiedBytes` counts the bytes that differ from the saved copy; `inLibrary` is false for a file opened and not yet saved.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const binromReadBytes = defineAgentTool({
  name: "binrom_read_bytes",
  title: "Read bytes",
  description: "Read bytes as hex and printable text. As the hex grid shows them.",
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
  description:
    "Overwrite, insert or delete bytes at an offset. Overwrite keeps the size, as typing into the hex grid does; insert and delete change it. One undoable step.",
  inputSchema: s.object(
    {
      offset: OFFSET,
      hex: s.string({ minLength: 2, maxLength: MAX_READ_BYTES * 3, pattern: "^\\s*[0-9A-Fa-f]{2}(\\s*[0-9A-Fa-f]{2})*\\s*$", description: 'Bytes as hex, e.g. "C3 00 10". For overwrite and insert.' }),
      op: s.enumOf(["overwrite", "insert", "delete"], { description: "Default overwrite. insert puts the bytes before offset (the size is a valid offset: it appends); delete removes length bytes from offset." }),
      length: s.integer({ minimum: 1, maximum: MAX_FILE_SIZE, description: "How many bytes to delete. For delete only." }),
    },
    { required: ["offset"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const binromSetCursor = defineAgentTool({
  name: "binrom_set_cursor",
  title: "Move the cursor",
  description: "Move the cursor to an offset, an end or a bookmark. As Go To Offset and the shortcuts do.",
  inputSchema: s.object({ offset: OFFSET, to: s.enumOf(["start", "end", "next-bookmark", "previous-bookmark"]) }),
  effect: "view",
  untrustedOutput: false,
});

export const binromSelectBytes = defineAgentTool({
  name: "binrom_select_bytes",
  title: "Select bytes",
  description: "Select a range, everything, nothing, or a character ROM region. As the grid and its panel do.",
  inputSchema: s.object({
    start: OFFSET,
    end: s.integer({ minimum: 0, description: "The last selected byte (inclusive)" }),
    all: s.boolean(),
    none: s.boolean(),
    region: s.integer({ minimum: 0, description: "A region's index from binrom_find_character_roms" }),
  }),
  effect: "view",
  untrustedOutput: false,
});

export const binromCopyBytes = defineAgentTool({
  name: "binrom_copy_bytes",
  title: "Copy the selection",
  description: "Return the selected bytes as hex text, or as the text they spell. What Copy and Copy as ASCII put on the clipboard.",
  inputSchema: s.object({ as: s.enumOf(["hex", "ascii"], { description: "hex (default), or ascii: printable characters, with a dot for every other byte" }) }),
  effect: "read",
  untrustedOutput: true,
});

export const binromCutBytes = defineAgentTool({
  name: "binrom_cut_bytes",
  title: "Cut the selection",
  description: "Remove the selected bytes and return them as hex. As Cut does: one undoable step; the document shrinks.",
  inputSchema: s.object({}),
  effect: "edit",
  untrustedOutput: true,
});

export const binromPasteBytes = defineAgentTool({
  name: "binrom_paste_bytes",
  title: "Paste bytes",
  description:
    "Paste bytes over the selection or at the cursor. As Paste does; at the cursor it stops at the end. Hex text is read as bytes, other text as characters. With mode insert, as Paste Insert does: nothing is overwritten and the document grows.",
  inputSchema: s.object(
    {
      text: s.string({ minLength: 1, maxLength: 65536, description: 'What would be on the clipboard, e.g. "C3 00 10" or "HELLO"' }),
      mode: s.enumOf(["overwrite", "insert"], { description: "Default overwrite. insert puts the bytes before the selection, or at the cursor." }),
    },
    { required: ["text"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const binromSearchBytes = defineAgentTool({
  name: "binrom_search_bytes",
  title: "Search the bytes",
  description: "Search for hex bytes, text or a wildcard pattern. As Search does: selects the first match and lists them all.",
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
  untrustedOutput: true,
});

export const binromSetSearchView = defineAgentTool({
  name: "binrom_set_search_view",
  title: "Move through the matches",
  description: "Go to the next, previous or a numbered search match, or close the results. As the results panel does.",
  inputSchema: s.object({ step: s.enumOf(["next", "previous"]), match: s.integer({ minimum: 0 }), clear: s.boolean() }),
  effect: "view",
  untrustedOutput: false,
});

export const binromListBookmarks = defineAgentTool({
  name: "binrom_list_bookmarks",
  title: "List the bookmarks",
  description: "List the bookmarks. In the order the bookmarks panel shows them.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const binromSetBookmark = defineAgentTool({
  name: "binrom_set_bookmark",
  title: "Add or change a bookmark",
  description: "Bookmark an offset, or change the bookmark there. As the bookmarks panel and Ctrl+B do.",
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
  description: "Remove bookmarks at offsets, or all of them. As the bookmarks panel does; undo does not bring them back.",
  inputSchema: s.object({ offsets: s.array(OFFSET, { minItems: 1, maxItems: 100 }), all: s.boolean() }),
  effect: "destructive",
  untrustedOutput: false,
  confirm: ({ offsets, all }) => ({
    title: all ? "Remove every bookmark?" : offsets?.length === 1 ? "Remove this bookmark?" : `Remove ${offsets?.length ?? 0} bookmarks?`,
    message: "Undo does not bring bookmarks back.",
    confirmLabel: "Remove",
  }),
});

export const binromInspectBytes = defineAgentTool({
  name: "binrom_inspect_bytes",
  title: "Inspect bytes",
  description: "Read bytes as integers, floats, text and bits. As the Data Inspector does at the cursor or selection.",
  inputSchema: s.object({ offset: s.integer({ minimum: 0, description: "Default: the selection's start, or the cursor" }) }),
  effect: "read",
  untrustedOutput: true,
});

export const binromGetChecksums = defineAgentTool({
  name: "binrom_get_checksums",
  title: "Checksum the document",
  description:
    "Calculate the CRC32, MD5, SHA-1 and SHA-256 of the document, or of a region given start and end. As the File Info panel and the Checksums dialog show them.",
  inputSchema: s.object({
    start: s.integer({ minimum: 0, description: "The region's first byte. With end; leave both out for the whole document." }),
    end: s.integer({ minimum: 0, description: "The region's last byte, included" }),
  }),
  effect: "read",
  untrustedOutput: false,
});

export const binromFindCharacterRoms = defineAgentTool({
  name: "binrom_find_character_roms",
  title: "Find character ROMs",
  description: "Find character ROM regions in the document. As Character ROM Detection's Analyze does.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: false,
});

export const binromOpenCharacterRom = defineAgentTool({
  name: "binrom_open_character_rom",
  title: "Open a region in the Character ROM Editor",
  description: "Open a found character ROM region in the Character ROM Editor. As the region's button does.",
  inputSchema: s.object({ region: s.integer({ minimum: 0, description: "A region's index from binrom_find_character_roms" }) }, { required: ["region"] }),
  effect: "navigate",
  untrustedOutput: false,
});

export const binromListRegions = defineAgentTool({
  name: "binrom_list_regions",
  title: "List the regions",
  description:
    "List the document's named regions, and the built-in ROM templates that fit it. A template is `identified` when the file's own bytes say so, and a guess from its size and name otherwise.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const binromSetRegions = defineAgentTool({
  name: "binrom_set_regions",
  title: "Lay out or remove the regions",
  description:
    "Lay a built-in ROM template out as the document's regions, or remove them. As File Info's Apply and Remove Regions do; a template replaces the regions there are.",
  inputSchema: s.object({
    template: s.string({ minLength: 1, maxLength: 80, description: "A template's id from binrom_list_regions" }),
    clear: s.boolean({ description: "Remove the document's regions" }),
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const binromSetView = defineAgentTool({
  name: "binrom_set_view",
  title: "Change the editor's view",
  description:
    "Show bytes in hex, decimal, binary or octal, lay out the grid, or order the bookmarks. As the header and panels do; `endian` is the Data Inspector's LE and BE, and the rest is the header's View control.",
  inputSchema: s.object({
    mode: s.enumOf(DISPLAY_MODES),
    endian: s.enumOf(ENDIAN_MODES, { description: "The byte order multi-byte values are read in (binrom_inspect_bytes)" }),
    bookmarkSort: s.enumOf(BOOKMARK_SORTS),
    bytesPerRow: s.integer({ minimum: 8, maximum: 32, description: "Bytes to a row: 8, 16 or 32" }),
    grouping: s.integer({ minimum: 1, maximum: 8, description: "Bytes to a group, with a gap between groups: 1, 2, 4 or 8" }),
    ascii: s.boolean({ description: "Show the ASCII column" }),
    offsets: s.boolean({ description: "Show the offset column" }),
    offsetBase: s.enumOf(["hex", "decimal"], { description: "The base offsets are written in, in the grid and the status bar" }),
    uppercase: s.boolean({ description: "Write hex letters in upper case" }),
  }),
  effect: "view",
  untrustedOutput: false,
});

export const binromSaveDocument = defineAgentTool({
  name: "binrom_save_document",
  title: "Save the document",
  description: "Save the document's changes to the library. As Save does.",
  inputSchema: s.object({}),
  effect: "edit",
  untrustedOutput: true,
});

export const binromSaveDocumentAs = defineAgentTool({
  name: "binrom_save_document_as",
  title: "Save as a new document",
  description: "Save the document as a new one and open that. As Save As does, with the changes.",
  inputSchema: s.object(
    { name: s.string({ minLength: 1, maxLength: 200 }), description: s.string({ maxLength: 2000, description: "Default: the document's own" }) },
    { required: ["name"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const binromResetDocument = defineAgentTool({
  name: "binrom_reset_document",
  title: "Discard the changes",
  description: "Discard every change since the document was last saved. As Reset does; undo cannot bring them back.",
  inputSchema: s.object({}),
  effect: "destructive",
  untrustedOutput: false,
  confirm: () => RESET_TO_LAST_SAVED,
});

export const binromGetHistory = defineAgentTool({
  name: "binrom_get_history",
  title: "Read the history",
  description: "List the editor's history and the current step. Oldest first, as the history slider shows.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const binromMoveHistory = defineAgentTool({
  name: "binrom_move_history",
  title: "Undo, redo or jump",
  description: "Undo, redo, or jump to a history step. As the toolbar, shortcuts and history slider do.",
  inputSchema: s.object(
    { action: s.enumOf(["undo", "redo", "jump"]), index: s.integer({ minimum: 0, description: "The step to jump to, from binrom_get_history" }) },
    { required: ["action"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const binromClearHistory = defineAgentTool({
  name: "binrom_clear_history",
  title: "Clear the history",
  description: "Clear the undo and redo history. As Clear History does; the bytes stay as they are.",
  inputSchema: s.object({}),
  effect: "destructive",
  untrustedOutput: false,
  confirm: () => ({ title: "Clear the history?", message: "Undo and redo will have nothing to go back to.", confirmLabel: "Clear History" }),
});

const SNAPSHOT = s.string({ minLength: 1, maxLength: 200, description: "A snapshot's id, or its exact name" });

export const binromListSnapshots = defineAgentTool({
  name: "binrom_list_snapshots",
  title: "List the snapshots",
  description: "List the document's snapshots. Newest first, as the Snapshots dialog does.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const binromCreateSnapshot = defineAgentTool({
  name: "binrom_create_snapshot",
  title: "Save a snapshot",
  description: "Save the bytes as a named snapshot. As the Snapshots dialog does.",
  inputSchema: s.object({ name: s.string({ minLength: 1, maxLength: 100 }), description: s.string({ maxLength: 500 }) }, { required: ["name"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const binromRestoreSnapshot = defineAgentTool({
  name: "binrom_restore_snapshot",
  title: "Restore a snapshot",
  description: "Put a snapshot's bytes back. As Restore does: one step that undo takes back, and unsaved until saved.",
  inputSchema: s.object({ id: SNAPSHOT }, { required: ["id"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const binromRenameSnapshot = defineAgentTool({
  name: "binrom_rename_snapshot",
  title: "Rename a snapshot",
  description: "Rename a snapshot. As the Snapshots dialog does.",
  inputSchema: s.object({ id: SNAPSHOT, name: s.string({ minLength: 1, maxLength: 100 }) }, { required: ["id", "name"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const binromDeleteSnapshot = defineAgentTool({
  name: "binrom_delete_snapshot",
  title: "Delete a snapshot",
  description: "Delete a snapshot, or all of the document's. As the Snapshots dialog does; undo cannot bring them back. Give id or all.",
  inputSchema: s.object({ id: SNAPSHOT, all: s.boolean({ description: "Every snapshot of the document, as Delete All does" }) }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: () => ({ title: "Delete this snapshot?", message: "Undo cannot bring it back.", confirmLabel: "Delete" }),
});

export const binromShareDocument = defineAgentTool({
  name: "binrom_share_document",
  title: "Make a share link",
  description: "Make a link that carries the document's bytes. As Share does, or says why it would be too long.",
  inputSchema: s.object({}),
  effect: "export",
  untrustedOutput: true,
});

export const binromDownloadDocument = defineAgentTool({
  name: "binrom_download_document",
  title: "Download the bytes",
  description: "Return the document's bytes as a file, or only the selected ones. As Export and Export Selection do: inline up to 64 KB, or saved with download.",
  inputSchema: s.object({ selection: s.boolean({ description: "Only the selected bytes, in a file named for where they are from" }), download: downloadArgument }),
  effect: "export",
  untrustedOutput: true,
});

export const binromOpenExport = defineAgentTool({
  name: "binrom_open_export",
  title: "Open the document's exporter",
  description:
    "Open the open document's export page: Intel HEX, S-record, a C array or assembly. As Export As does: unsaved changes are saved first, and a file not in the library yet is refused until it is saved.",
  inputSchema: s.object({}),
  effect: "navigate",
  untrustedOutput: false,
});

export const binromOpenRomExport = defineAgentTool({
  name: "binrom_open_rom_export",
  title: "Open ROM Export with the document",
  description:
    "Open ROM Export with the open document as its ROM, to lay it out with others into one image. As ROM Export does in the toolbar: unsaved changes are saved first, and a file not in the library yet is refused until it is saved. That page's romexport tools replace these; its way back leads here.",
  inputSchema: s.object({}),
  effect: "navigate",
  untrustedOutput: false,
});

export const binromLoadFile = defineAgentTool({
  name: "binrom_load_file",
  title: "Open a file here",
  description:
    "Open a ROM file in place of the document. As Open File does; unsaved changes are lost. An Intel HEX or S-record file opens as the bytes it describes.",
  inputSchema: s.object({ file: fileArgument(`The ROM file, up to ${formatFileSize(MAX_FILE_SIZE)}`) }, { required: ["file"] }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: () => OPEN_FILE_OVER_CHANGES,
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
  binromListRegions,
  binromSetRegions,
  binromSetView,
  binromSaveDocument,
  binromSaveDocumentAs,
  binromUpdateDocument,
  binromDuplicateDocument,
  binromDeleteDocuments,
  binromResetDocument,
  binromGetHistory,
  binromMoveHistory,
  binromClearHistory,
  binromListSnapshots,
  binromCreateSnapshot,
  binromRestoreSnapshot,
  binromRenameSnapshot,
  binromDeleteSnapshot,
  binromShareDocument,
  binromDownloadDocument,
  binromOpenExport,
  binromOpenRomExport,
  binromLoadFile,
  binromGoTo,
] as const;

export const AGENT_SURFACES = {
  "/tools/binary-rom-editor/edit": EDIT_SPECS,
} satisfies AgentSurfaces;
