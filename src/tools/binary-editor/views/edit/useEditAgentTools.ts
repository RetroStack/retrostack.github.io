/**
 * The editor page's agent tools, bound to the hooks its grid and panels use:
 * the editor for bytes, cursor, selection and clipboard edits, the search,
 * the bookmarks, the analyses the side panels run, and the page's own
 * document actions for saving, history and snapshots.
 *
 * @module tools/binary-editor/views/edit/useEditAgentTools
 */

import { couldNot } from "@/core/lib/storage/storageErrors";
import { URL_LENGTH_MESSAGES } from "@/core/lib/storage/sharingUtils";
import { deleteItemsQuestion } from "@/core/library/lib/messages";
import { useRef } from "react";
import { useAgentLeaveGuard } from "@/core/agent/hooks/useAgentLeaveGuard";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { fileOutput, asFile } from "@/core/agent/lib/files";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { deleteQuestion, quotedNames } from "@/core/agent/lib/confirmText";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { AgentConfirmation } from "@/core/agent/lib/types";
import { formatInspectorValue, getDataTypesForEndian, inspectBytes } from "@/tools/binary-editor/hooks/useDataInspector";
import type { UseBinaryEditorResult } from "@/tools/binary-editor/hooks/useBinaryEditor";
import type { UseBinarySearchResult } from "@/tools/binary-editor/hooks/useBinarySearch";
import type { UseBinarySnapshotsResult } from "@/tools/binary-editor/hooks/useBinarySnapshots";
import type { UseBookmarksResult } from "@/tools/binary-editor/hooks/useBookmarks";
import { BOOKMARK_COLORS } from "@/tools/binary-editor/lib/types";
import { binromRemoveBookmarks, EDIT_SPECS, MAX_READ_BYTES } from "@/tools/binary-editor/lib/agent/editor/specs";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { decodedForEditor } from "@/tools/binary-editor/lib/agent/openFile";
import { calculateAllChecksums, calculateRegionChecksums } from "@/tools/binary-editor/lib/analysis/checksum";
import { BINARY_EDITOR_PATH, editHref, mergeDetails, readRomArgument } from "@/tools/binary-editor/lib/library/documentActions";
import { shareLink } from "@/tools/binary-editor/lib/storage/sharing";
import { detectCharacterRomRegions, PANEL_DETECTION_OPTIONS } from "@/tools/binary-editor/lib/analysis/characterRom";
import type { BinaryDocumentMetadata, ByteSelection, DataInspectorValues } from "@/tools/binary-editor/lib/types";
import { bytesFromClipboardText, hexForClipboard } from "@/tools/binary-editor/lib/utils/clipboard";
import { navigateToCharacterEditor } from "@/tools/binary-editor/lib/utils/crossNavigation";
import type { RomLoadAddresses } from "@/core/lib/rom/handoff";
import { bytesToAscii } from "@/tools/binary-editor/lib/utils/formatting";
import { handoffTooLargeMessage } from "@/tools/binary-editor/lib/storage/keys";
import { orNull, resolveByIdOrName, watchForNewEntry } from "@/core/agent/lib/lookup";
import { describeHistory, moveHistory } from "@/core/agent/lib/history";
import { describeEntityDetails } from "@/core/agent/lib/library";
import { useLatest } from "@/core/hooks/useLatest";
import { BUILT_IN_NOT_DELETED } from "@/tools/binary-editor/lib/messages";
import { formatCount } from "@/core/lib/utils/formatting";
import { BYTE_GROUPING_OPTIONS, BYTES_PER_ROW_OPTIONS, type DisplaySettings } from "@/tools/binary-editor/lib/types";
import { isTemplateApplied, ROM_TEMPLATES, type TemplateFit } from "@/tools/binary-editor/lib/analysis/templates";
import type { Region } from "@/tools/binary-editor/lib/types";
import { selectionFileName } from "@/tools/binary-editor/lib/export/download";

/** A region as the region tools return it. */
const describeRegion = ({ name, type, start, end, description }: Region) => ({ name, type, start, end, ...(description && { description }) });

