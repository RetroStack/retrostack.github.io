/**
 * Every feature of the Binary ROM Editor's editor page, and the agent tool
 * that serves it.
 *
 * The editor, search, bookmark and snapshot hooks' actions, the shortcut
 * table, the page's dialogs and the shared document actions are catalogues
 * the compiler sees: one added fails typecheck here until it is mapped. The grid, the panels and
 * the view controls are listed by hand.
 *
 * @module tools/binary-editor/lib/agent/editor/coverage
 */

import type { AgentCoverageMap, SurfaceToolName, ActionsOf } from "@/core/agent/lib/coverage";
import type { DocumentActionId } from "@/core/editor/lib/types";
import type { UseBinaryEditorResult } from "@/tools/binary-editor/hooks/useBinaryEditor";
import type { UseBinarySearchResult } from "@/tools/binary-editor/hooks/useBinarySearch";
import type { UseBinarySnapshotsResult } from "@/tools/binary-editor/hooks/useBinarySnapshots";
import type { UseBookmarksResult } from "@/tools/binary-editor/hooks/useBookmarks";
import type { BinaryShortcutId } from "@/tools/binary-editor/hooks/useKeyboardShortcuts";
import type { AGENT_SURFACES } from "@/tools/binary-editor/lib/agent/editor/specs";
import type { BinaryEditorModal } from "@/tools/binary-editor/lib/modals";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;


const NO_CONTROL = "The editor hook has it, but no control on the page offers it (suggested addition).";

const EDITOR_ACTIONS: AgentCoverageMap<ActionsOf<UseBinaryEditorResult>, ToolName> = {
  loadDocument: { excluded: "Loads the document the page opened; the route's id chooses it, and binrom_go_to and the library open another." },
  updateBookmarks: { tool: "binrom_set_bookmark" },
  updateRegions: { tool: "binrom_set_regions" },
  updateMetadata: { tool: "binrom_update_document" },
  replaceData: { tool: "binrom_restore_snapshot" },
  revertToSaved: { tool: "binrom_reset_document" },
  loadFile: { tool: "binrom_load_file" },
  newDocument: { excluded: NO_CONTROL },
  closeDocument: { excluded: NO_CONTROL },
  overwrite: { tool: "binrom_write_bytes" },
  insert: { tool: "binrom_write_bytes", op: "insert" },
  deleteBytes: { tool: "binrom_write_bytes", op: "delete" },
  setSelection: { tool: "binrom_select_bytes" },
  setCursorOffset: { tool: "binrom_set_cursor" },
  selectByte: { tool: "binrom_select_bytes", op: "start = end" },
  selectRange: { tool: "binrom_select_bytes", op: "start, end" },
  selectAll: { tool: "binrom_select_bytes", op: "all" },
  clearSelection: { tool: "binrom_select_bytes", op: "none" },
  extendSelection: { tool: "binrom_select_bytes", op: "start, end" },
  getSelectedBytes: { tool: "binrom_copy_bytes" },
  undo: { tool: "binrom_move_history", op: "undo" },
  redo: { tool: "binrom_move_history", op: "redo" },
  jumpToHistory: { tool: "binrom_move_history", op: "jump" },
  clearHistory: { tool: "binrom_clear_history" },
  copy: { tool: "binrom_copy_bytes" },
  copyAsAscii: { tool: "binrom_copy_bytes", op: "as ascii" },
  cut: { tool: "binrom_cut_bytes" },
  cutSelection: { tool: "binrom_cut_bytes" },
  paste: { tool: "binrom_paste_bytes" },
  pasteData: { tool: "binrom_paste_bytes" },
  pasteInsert: { tool: "binrom_paste_bytes", op: "mode insert" },
  pasteInsertData: { tool: "binrom_paste_bytes", op: "mode insert" },
  save: { tool: "binrom_save_document" },
  exportFile: { tool: "binrom_download_document", op: "download" },
  exportSelection: { tool: "binrom_download_document", op: "selection" },
  setDisplaySettings: { tool: "binrom_set_view", op: "mode" },
  startBatch: { excluded: "Groups edits into one history step inside other actions; it is not an action of its own." },
  endBatch: { excluded: "Groups edits into one history step inside other actions; it is not an action of its own." },
};

const SNAPSHOT_ACTIONS: AgentCoverageMap<ActionsOf<UseBinarySnapshotsResult>, ToolName> = {
  refresh: { tool: "binrom_list_snapshots" },
  createSnapshot: { tool: "binrom_create_snapshot" },
  restoreSnapshot: { tool: "binrom_restore_snapshot" },
  deleteSnapshot: { tool: "binrom_delete_snapshot" },
  deleteAllSnapshots: { tool: "binrom_delete_snapshot", op: "all" },
  renameSnapshot: { tool: "binrom_rename_snapshot" },
  lastActionError: { excluded: "Reads why the last snapshot action failed, for the page's toast and the tools' own failure messages; it does nothing itself." },
};

