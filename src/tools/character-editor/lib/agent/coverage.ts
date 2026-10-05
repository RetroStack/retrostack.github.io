/**
 * Every Character ROM Editor feature, and the agent tool that serves it.
 *
 * The library hook's actions are a catalogue the compiler sees: one added
 * fails typecheck here until it is mapped. The library page's buttons, filter
 * bar and card menu are listed by hand.
 *
 * @module tools/character-editor/lib/agent/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { UseCharacterLibraryResult } from "@/tools/character-editor/hooks/useCharacterLibrary";
import type { AGENT_SURFACES } from "@/tools/character-editor/lib/agent/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type ActionsOf<T> = { [K in keyof T]: T[K] extends (...args: never[]) => unknown ? K : never }[keyof T];

const LIBRARY_ACTIONS: AgentCoverageMap<ActionsOf<UseCharacterLibraryResult>, ToolName> = {
  refresh: { tool: "charrom_list_sets", op: "every call reads the library afresh; the error state's Retry has nothing more to offer" },
  getById: { tool: "charrom_list_sets" },
  save: { excluded: "Saving a set's glyphs belongs to the editor page, whose tools serve it." },
  saveAs: { tool: "charrom_duplicate_set" },
  rename: { tool: "charrom_update_set", op: "name" },
  updateMetadata: { tool: "charrom_update_set" },
  deleteSet: { tool: "charrom_delete_sets" },
  togglePinned: { tool: "charrom_update_set", op: "pinned" },
  search: { tool: "charrom_list_sets", op: "search" },
  filterBySize: { tool: "charrom_list_sets", op: "widths, heights" },
  nameExists: { tool: "charrom_list_sets", op: "search" },
};

type LibraryFeature =
  | "create"
  | "import"
  | "export-all"
  | "filter-bar"
  | "sort"
  | "pagination"
  | "view-mode"
  | "selection-mode"
  | "delete-selected"
  | "export-selected"
  | "card-edit"
  | "card-export"
  | "card-rename"
  | "card-edit-metadata"
  | "card-duplicate"
  | "card-pin"
  | "card-delete"
  | "empty-results-clear"
  | "storage-notice"
  | "tour";

const LIBRARY_FEATURES: AgentCoverageMap<LibraryFeature, ToolName> = {
  create: { tool: "charrom_go_to", op: "add" },
  import: { tool: "charrom_go_to", op: "import" },
  "export-all": { tool: "charrom_go_to", op: "export-all" },
  "filter-bar": { tool: "charrom_set_library_view" },
  sort: { tool: "charrom_set_library_view", op: "sort, direction" },
  pagination: { tool: "charrom_set_library_view", op: "page, pageSize" },
  "view-mode": { tool: "charrom_set_library_view", op: "view" },
  "selection-mode": { excluded: "Selection mode only gathers sets for the selected-sets actions; the tools take the ids directly." },
  "delete-selected": { tool: "charrom_delete_sets" },
  "export-selected": { tool: "charrom_open_set", op: "in export" },
  "card-edit": { tool: "charrom_open_set", op: "in editor" },
  "card-export": { tool: "charrom_open_set", op: "in export" },
  "card-rename": { tool: "charrom_update_set", op: "name" },
  "card-edit-metadata": { tool: "charrom_update_set" },
  "card-duplicate": { tool: "charrom_duplicate_set" },
  "card-pin": { tool: "charrom_update_set", op: "pinned" },
  "card-delete": { tool: "charrom_delete_sets" },
  "empty-results-clear": { tool: "charrom_set_library_view", op: "clearFilters" },
  "storage-notice": { excluded: "The notice that this browser keeps sets in localStorage describes the browser, not something to do." },
  tour: { excluded: "The tour describes the page's own controls; agents read the tool descriptions instead." },
};

export const AGENT_COVERAGE = { libraryActions: LIBRARY_ACTIONS, libraryFeatures: LIBRARY_FEATURES };