/** Whether `value` is one of a fixed set of numbers, as the type that set gives. */
const isOneOf = <T extends number>(options: readonly T[], value: number): value is T => (options as readonly number[]).includes(value);

export interface EditAgentState {
  editor: UseBinaryEditorResult;
  search: UseBinarySearchResult;
  bookmarks: UseBookmarksResult;
  /** The page's own byte edit, as the grid commits a typed byte. */
  editByte(offset: number, value: number): void;
  /** The Character ROM panel's region selection: highlight, cursor and selection. */
  selectRegion(start: number, end: number): void;
  snapshots: UseBinarySnapshotsResult;
  /** The page's document actions, each as its button runs it, without the navigation that follows. */
  actions: {
    save(): Promise<boolean>;
    saveAs(name: string, description?: string): Promise<string | null>;
    saveMetadata(metadata: BinaryDocumentMetadata): Promise<void>;
    duplicate(name?: string): Promise<string | null>;
    remove(): Promise<boolean>;
    reset(): void;
    clearHistory(): void;
    exportFile(): void;
    /** Lay a fitting template out as the regions; null when it is not one that fits. */
    applyTemplate(templateId: string): Region[] | null;
    removeRegions(): void;
    /** Where Compare goes, the open document with it once the library holds it as it is; null when saving it failed. */
    compareHref(): Promise<string | null>;
    /** Save the selected bytes as a file. */
    exportSelection(): void;
    /** Where the exporter is, after saving what is unsaved; null when that failed. */
    exporterHref(): Promise<string | null>;
    /** Where ROM Export is with the open document as its ROM; null when saving failed, a refusal when the document is not a file. */
    romExportTarget(): Promise<{ href: string } | { refusal: string } | null>;
    openFile(file: File): Promise<void>;
    createSnapshot(name: string, description?: string): Promise<boolean>;
    restoreSnapshot(id: string): Promise<boolean>;
    renameSnapshot(id: string, name: string): Promise<boolean>;
    deleteSnapshot(id: string): Promise<boolean>;
    deleteAllSnapshots(): Promise<boolean>;
  };
  /** What the page asks before leaving with unsaved changes. */
  leaveWarning: AgentConfirmation;
  /** Whether the library holds the open document: false for a file opened from disk and not saved yet. */
  inLibrary: boolean;
  /** What the way back from a region's import leads to: the library's document, or the file kept for it. */
  regionReturnsTo: { documentId?: string; addresses?: RomLoadAddresses };
  /** The built-in ROM templates that fit the open file. */
  templateFits: TemplateFit[];
  push(href: string): void;
}

const hex = (offset: number) => `0x${offset.toString(16).toUpperCase()}`;
const describeSelection = (selection: ByteSelection | null) => {
  if (!selection) return null;
  const start = Math.min(selection.start, selection.end);
  const end = Math.max(selection.start, selection.end);
  return { start, end, length: end - start + 1 };
};

