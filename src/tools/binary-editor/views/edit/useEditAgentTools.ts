/**
 * The editor page's agent tools, bound to the hooks its grid and panels use:
 * the editor for bytes, cursor, selection and clipboard edits, and the
 * analyses the side panels run.
 *
 * @module tools/binary-editor/views/edit/useEditAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { AgentToolError } from "@/core/agent/lib/registry";
import { formatInspectorValue, getDataTypesForEndian, inspectBytes } from "@/tools/binary-editor/hooks/useDataInspector";
import type { UseBinaryEditorResult } from "@/tools/binary-editor/hooks/useBinaryEditor";
import type { UseBookmarksResult } from "@/tools/binary-editor/hooks/useBookmarks";
import { EDIT_SPECS, MAX_READ_BYTES } from "@/tools/binary-editor/lib/agent/editor/specs";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { calculateAllChecksums } from "@/tools/binary-editor/lib/analysis/checksum";
import type { ByteSelection, DataInspectorValues } from "@/tools/binary-editor/lib/types";
import { bytesFromClipboardText, hexForClipboard } from "@/tools/binary-editor/lib/utils/clipboard";

export interface EditAgentState {
  editor: UseBinaryEditorResult;
  bookmarks: UseBookmarksResult;
  /** The page's own byte edit, as the grid commits a typed byte. */
  editByte(offset: number, value: number): void;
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
        else target = Math.max(0, open.data.length - 1);
        ctx.commit(() => latest.current.editor.setCursorOffset(target));
        return where();
      },
      binrom_select_bytes: ({ start, end, all, none }, ctx) => {
        const ways = [start !== undefined || end !== undefined, all, none].filter(Boolean).length;
        if (ways !== 1) throw new AgentToolError("invalid-input", "Give start and end, all, or none.");
        if (all) ctx.commit(() => latest.current.editor.selectAll());
        else if (none) ctx.commit(() => latest.current.editor.clearSelection());
        else {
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
