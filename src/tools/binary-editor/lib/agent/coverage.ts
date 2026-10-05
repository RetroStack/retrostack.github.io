/**
 * Every Binary ROM Editor feature, and the agent tool that serves it.
 *
 * The library hook's actions are a catalogue the compiler sees: one added
 * fails typecheck here until it is mapped. The library page's buttons and
 * card menu are listed by hand.
 *
 * @module tools/binary-editor/lib/agent/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { UseBinaryLibraryResult } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import type { AGENT_SURFACES } from "@/tools/binary-editor/lib/agent/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type ActionsOf<T> = { [K in keyof T]: T[K] extends (...args: never[]) => unknown ? K : never }[keyof T];

type LibraryFeature =
  | "open-file"
  | "drop-file"
  | "create"
  | "import"
  | "export-all"
  | "view-mode"
  | "card-edit"
  | "card-export"
  | "card-open-in-character-editor"
  | "card-rename"
  | "card-edit-metadata"
  | "card-duplicate"
  | "card-pin"
  | "card-delete"
  | "select-and-delete"
  | "tour";

const LIBRARY_ACTIONS: AgentCoverageMap<ActionsOf<UseBinaryLibraryResult>, ToolName> = {
  setSearchQuery: { tool: "binrom_set_library_view", op: "search" },
  setFileSizeFilters: { tool: "binrom_set_library_view", op: "fileSize" },
  setOriginFilters: { tool: "binrom_set_library_view", op: "origin" },
  setTagFilters: { tool: "binrom_set_library_view", op: "tags" },
  setIsPinnedFilters: { tool: "binrom_set_library_view", op: "pinned" },
  setSourceFilters: { tool: "binrom_set_library_view", op: "sources" },
  setDateRangeFilters: { tool: "binrom_set_library_view", op: "updated" },
  setManufacturerFilters: { tool: "binrom_set_library_view", op: "manufacturers" },
  setSystemFilters: { tool: "binrom_set_library_view", op: "systems" },
  setChipFilters: { tool: "binrom_set_library_view", op: "chips" },
  setLocaleFilters: { tool: "binrom_set_library_view", op: "locales" },
  clearFilters: { tool: "binrom_set_library_view", op: "clearFilters" },
  toggleFiltersCollapsed: { excluded: "Collapsing the filter panel only changes how much of the page it covers." },
  setFiltersCollapsed: { excluded: "Collapsing the filter panel only changes how much of the page it covers." },
  setSortField: { tool: "binrom_set_library_view", op: "sort" },
  setSortDirection: { tool: "binrom_set_library_view", op: "direction" },
  setCurrentPage: { tool: "binrom_set_library_view", op: "page" },
  setPageSize: { tool: "binrom_set_library_view", op: "pageSize" },
  getById: { tool: "binrom_list_documents" },
  save: { excluded: "Saving bytes belongs to the editor page, whose tools serve it." },
  saveAs: { tool: "binrom_duplicate_document" },
  rename: { tool: "binrom_update_document", op: "name" },
  updateMetadata: { tool: "binrom_update_document" },
  deleteDocument: { tool: "binrom_delete_documents" },
  deleteMultiple: { tool: "binrom_delete_documents" },
  togglePinned: { tool: "binrom_update_document", op: "pinned" },
  nameExists: { tool: "binrom_list_documents", op: "search" },
  isCharacterRom: { tool: "binrom_list_documents", op: "characterRom" },
  getCharacterSetId: { tool: "binrom_open_document", op: "in character-editor" },
  loadCharacterRom: { tool: "binrom_duplicate_document", op: "a character ROM" },
  refresh: { excluded: "The library re-reads storage itself after every change; the tools always read the latest list." },
};

const LIBRARY_FEATURES: AgentCoverageMap<LibraryFeature, ToolName> = {
  "open-file": { tool: "binrom_open_file" },
  "drop-file": { tool: "binrom_open_file" },
  create: { tool: "binrom_go_to", op: "add" },
  import: { tool: "binrom_go_to", op: "import" },
  "export-all": { excluded: "The owner-only Export All link leads to a page that does not exist (reported)." },
  "view-mode": { tool: "binrom_set_library_view", op: "view" },
  "card-edit": { tool: "binrom_open_document", op: "in editor" },
  "card-export": { tool: "binrom_open_document", op: "in export" },
  "card-open-in-character-editor": { tool: "binrom_open_document", op: "in character-editor" },
  "card-rename": { tool: "binrom_update_document", op: "name" },
  "card-edit-metadata": { tool: "binrom_update_document" },
  "card-duplicate": { tool: "binrom_duplicate_document" },
  "card-pin": { tool: "binrom_update_document", op: "pinned" },
  "card-delete": { tool: "binrom_delete_documents" },
  "select-and-delete": { tool: "binrom_delete_documents" },
  tour: { excluded: "The tour describes the page's own controls; agents read the tool descriptions instead." },
};

export const AGENT_COVERAGE = { libraryActions: LIBRARY_ACTIONS, libraryFeatures: LIBRARY_FEATURES };
