/**
 * The editor page's agent tools, bound to the hooks its grid and panels use:
 * the editor for bytes, cursor, selection and clipboard edits, the search,
 * the bookmarks, and the analyses the side panels run.
 *
 * @module tools/binary-editor/views/edit/useEditAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { formatInspectorValue, getDataTypesForEndian, inspectBytes } from "@/tools/binary-editor/hooks/useDataInspector";
import type { UseBinaryEditorResult } from "@/tools/binary-editor/hooks/useBinaryEditor";
import type { UseBinarySearchResult } from "@/tools/binary-editor/hooks/useBinarySearch";
import { BOOKMARK_COLORS, type UseBookmarksResult } from "@/tools/binary-editor/hooks/useBookmarks";
import { EDIT_SPECS, MAX_READ_BYTES } from "@/tools/binary-editor/lib/agent/editor/specs";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { calculateAllChecksums } from "@/tools/binary-editor/lib/analysis/checksum";
import { detectCharacterRomRegions, PANEL_DETECTION_OPTIONS } from "@/tools/binary-editor/lib/analysis/characterRom";
import type { ByteSelection, DataInspectorValues } from "@/tools/binary-editor/lib/types";
import { bytesFromClipboardText, hexForClipboard } from "@/tools/binary-editor/lib/utils/clipboard";
import { navigateToCharacterEditor } from "@/tools/binary-editor/lib/utils/crossNavigation";
import { formatFileSize } from "@/tools/binary-editor/lib/utils/formatting";
import { SESSION_TRANSFER_LIMIT } from "@/tools/binary-editor/lib/storage/keys";

export interface EditAgentState {
  editor: UseBinaryEditorResult;
  search: UseBinarySearchResult;
  bookmarks: UseBookmarksResult;
  /** The page's own byte edit, as the grid commits a typed byte. */
  editByte(offset: number, value: number): void;
  /** The Character ROM panel's region selection: highlight, cursor and selection. */
  selectRegion(start: number, end: number): void;
  push(href: string): void;
}

const hex = (offset: number) => `0x${offset.toString(16).toUpperCase()}`;
const printable = (bytes: Uint8Array) => Array.from(bytes, (byte) => (byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : ".")).join("");
const describeSelection = (selection: ByteSelection | null) => {
  if (!selection) return null;
  const start = Math.min(selection.start, selection.end);
  const end = Math.max(selection.start, selection.end);
  return { start, end, length: end - start + 1 };
};

