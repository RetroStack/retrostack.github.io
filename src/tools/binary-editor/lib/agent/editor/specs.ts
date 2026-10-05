/**
 * The agent tools on the Binary ROM Editor's editor page.
 *
 * Byte edits go into the editor's history, so undo brings them back.
 *
 * @module tools/binary-editor/lib/agent/editor/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import type { BookmarkSortBy } from "@/tools/binary-editor/hooks/useBookmarks";
import { binromGoTo } from "@/tools/binary-editor/lib/agent/specs";
import type { DisplayMode } from "@/tools/binary-editor/lib/types";

const OFFSET = s.integer({ minimum: 0, description: "A byte's offset from the start of the document" });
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
  description: "Move the cursor to an offset or an end, as Go To Offset and the shortcuts do.",
  inputSchema: s.object({ offset: OFFSET, to: s.enumOf(["start", "end"]) }),
  effect: "view",
});

export const binromSelectBytes = defineAgentTool({
  name: "binrom_select_bytes",
  title: "Select bytes",
  description: "Select a range, everything or nothing, as the grid and Select All do.",
  inputSchema: s.object({
    start: OFFSET,
    end: s.integer({ minimum: 0, description: "The last selected byte (inclusive)" }),
    all: s.boolean(),
    none: s.boolean(),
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
  binromInspectBytes,
  binromGetChecksums,
  binromSetView,
  binromGoTo,
] as const;

export const AGENT_SURFACES = {
  "/tools/binary-rom-editor/edit": EDIT_SPECS,
} satisfies AgentSurfaces;