const SHORTCUTS: AgentCoverageMap<BinaryShortcutId, ToolName> = {
  open: { tool: "binrom_load_file" },
  save: { tool: "binrom_save_document" },
  saveAs: { tool: "binrom_save_document_as" },
  export: { tool: "binrom_download_document", op: "download" },
  undo: { tool: "binrom_move_history", op: "undo" },
  redo: { tool: "binrom_move_history", op: "redo" },
  redoAlt: { tool: "binrom_move_history", op: "redo" },
  cut: { tool: "binrom_cut_bytes" },
  copy: { tool: "binrom_copy_bytes" },
  paste: { tool: "binrom_paste_bytes" },
  pasteInsert: { tool: "binrom_paste_bytes", op: "mode insert" },
  selectAll: { tool: "binrom_select_bytes", op: "all" },
  delete: { tool: "binrom_write_bytes", op: "delete, over the selection" },
  goToOffset: { tool: "binrom_set_cursor", op: "offset" },
  search: { tool: "binrom_search_bytes" },
  findNext: { tool: "binrom_set_search_view", op: "step next" },
  findPrev: { tool: "binrom_set_search_view", op: "step previous" },
  goToStart: { tool: "binrom_set_cursor", op: "to start" },
  goToEnd: { tool: "binrom_set_cursor", op: "to end" },
  toggleBookmark: { tool: "binrom_set_bookmark", op: "binrom_remove_bookmarks removes" },
  nextBookmark: { tool: "binrom_set_cursor", op: "to next-bookmark" },
  prevBookmark: { tool: "binrom_set_cursor", op: "to previous-bookmark" },
  toggleHex: { tool: "binrom_set_view", op: "mode hex" },
  toggleAscii: { tool: "binrom_set_view", op: "ascii" },
  checksums: { tool: "binrom_get_checksums" },
  compare: { tool: "binrom_go_to", op: "compare, with the open document" },
  help: { excluded: "The shortcut sheet describes the keys; agents read the tool descriptions instead." },
};

const MODALS: AgentCoverageMap<BinaryEditorModal, ToolName> = {
  snapshots: { tool: "binrom_list_snapshots", op: "and the snapshot tools" },
  share: { tool: "binrom_share_document" },
  clearHistory: { tool: "binrom_clear_history" },
  metadata: { tool: "binrom_update_document" },
  keyboardShortcuts: { excluded: "The shortcut sheet describes the keys; agents read the tool descriptions instead." },
  deleteConfirm: { tool: "binrom_delete_documents" },
  resetConfirm: { tool: "binrom_reset_document" },
  saveAs: { tool: "binrom_save_document_as" },
  search: { tool: "binrom_search_bytes" },
  goToOffset: { tool: "binrom_set_cursor", op: "offset" },
  checksum: { tool: "binrom_get_checksums", op: "start and end, for a region" },
};

const DOCUMENT_ACTIONS: AgentCoverageMap<DocumentActionId, ToolName> = {
  new: { tool: "binrom_go_to", op: "add" },
  save: { tool: "binrom_save_document" },
  saveAs: { tool: "binrom_save_document_as" },
  duplicate: { tool: "binrom_duplicate_document" },
  delete: { tool: "binrom_delete_documents" },
  editMetadata: { tool: "binrom_update_document" },
  notes: { excluded: "The binary editor has no per-document notes; the toolbar hides the action." },
  undo: { tool: "binrom_move_history", op: "undo" },
  redo: { tool: "binrom_move_history", op: "redo" },
  reset: { tool: "binrom_reset_document" },
  snapshots: { tool: "binrom_list_snapshots", op: "and the snapshot tools" },
  import: { tool: "binrom_go_to", op: "import" },
  export: { tool: "binrom_download_document" },
  share: { tool: "binrom_share_document" },
  tips: { excluded: "Tips describe the page's own controls; agents read the tool descriptions instead." },
  keyboardShortcuts: { excluded: "The shortcut sheet describes the keys; agents read the tool descriptions instead." },
};