export function useEditAgentTools(state: EditAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const editor = () => {
    const { editor } = latest.current;
    if (!editor.document) throw new AgentToolError("not-found", "No document is open.");
    return editor;
  };
  const withBytes = () => {
    const open = editor();
    if (open.data.length === 0) throw new AgentToolError("conflict", "The document is empty; open a file first.");
    return open;
  };
  const inBounds = (offset: number, what = "Offset") => {
    const size = withBytes().data.length;
    if (offset >= size) throw new AgentToolError("invalid-input", `${what} ${hex(offset)} is past the end; the document has ${size} bytes.`);
  };
  const where = () => {
    const { cursorOffset, selection } = latest.current.editor;
    return { cursor: cursorOffset, selection: describeSelection(selection) };
  };
  const regions = () => detectCharacterRomRegions(withBytes().data, PANEL_DETECTION_OPTIONS);
  const region = (index: number) => {
    const found = regions();
    if (index >= found.length) throw new AgentToolError("invalid-input", found.length ? `There are ${found.length} regions; the last is ${found.length - 1}.` : "No character ROM regions detected");
    return found[index]!;
  };
  const describeBookmark = ({ offset, name, color, note }: { offset: number; name: string; color?: string; note?: string }) => ({
    offset,
    name,
    ...(color && { color: BOOKMARK_COLORS.find((known) => known.value === color)?.name.toLowerCase() ?? color }),
    ...(note && { note }),
  });

  useAgentTools(
    EDIT_SPECS,
    {
      binrom_get_document: () => {
        const { document, data, isDirty, undoCount, redoCount, displaySettings } = editor();
        const { metadata } = document!;
        return {
          id: document!.id,
          name: document!.name,
          ...(metadata.fileName && { fileName: metadata.fileName }),
          size: data.length,
          unsavedChanges: isDirty,
          ...(metadata.isBuiltIn && { readOnly: true }),
          ...(metadata.description && { description: metadata.description }),
          ...(metadata.manufacturer && { manufacturer: metadata.manufacturer }),
          ...(metadata.system && { system: metadata.system }),
          ...(metadata.chip && { chip: metadata.chip }),
          ...(metadata.locale && { locale: metadata.locale }),
          ...(metadata.source && { source: metadata.source }),
          ...(metadata.tags?.length && { tags: metadata.tags }),
          bookmarks: latest.current.bookmarks.count,
          regions: document!.regions.length,
          ...where(),
          undo: undoCount,
          redo: redoCount,
          displayMode: displaySettings.mode,
        };
      },
      binrom_read_bytes: ({ offset, length = 256 }) => {
        inBounds(offset);
        const bytes = latest.current.editor.data.subarray(offset, Math.min(offset + length, offset + MAX_READ_BYTES));
        return { offset, length: bytes.length, hex: hexForClipboard(bytes), text: printable(bytes) };
      },
      binrom_write_bytes: ({ offset, hex: text }, ctx) => {
        const bytes = bytesFromClipboardText(text);
        inBounds(offset);
        inBounds(offset + bytes.length - 1, "The last byte, at");
        ctx.commit(() => {
          if (bytes.length === 1) latest.current.editByte(offset, bytes[0]!);
          else latest.current.editor.overwrite(offset, bytes, `Edit ${bytes.length} bytes at ${hex(offset)}`);
        });
        return { offset, length: bytes.length };
      },
      binrom_set_cursor: ({ offset, to }, ctx) => {
        if ((offset === undefined) === (to === undefined)) throw new AgentToolError("invalid-input", "Give offset or to, not both.");
        const open = withBytes();
        let target = offset;
        if (target !== undefined) inBounds(target);
        else if (to === "start") target = 0;
        else if (to === "end") target = Math.max(0, open.data.length - 1);
        else {
          const { bookmarks } = latest.current;
          const next = to === "next-bookmark" ? bookmarks.getNextBookmark(open.cursorOffset) : bookmarks.getPrevBookmark(open.cursorOffset);
          if (!next) throw new AgentToolError("conflict", "There is no bookmark that way.");
          target = next.offset;
        }
        ctx.commit(() => latest.current.editor.setCursorOffset(target));
        return where();
      },
      binrom_select_bytes: ({ start, end, all, none, region: index }, ctx) => {
        const ways = [start !== undefined || end !== undefined, all, none, index !== undefined].filter(Boolean).length;
        if (ways !== 1) throw new AgentToolError("invalid-input", "Give start and end, all, none or region.");
        if (all) ctx.commit(() => latest.current.editor.selectAll());
        else if (none) ctx.commit(() => latest.current.editor.clearSelection());
        else if (index !== undefined) {
          const { startOffset, endOffset } = region(index);
          ctx.commit(() => latest.current.selectRegion(startOffset, endOffset));
        } else {
          if (start === undefined || end === undefined) throw new AgentToolError("invalid-input", "Give both start and end.");
          if (end < start) throw new AgentToolError("invalid-input", "end comes before start.");
          inBounds(end, "end");
          ctx.commit(() => latest.current.editor.selectRange(start, end));
        }
        return where();
      },
      binrom_copy_bytes: () => {
        const bytes = withBytes().getSelectedBytes();
        if (bytes.length === 0) throw new AgentToolError("conflict", "Nothing is selected (binrom_select_bytes).");
        return { length: bytes.length, hex: hexForClipboard(bytes) };
      },
      binrom_cut_bytes: (_input, ctx) => {
        if (!withBytes().selection) throw new AgentToolError("conflict", "Nothing is selected (binrom_select_bytes).");
        const bytes = ctx.commit(() => latest.current.editor.cutSelection());
        return { length: bytes.length, hex: hexForClipboard(bytes), size: latest.current.editor.data.length };
      },
      binrom_paste_bytes: ({ text }, ctx) => {
        const { selection, cursorOffset, data } = editor();
        const bytes = bytesFromClipboardText(text);
        // Over a selection the paste replaces it whole; at the cursor it overwrites, and stops at the end.
        const written = selection ? bytes.length : Math.min(bytes.length, data.length - cursorOffset);
        ctx.commit(() => latest.current.editor.pasteData(bytes));
        return { length: written, ...(written < bytes.length && { droppedPastEnd: bytes.length - written }), size: latest.current.editor.data.length, ...where() };
      },
      binrom_search_bytes: async ({ pattern, type = "hex", caseSensitive = false, wholeWord = false }, ctx) => {
        withBytes();
        ctx.commit(() => latest.current.search.setQuery({ pattern, type, caseSensitive, wholeWord }));
        if (!latest.current.search.isValidPattern) throw new AgentToolError("invalid-input", `"${pattern}" is not a valid ${type} pattern.`);
        ctx.commit(() => latest.current.search.search());
        await ctx.waitFor(() => {
          const { results, isSearching } = latest.current.search;
          return !isSearching && results !== null && results.query.pattern === pattern && results.query.type === type;
        }, { what: "the search" });
        const { results, currentIndex } = latest.current.search;
        return {
          matches: results!.matches.length,
          current: currentIndex,
          offsets: results!.matches.slice(0, 100).map((match) => match.offset),
          ...where(),
        };
      },
      binrom_set_search_view: ({ step, match, clear }, ctx) => {
        const ways = [step, match, clear].filter((value) => value !== undefined).length;
        if (ways !== 1) throw new AgentToolError("invalid-input", "Give one of step, match or clear.");
        const { results } = latest.current.search;
        if (!results) throw new AgentToolError("conflict", "There are no search results (binrom_search_bytes).");
        if (clear) {
          ctx.commit(() => latest.current.search.clear());
          return { cleared: true };
        }
        if (results.matches.length === 0) throw new AgentToolError("conflict", "The search found nothing.");
        if (match !== undefined && match >= results.matches.length) throw new AgentToolError("invalid-input", `There are ${results.matches.length} matches; the last is ${results.matches.length - 1}.`);
        ctx.commit(() => {
          const { search } = latest.current;
          if (match !== undefined) search.goToMatch(match);
          else if (step === "next") search.nextMatch();
          else search.previousMatch();
        });
        return { current: latest.current.search.currentIndex, matches: results.matches.length, ...where() };
      },
      binrom_list_bookmarks: () => {
        editor();
        return { bookmarks: latest.current.bookmarks.sortedBookmarks.map(describeBookmark) };
      },
      binrom_set_bookmark: ({ offset, name, color, note }, ctx) => {
        inBounds(offset);
        const colorValue = color && BOOKMARK_COLORS.find((known) => known.name.toLowerCase() === color)!.value;
        const existing = latest.current.bookmarks.getBookmarkAtOffset(offset);
        if (existing) {
          ctx.commit(() =>
            latest.current.bookmarks.updateBookmark(existing.id, {
              ...(name !== undefined && { name }),
              ...(colorValue && { color: colorValue }),
              ...(note !== undefined && { note }),
            }),
          );
        } else {
          if (latest.current.bookmarks.isMaxReached) throw new AgentToolError("conflict", "The document has as many bookmarks as it can hold.");
          ctx.commit(() => latest.current.bookmarks.addBookmark(offset, name ?? `Bookmark at ${hex(offset)}`, colorValue, note));
        }
        return describeBookmark(latest.current.bookmarks.getBookmarkAtOffset(offset)!);
      },
      binrom_remove_bookmarks: {
        run: ({ offsets, all }, ctx) => {
          if ((offsets === undefined) === !all) throw new AgentToolError("invalid-input", "Give offsets or all.");
          const { bookmarks } = latest.current;
          if (all) {
            const removed = bookmarks.count;
            ctx.commit(() => latest.current.bookmarks.clearBookmarks());
            return { removed };
          }
          const found = offsets!.map((offset) => bookmarks.getBookmarkAtOffset(offset));
          const missing = offsets!.filter((_, i) => !found[i]);
          if (missing.length) throw new AgentToolError("not-found", `No bookmark at ${missing.map(hex).join(", ")}.`);
          ctx.commit(() => found.forEach((bookmark) => latest.current.bookmarks.removeBookmark(bookmark!.id)));
          return { removed: found.length };
        },
        // Ask only about bookmarks that are there; otherwise the call fails without a question.
        needsConfirm: ({ offsets, all }) =>
          all ? latest.current.bookmarks.count > 0 : (offsets ?? []).every((offset) => latest.current.bookmarks.hasBookmarkAt(offset)),
      },
      binrom_inspect_bytes: ({ offset }) => {
        const open = withBytes();
        const at = offset ?? describeSelection(open.selection)?.start ?? open.cursorOffset;
        inBounds(at);
        const values = inspectBytes(open.data, at);
        return {
          offset: at,
          available: open.data.length - at,
          endian: open.displaySettings.endianMode,
          // The panel's rows, in its order and with its labels.
          values: Object.fromEntries(
            Object.values(getDataTypesForEndian(open.displaySettings.endianMode))
              .flat()
              .map(({ key, label }) => [label, formatInspectorValue(values, key as keyof DataInspectorValues)]),
          ),
        };
      },
      binrom_get_checksums: async () => ({ size: withBytes().data.length, ...(await calculateAllChecksums(latest.current.editor.data)) }),
      binrom_find_character_roms: () => {
        const found = regions();
        return {
          regions: found.map((found, index) => ({
            index,
            start: found.startOffset,
            end: found.endOffset,
            width: found.config.width,
            height: found.config.height,
            characters: found.characterCount,
            confidence: Math.round(found.confidence * 100) / 100,
            reason: found.reason,
          })),
        };
      },
      binrom_open_character_rom: ({ region: index }) => {
        const found = region(index);
        const { editor: open, push } = latest.current;
        let href = "";
        const fileName = open.document!.metadata.fileName || open.document!.name;
        if (!navigateToCharacterEditor(open.data, found, fileName, (url) => (href = url))) {
          throw new AgentToolError("conflict", `This region is too large to open this way. Try a region under ${formatFileSize(SESSION_TRANSFER_LIMIT)}.`);
        }
        return navigateAfterCall(push, href);
      },
      binrom_set_view: ({ mode, bookmarkSort }, ctx) => {
        editor();
        ctx.commit(() => {
          if (mode) latest.current.editor.setDisplaySettings({ mode });
          if (bookmarkSort) latest.current.bookmarks.setSortBy(bookmarkSort);
        });
        return { mode: latest.current.editor.displaySettings.mode, bookmarkSort: latest.current.bookmarks.sortBy };
      },
      binrom_go_to: (input) => binromGoToBinding(latest.current.push)(input),
    },
    { ready: state.editor.document !== null && !state.editor.isLoading },
  );
}