export function useEditAgentTools(state: EditAgentState): void {
  const latest = useLatest(state);

  const editor = () => {
    const { editor } = latest.current;
    if (!editor.document) throw new AgentToolError("conflict", "No document is open.");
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

  /** The open document, when a library call names it by id or exact name; the editor acts on no other. */
  const openDocument = (ref: string) => {
    const { document } = editor();
    if (document!.id !== ref && document!.name.trim().toLowerCase() !== ref.trim().toLowerCase()) {
      throw new AgentToolError("conflict", `"${ref}" is not the open document, "${document!.name}"; change other documents from the library (binrom_go_to).`);
    }
    return document!;
  };
  const snapshot = (ref: string) =>
    resolveByIdOrName(latest.current.snapshots.snapshots, ref, { id: (entry) => entry.id, name: (entry) => entry.name, one: "snapshot", many: "snapshots", listTool: "binrom_list_snapshots" });
  const snapshotOrNull = (ref: string) => orNull(() => snapshot(ref));
  const loadedSnapshots = (ctx: { waitFor(predicate: () => boolean, options?: { what?: string }): Promise<void> }) => {
    editor();
    return ctx.waitFor(() => !latest.current.snapshots.loading, { what: "the snapshots" });
  };
  /** A write the store did not take. The browser can do it, so this is not "unavailable". */
  const failed = (what: string) => {
    throw new AgentToolError("failed", `Could not ${what}.`);
  };
  /** The same for a snapshot, with the store's reason: that ten are kept, that storage is full. */
  const snapshotFailed = (what: string) => {
    throw new AgentToolError("failed", latest.current.snapshots.lastActionError() ?? `Could not ${what}.`);
  };

  /** Whether the open-file call in flight asked the user about unsaved changes. */
  const askedForChanges = useRef(false);

  useAgentLeaveGuard(state.editor.isDirty, state.leaveWarning);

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
          modifiedBytes: latest.current.editor.modifiedOffsets.size,
          inLibrary: latest.current.inLibrary,
          ...(metadata.isBuiltIn && { readOnly: true }),
          ...describeEntityDetails(metadata),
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
        return { offset, length: bytes.length, hex: hexForClipboard(bytes), text: bytesToAscii(bytes) };
      },
      binrom_write_bytes: ({ offset, hex: text, op = "overwrite", length }, ctx) => {
        const size = withBytes().data.length;
        if (op === "delete") {
          if (text !== undefined) throw new AgentToolError("invalid-input", "delete takes length, not hex.");
          if (length === undefined) throw new AgentToolError("invalid-input", "delete needs length: how many bytes to remove.");
          inBounds(offset);
          inBounds(offset + length - 1, "The last byte, at");
          ctx.commit(() => latest.current.editor.deleteBytes(offset, length, `Delete ${formatCount(length, "byte")} at ${hex(offset)}`));
          return { op, offset, length, size: latest.current.editor.data.length };
        }
        if (text === undefined) throw new AgentToolError("invalid-input", `${op} needs hex: the bytes to write.`);
        if (length !== undefined) throw new AgentToolError("invalid-input", `${op} takes hex, not length.`);
        const bytes = bytesFromClipboardText(text);
        if (op === "insert") {
          // The size itself is a place to insert at: after the last byte.
          if (offset > size) throw new AgentToolError("invalid-input", `Offset ${hex(offset)} is past the end; the document has ${size} bytes.`);
          ctx.commit(() => latest.current.editor.insert(offset, bytes, `Insert ${formatCount(bytes.length, "byte")} at ${hex(offset)}`));
          return { op, offset, length: bytes.length, size: latest.current.editor.data.length };
        }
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
      binrom_copy_bytes: ({ as }) => {
        const bytes = withBytes().getSelectedBytes();
        if (bytes.length === 0) throw new AgentToolError("conflict", "Nothing is selected (binrom_select_bytes).");
        return as === "ascii" ? { length: bytes.length, text: bytesToAscii(bytes) } : { length: bytes.length, hex: hexForClipboard(bytes) };
      },
      binrom_cut_bytes: (_input, ctx) => {
        if (!withBytes().selection) throw new AgentToolError("conflict", "Nothing is selected (binrom_select_bytes).");
        const bytes = ctx.commit(() => latest.current.editor.cutSelection());
        return { length: bytes.length, hex: hexForClipboard(bytes), size: latest.current.editor.data.length };
      },
      binrom_paste_bytes: ({ text, mode = "overwrite" }, ctx) => {
        editor();
        const bytes = bytesFromClipboardText(text);
        if (mode === "insert") {
          const { inserted } = ctx.commit(() => latest.current.editor.pasteInsertData(bytes));
          return { length: inserted, size: latest.current.editor.data.length, ...where() };
        }
        // Over a selection the paste replaces it whole; at the cursor it overwrites, and stops at the end.
        const { written, dropped } = ctx.commit(() => latest.current.editor.pasteData(bytes));
        return { length: written, ...(dropped > 0 && { droppedPastEnd: dropped }), size: latest.current.editor.data.length, ...where() };
      },
      binrom_search_bytes: async ({ pattern, type = "hex", caseSensitive = false, wholeWord = false }, ctx) => {
        withBytes();
        ctx.commit(() => latest.current.search.setQuery({ pattern, type, caseSensitive, wholeWord }));
        if (!latest.current.search.isValidPattern) {
          // The reason the Search dialog shows under its field.
          throw new AgentToolError("invalid-input", `"${pattern}" is not a valid ${type} pattern. ${latest.current.search.patternProblem ?? ""}`.trimEnd());
        }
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
          ctx.commit(() => latest.current.bookmarks.removeBookmarks(found.map((bookmark) => bookmark!.id)));
          return { removed: found.length };
        },
        // Ask only about bookmarks that are there; otherwise the call fails without a question.
        needsConfirm: ({ offsets, all }) =>
          all ? latest.current.bookmarks.count > 0 : (offsets ?? []).every((offset) => latest.current.bookmarks.hasBookmarkAt(offset)),
        // By name, so the user can tell which ones. "Every bookmark" needs no list.
        confirmation: ({ offsets, all }) => {
          const asked = binromRemoveBookmarks.confirm?.({ offsets, all });
          if (!asked || all || !offsets) return asked;
          const names = offsets.map((offset) => latest.current.bookmarks.getBookmarkAtOffset(offset)?.name ?? hex(offset));
          return { ...asked, message: `${quotedNames(names)} ${names.length === 1 ? "is" : "are"} removed. ${asked.message}` };
        },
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
      binrom_get_checksums: async ({ start, end }) => {
        const size = withBytes().data.length;
        if (start === undefined && end === undefined) return { size, ...(await calculateAllChecksums(latest.current.editor.data)) };
        if (start === undefined || end === undefined) throw new AgentToolError("invalid-input", "A region needs start and end; leave both out for the whole document.");
        if (end < start) throw new AgentToolError("invalid-input", `The region ends (${hex(end)}) before it starts (${hex(start)}).`);
        inBounds(end, "The last byte, at");
        return { start, end, size: end - start + 1, ...(await calculateRegionChecksums(latest.current.editor.data, start, end)) };
      },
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
        if (!navigateToCharacterEditor(open.data, found, fileName, (url) => (href = url), latest.current.regionReturnsTo)) {
          throw new AgentToolError("conflict", handoffTooLargeMessage());
        }
        return navigateAfterCall(push, href);
      },
      binrom_list_regions: () => {
        const { regions } = editor().document!;
        return {
          regions: regions.map(describeRegion),
          templates: latest.current.templateFits.map(({ template, identified }) => ({
            id: template.id,
            name: template.name,
            description: template.description,
            identified,
            applied: isTemplateApplied(template, regions),
          })),
        };
      },
      binrom_set_regions: ({ template, clear }, ctx) => {
        editor();
        if ((template === undefined) === (clear !== true)) throw new AgentToolError("invalid-input", "Give a template to lay out, or clear: true to remove the regions.");
        if (clear) {
          ctx.commit(() => latest.current.actions.removeRegions());
          return { regions: [] };
        }
        if (!ROM_TEMPLATES.some((known) => known.id === template)) {
          throw new AgentToolError("not-found", `There is no template "${template}"; binrom_list_regions gives the ones that fit this file.`);
        }
        let laidOut: Region[] | null = null;
        ctx.commit(() => {
          laidOut = latest.current.actions.applyTemplate(template!);
        });
        if (!laidOut) throw new AgentToolError("conflict", `The template "${template}" does not fit this file; binrom_list_regions gives the ones that do.`);
        return { regions: (laidOut as Region[]).map(describeRegion) };
      },
      binrom_set_view: ({ mode, endian, bookmarkSort, bytesPerRow, grouping, ascii, offsets, offsetBase, uppercase }, ctx) => {
        editor();
        // The widths the grid has: the schema can say a range, not a set.
        if (bytesPerRow !== undefined && !isOneOf(BYTES_PER_ROW_OPTIONS, bytesPerRow)) {
          throw new AgentToolError("invalid-input", `bytesPerRow is one of ${BYTES_PER_ROW_OPTIONS.join(", ")}; not ${bytesPerRow}.`);
        }
        if (grouping !== undefined && !isOneOf(BYTE_GROUPING_OPTIONS, grouping)) {
          throw new AgentToolError("invalid-input", `grouping is one of ${BYTE_GROUPING_OPTIONS.join(", ")}; not ${grouping}.`);
        }
        const grid: Partial<DisplaySettings> = {
          ...(mode && { mode }),
          ...(endian && { endianMode: endian }),
          ...(bytesPerRow !== undefined && { bytesPerRow }),
          ...(grouping !== undefined && { grouping }),
          ...(ascii !== undefined && { showAscii: ascii }),
          ...(offsets !== undefined && { showOffsets: offsets }),
          ...(offsetBase && { offsetBase }),
          ...(uppercase !== undefined && { uppercase }),
        };
        ctx.commit(() => {
          if (Object.keys(grid).length > 0) latest.current.editor.setDisplaySettings(grid);
          if (bookmarkSort) latest.current.bookmarks.setSortBy(bookmarkSort);
        });
        const shown = latest.current.editor.displaySettings;
        return {
          mode: shown.mode,
          endian: shown.endianMode,
          bookmarkSort: latest.current.bookmarks.sortBy,
          bytesPerRow: shown.bytesPerRow,
          grouping: shown.grouping,
          ascii: shown.showAscii,
          offsets: shown.showOffsets,
          offsetBase: shown.offsetBase,
          uppercase: shown.uppercase,
        };
      },
      binrom_save_document: async (_input, ctx) => {
        editor();
        if (!(await latest.current.actions.save())) return failed("save the document");
        await ctx.waitFor(() => !latest.current.editor.isDirty, { what: "the save" });
        return { name: latest.current.editor.document!.name, unsavedChanges: false };
      },
      binrom_save_document_as: async ({ name, description }) => {
        editor();
        const id = await latest.current.actions.saveAs(name, description);
        if (!id) return failed("save the document");
        return navigateAfterCall(latest.current.push, editHref(id), { id, name });
      },
      binrom_update_document: async ({ id, pinned, ...details }) => {
        const document = openDocument(id);
        if (document.metadata.isBuiltIn) throw new AgentToolError("conflict", `"${document.name}" is built in; save a copy (binrom_save_document_as) to change it.`);
        if (details.name !== undefined && !details.name.trim()) throw new AgentToolError("invalid-input", "A document needs a name.");
        const { metadata } = document;
        const updated = mergeDetails(metadata, details, pinned);
        await latest.current.actions.saveMetadata(updated);
        const { name, description, manufacturer, system, chip, locale, source, tags, isPinned } = updated;
        return { id: metadata.id, name, description, manufacturer, system, chip, locale, source, tags, pinned: isPinned === true };
      },
      binrom_duplicate_document: async ({ id, name, open }) => {
        openDocument(id);
        const newId = await latest.current.actions.duplicate(name);
        if (!newId) return failed("duplicate the document");
        return open === false ? { id: newId } : navigateAfterCall(latest.current.push, editHref(newId), { id: newId });
      },
      binrom_delete_documents: {
        run: async ({ ids }) => {
          const [document] = [...new Set(ids.map(openDocument))];
          if (document!.metadata.isBuiltIn) throw new AgentToolError("conflict", BUILT_IN_NOT_DELETED);
          if (!(await latest.current.actions.remove())) return failed("delete the document");
          return navigateAfterCall(latest.current.push, `${BINARY_EDITOR_PATH}/`, { deleted: [document!.id] });
        },
        // Ask only when the open document is named and can be deleted; otherwise the call fails without a question.
        needsConfirm: ({ ids }) => {
          const { document } = latest.current.editor;
          return !!document && !document.metadata.isBuiltIn && ids.every((ref) => ref === document.id || ref.trim().toLowerCase() === document.name.trim().toLowerCase());
        },
        confirmation: () => deleteItemsQuestion([latest.current.editor.document?.name ?? "this document"], "documents"),
      },
      binrom_reset_document: {
        run: (_input, ctx) => {
          // With nothing unsaved there is nothing to go back from, and the
          // page's own Reset is disabled. Resetting anyway would only drop
          // the undo history.
          if (editor().isDirty) ctx.commit(() => latest.current.actions.reset());
          return { size: latest.current.editor.data.length, unsavedChanges: latest.current.editor.isDirty };
        },
        needsConfirm: () => latest.current.editor.isDirty,
      },
      binrom_get_history: () => describeHistory(editor()),
      binrom_move_history: (input, ctx) => {
        editor();
        const moved = moveHistory(() => latest.current.editor, input, ctx, "binrom_get_history");
        return { ...moved, size: latest.current.editor.data.length };
      },
      binrom_clear_history: {
        run: (_input, ctx) => {
          editor();
          ctx.commit(() => latest.current.actions.clearHistory());
          return { steps: latest.current.editor.history.length };
        },
        // One entry is the document as it stands: nothing to go back to, nothing to lose.
        needsConfirm: () => latest.current.editor.history.length > 1,
      },
      binrom_list_snapshots: async (_input, ctx) => {
        await loadedSnapshots(ctx);
        const { snapshots, maxSnapshots } = latest.current.snapshots;
        return {
          max: maxSnapshots,
          snapshots: snapshots.map(({ id, name, description, fileSize, createdAt }) => ({ id, name, ...(description && { description }), size: fileSize, created: new Date(createdAt).toISOString() })),
        };
      },
      binrom_create_snapshot: async ({ name, description }, ctx) => {
        await loadedSnapshots(ctx);
        if (latest.current.snapshots.isAtCapacity) throw new AgentToolError("conflict", `The document has its ${latest.current.snapshots.maxSnapshots} snapshots; delete one first.`);
        // The new one is the one that was not there before: an older snapshot may have its name.
        const added = watchForNewEntry(() => latest.current.snapshots.snapshots);
        if (!(await latest.current.actions.createSnapshot(name, description))) return snapshotFailed("create the snapshot");
        return { id: (await added(ctx, "the new snapshot")).id, name };
      },
      binrom_restore_snapshot: async ({ id }, ctx) => {
        await loadedSnapshots(ctx);
        const found = snapshot(id);
        if (!(await latest.current.actions.restoreSnapshot(found.id))) return snapshotFailed("restore the snapshot");
        await ctx.waitFor(() => latest.current.editor.data.length === found.fileSize, { what: "the restored bytes" });
        return { restored: found.name, size: latest.current.editor.data.length, unsavedChanges: latest.current.editor.isDirty };
      },
      binrom_rename_snapshot: async ({ id, name }, ctx) => {
        await loadedSnapshots(ctx);
        const found = snapshot(id);
        if (!(await latest.current.actions.renameSnapshot(found.id, name))) return snapshotFailed("rename the snapshot");
        return { id: found.id, name };
      },
      binrom_delete_snapshot: {
        run: async ({ id, all }, ctx) => {
          if ((id === undefined) === !all) throw new AgentToolError("invalid-input", "Give id or all.");
          await loadedSnapshots(ctx);
          if (all) {
            const deletedCount = latest.current.snapshots.snapshots.length;
            // With none there is nothing to delete, and nothing was asked.
            if (deletedCount > 0 && !(await latest.current.actions.deleteAllSnapshots())) return snapshotFailed("delete the snapshots");
            return { deletedCount };
          }
          const found = snapshot(id!);
          if (!(await latest.current.actions.deleteSnapshot(found.id))) return snapshotFailed("delete the snapshot");
          return { deleted: found.id };
        },
        // Skip the question only when the loaded list proves there is nothing to delete; while it loads, ask.
        needsConfirm: ({ id, all }) => {
          if ((id === undefined) === !all) return false;
          const { loading, snapshots } = latest.current.snapshots;
          return loading || (all ? snapshots.length > 0 : snapshotOrNull(id!) !== null);
        },
        confirmation: ({ id, all }) => {
          if (!all) return deleteQuestion([snapshotOrNull(id!)?.name ?? id!], "snapshots", "deleted, and undo cannot bring it back.");
          const names = latest.current.snapshots.snapshots.map((entry) => entry.name);
          // Asked while the list is still loading, there are no names to give yet.
          if (names.length === 0) return { title: "Delete all snapshots?", message: "Every snapshot of this document is deleted, and undo cannot bring them back.", confirmLabel: "Delete" };
          return deleteQuestion(names, "snapshots", `deleted, and undo cannot bring ${names.length === 1 ? "it" : "them"} back.`);
        },
      },
      binrom_share_document: () => {
        const { document, data } = withBytes();
        const { url, error, status } = shareLink(document!.name || "Untitled", data, document!.metadata.description || "");
        if (!url) throw new AgentToolError("conflict", error ?? couldNot("make the share link"));
        return { url, length: url.length, ...(status === "warning" && { note: URL_LENGTH_MESSAGES.warning }) };
      },
      binrom_download_document: async ({ selection: onlySelection, download }) => {
        const { document, data, selection, getSelectedBytes } = withBytes();
        if (onlySelection) {
          if (!selection) throw new AgentToolError("conflict", "Nothing is selected (binrom_select_bytes).");
          const bytes = getSelectedBytes();
          const selectionName = selectionFileName(document!, Math.min(selection.start, selection.end), Math.max(selection.start, selection.end));
          if (!download) return fileOutput(bytes, { name: selectionName });
          latest.current.actions.exportSelection();
          return { name: selectionName, size: bytes.length, downloaded: true };
        }
        const name = document!.metadata.fileName || document!.name;
        if (!download) return fileOutput(data, { name });
        latest.current.actions.exportFile();
        return { name, size: data.length, downloaded: true };
      },
      binrom_load_file: {
        run: async ({ file }, ctx) => {
          editor();
          const { bytes, name } = await readRomArgument(file);
          // The question was asked, or skipped, before the file was read; changes made since must not be lost unasked.
          if (latest.current.editor.isDirty && !askedForChanges.current) throw new AgentToolError("conflict", "The document changed while the file was read; call again to be asked about the changes.");
          // What Open File would refuse to decode, said before the document is replaced.
          decodedForEditor(bytes, name);
          await ctx.commit(() => latest.current.actions.openFile(asFile({ name, bytes })));
          await ctx.waitFor(() => latest.current.editor.document?.metadata.fileName === name && !latest.current.editor.isLoading, { what: "the file" });
          return { name: latest.current.editor.document!.name, size: latest.current.editor.data.length };
        },
        needsConfirm: () => (askedForChanges.current = latest.current.editor.isDirty),
      },
      binrom_open_export: async () => {
        const { document } = editor();
        if (!latest.current.inLibrary) {
          throw new AgentToolError("conflict", `"${document!.name}" is not in the library yet; save it with binrom_save_document, then export it.`);
        }
        const href = await latest.current.actions.exporterHref();
        if (!href) return failed("save the document");
        return navigateAfterCall(latest.current.push, href);
      },
      binrom_open_rom_export: async () => {
        const { document } = editor();
        if (!latest.current.inLibrary) {
          throw new AgentToolError("conflict", `"${document!.name}" is not in the library yet; save it with binrom_save_document, then export it.`);
        }
        const target = await latest.current.actions.romExportTarget();
        if (!target) return failed("save the document");
        if ("refusal" in target) throw new AgentToolError("conflict", `${target.refusal} Export it with binrom_open_export instead.`);
        return navigateAfterCall(latest.current.push, target.href);
      },
      binrom_go_to: async (input) => {
        if (input.page !== "compare") return binromGoToBinding(latest.current.push)(input);
        // As the editor's Compare does: with the open document as the original.
        const href = await latest.current.actions.compareHref();
        if (!href) return failed("save the document");
        return navigateAfterCall(latest.current.push, href);
      },
    },
    { ready: state.editor.document !== null && !state.editor.isLoading },
  );
}