const SEARCH_ACTIONS: AgentCoverageMap<ActionsOf<UseBinarySearchResult>, ToolName> = {
  setQuery: { tool: "binrom_search_bytes" },
  setPattern: { tool: "binrom_search_bytes", op: "pattern" },
  setType: { tool: "binrom_search_bytes", op: "type" },
  toggleCaseSensitive: { tool: "binrom_search_bytes", op: "caseSensitive" },
  toggleWholeWord: { tool: "binrom_search_bytes", op: "wholeWord" },
  search: { tool: "binrom_search_bytes" },
  clearHistory: { excluded: "Forgets the patterns the Search dialog offers again; the tool takes its pattern directly, and has none to offer." },
  clear: { tool: "binrom_set_search_view", op: "clear" },
  nextMatch: { tool: "binrom_set_search_view", op: "step next" },
  previousMatch: { tool: "binrom_set_search_view", op: "step previous" },
  goToMatch: { tool: "binrom_set_search_view", op: "match" },
  findNext: { excluded: "Finding the next match from an arbitrary offset has no control; the results panel steps through the matches in order." },
  findPrevious: { excluded: "Finding the previous match from an arbitrary offset has no control; the results panel steps through the matches in order." },
};

const BOOKMARK_ACTIONS: AgentCoverageMap<ActionsOf<UseBookmarksResult>, ToolName> = {
  setSortBy: { tool: "binrom_set_view", op: "bookmarkSort" },
  addBookmark: { tool: "binrom_set_bookmark" },
  updateBookmark: { tool: "binrom_set_bookmark", op: "name, color, note" },
  removeBookmark: { tool: "binrom_remove_bookmarks", op: "offsets" },
  removeBookmarks: { tool: "binrom_remove_bookmarks", op: "offsets" },
  clearBookmarks: { tool: "binrom_remove_bookmarks", op: "all" },
  getBookmarkAtOffset: { tool: "binrom_list_bookmarks" },
  getBookmarkById: { tool: "binrom_list_bookmarks" },
  hasBookmarkAt: { tool: "binrom_list_bookmarks" },
  toggleBookmark: { tool: "binrom_set_bookmark", op: "Ctrl+B adds; binrom_remove_bookmarks removes" },
  getNextBookmark: { tool: "binrom_set_cursor", op: "to next-bookmark" },
  getPrevBookmark: { tool: "binrom_set_cursor", op: "to previous-bookmark" },
  importBookmarks: { excluded: "Seeds the panel from the document as it loads; it is not something a user does." },
  exportBookmarks: { tool: "binrom_list_bookmarks" },
};

type EditorFeature =
  | "hex-grid"
  | "grid-byte-edit"
  | "grid-selection"
  | "status-cursor"
  | "status-selection"
  | "file-info"
  | "checksums"
  | "data-inspector"
  | "inspector-endian-toggle"
  | "character-rom-analyze"
  | "character-rom-select-region"
  | "character-rom-open-region"
  | "search-results-panel"
  | "bookmarks-panel-navigate"
  | "display-mode"
  | "sidebar-collapse"
  | "history-slider"
  | "status-bar-dirty"
  | "empty-state-open-file"
  | "rom-export"
  | "leave-warning";

const EDITOR_FEATURES: AgentCoverageMap<EditorFeature, ToolName> = {
  "hex-grid": { tool: "binrom_read_bytes" },
  "grid-byte-edit": { tool: "binrom_write_bytes" },
  "grid-selection": { tool: "binrom_select_bytes", op: "start, end" },
  "status-cursor": { tool: "binrom_get_document", op: "cursor" },
  "status-selection": { tool: "binrom_get_document", op: "selection" },
  "file-info": { tool: "binrom_get_document" },
  checksums: { tool: "binrom_get_checksums" },
  "data-inspector": { tool: "binrom_inspect_bytes" },
  "inspector-endian-toggle": { tool: "binrom_set_view", op: "endian" },
  "character-rom-analyze": { tool: "binrom_find_character_roms" },
  "character-rom-select-region": { tool: "binrom_select_bytes", op: "region" },
  "character-rom-open-region": { tool: "binrom_open_character_rom" },
  "search-results-panel": { tool: "binrom_set_search_view" },
  "bookmarks-panel-navigate": { tool: "binrom_set_cursor", op: "offset" },
  "display-mode": { tool: "binrom_set_view", op: "mode" },
  "sidebar-collapse": { excluded: "Collapsing a sidebar only changes how much of the screen the grid has." },
  "history-slider": { tool: "binrom_get_history", op: "binrom_move_history jumps" },
  "status-bar-dirty": { tool: "binrom_get_document", op: "unsavedChanges" },
  "empty-state-open-file": { tool: "binrom_load_file" },
  "rom-export": { tool: "binrom_open_rom_export" },
  "leave-warning": { tool: "binrom_go_to", op: "a call that leaves with unsaved changes asks the user first" },
};

export const AGENT_COVERAGE = {
  editorActions: EDITOR_ACTIONS,
  snapshotActions: SNAPSHOT_ACTIONS,
  shortcuts: SHORTCUTS,
  modals: MODALS,
  documentActions: DOCUMENT_ACTIONS,
  searchActions: SEARCH_ACTIONS,
  bookmarkActions: BOOKMARK_ACTIONS,
  editorFeatures: EDITOR_FEATURES,
};
