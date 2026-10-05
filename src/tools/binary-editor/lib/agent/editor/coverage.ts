/**
 * Every feature of the Binary ROM Editor's editor page, and the agent tool
 * that serves it.
 *
 * The search and bookmark hooks' actions are catalogues the compiler sees:
 * one added fails typecheck here until it is mapped. The grid, the panels and
 * the view controls are listed by hand.
 *
 * @module tools/binary-editor/lib/agent/editor/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { UseBinarySearchResult } from "@/tools/binary-editor/hooks/useBinarySearch";
import type { UseBookmarksResult } from "@/tools/binary-editor/hooks/useBookmarks";
import type { AGENT_SURFACES } from "@/tools/binary-editor/lib/agent/editor/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type ActionsOf<T> = { [K in keyof T]: T[K] extends (...args: never[]) => unknown ? K : never }[keyof T];

const SEARCH_ACTIONS: AgentCoverageMap<ActionsOf<UseBinarySearchResult>, ToolName> = {
  setQuery: { tool: "binrom_search_bytes" },
  setPattern: { tool: "binrom_search_bytes", op: "pattern" },
  setType: { tool: "binrom_search_bytes", op: "type" },
  toggleCaseSensitive: { tool: "binrom_search_bytes", op: "caseSensitive" },
  toggleWholeWord: { tool: "binrom_search_bytes", op: "wholeWord" },
  search: { tool: "binrom_search_bytes" },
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
  | "sidebar-collapse";

const EDITOR_FEATURES: AgentCoverageMap<EditorFeature, ToolName> = {
  "hex-grid": { tool: "binrom_read_bytes" },
  "grid-byte-edit": { tool: "binrom_write_bytes" },
  "grid-selection": { tool: "binrom_select_bytes", op: "start, end" },
  "status-cursor": { tool: "binrom_get_document", op: "cursor" },
  "status-selection": { tool: "binrom_get_document", op: "selection" },
  "file-info": { tool: "binrom_get_document" },
  checksums: { tool: "binrom_get_checksums" },
  "data-inspector": { tool: "binrom_inspect_bytes" },
  "inspector-endian-toggle": { excluded: "The inspector's LE/BE buttons are not wired to anything, so they change nothing (reported)." },
  "character-rom-analyze": { tool: "binrom_find_character_roms" },
  "character-rom-select-region": { tool: "binrom_select_bytes", op: "region" },
  "character-rom-open-region": { tool: "binrom_open_character_rom" },
  "search-results-panel": { tool: "binrom_set_search_view" },
  "bookmarks-panel-navigate": { tool: "binrom_set_cursor", op: "offset" },
  "display-mode": { tool: "binrom_set_view", op: "mode" },
  "sidebar-collapse": { excluded: "Collapsing a sidebar only changes how much of the screen the grid has." },
};

export const AGENT_COVERAGE = { searchActions: SEARCH_ACTIONS, bookmarkActions: BOOKMARK_ACTIONS, editorFeatures: EDITOR_FEATURES };
