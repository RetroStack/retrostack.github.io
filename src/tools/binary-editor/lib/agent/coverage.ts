/**
 * Every Binary ROM Editor feature, and the agent tool that serves it.
 *
 * The library hook's actions, the import formats, the fill patterns and the region steps are
 * catalogues the compiler sees: one added fails typecheck here until it is
 * mapped. The pages' buttons and fields are listed by hand.
 *
 * @module tools/binary-editor/lib/agent/coverage
 */

import type { AgentCoverageMap, SurfaceToolName, ActionsOf } from "@/core/agent/lib/coverage";
import type { UseBinaryLibraryResult } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import type { AGENT_SURFACES } from "@/tools/binary-editor/lib/agent/specs";
import type { RegionStep } from "@/tools/binary-editor/lib/diff/compare";
import type { ExportFormat } from "@/tools/binary-editor/lib/export/formats";
import type { ImportFormat } from "@/tools/binary-editor/lib/import/formats";
import type { FillPattern } from "@/tools/binary-editor/lib/library/newDocuments";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;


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
  | "recently-opened"
  | "recently-opened-clear"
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
  "export-all": { tool: "binrom_go_to", op: "export-all" },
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
  "recently-opened": { tool: "binrom_list_documents", op: "recent" },
  "recently-opened-clear": { tool: "binrom_set_library_view", op: "clearRecent" },
  tour: { excluded: "The tour describes the page's own controls; agents read the tool descriptions instead." },
};

type ExportAllFeature = "filter-bar" | "sort" | "select" | "select-all" | "add-filtered" | "clear-selection" | "selection-size" | "export" | "empty-results-clear";

const EXPORT_ALL_FEATURES: AgentCoverageMap<ExportAllFeature, ToolName> = {
  "filter-bar": { tool: "binrom_list_documents" },
  sort: { tool: "binrom_list_documents", op: "sort, direction" },
  select: { tool: "binrom_export_documents", op: "ids" },
  "select-all": { tool: "binrom_export_documents", op: "all" },
  "add-filtered": { tool: "binrom_export_documents", op: "ids from binrom_list_documents" },
  "clear-selection": { excluded: "The selection only gathers documents for Export; the tool takes them directly." },
  "selection-size": { tool: "binrom_list_documents", op: "each document's size" },
  export: { tool: "binrom_export_documents" },
  "empty-results-clear": { tool: "binrom_list_documents", op: "clearFilters" },
};

type AddFeature = "details" | "source-empty" | "source-copy" | "size" | "size-presets" | "copy-search" | "steps" | "back-link";

const ADD_FEATURES: AgentCoverageMap<AddFeature, ToolName> = {
  details: { tool: "binrom_create_document", op: "name, description, manufacturer, system, chip, locale, source, tags" },
  "source-empty": { tool: "binrom_create_document", op: "size, fill" },
  "source-copy": { tool: "binrom_create_document", op: "copyFrom" },
  size: { tool: "binrom_create_document", op: "size" },
  "size-presets": { tool: "binrom_create_document", op: "size" },
  "copy-search": { tool: "binrom_list_copy_sources", op: "search" },
  steps: { excluded: "The three steps only split one form across screens; the tool takes the whole form at once." },
  "back-link": { tool: "binrom_go_to", op: "library" },
};

const FILL_PATTERNS: AgentCoverageMap<FillPattern, ToolName> = {
  zero: { tool: "binrom_create_document", op: "fill zero" },
  ff: { tool: "binrom_create_document", op: "fill ff" },
  aa: { tool: "binrom_create_document", op: "fill aa" },
  "55": { tool: "binrom_create_document", op: "fill 55" },
  random: { tool: "binrom_create_document", op: "fill random" },
};

const IMPORT_FORMATS: AgentCoverageMap<ImportFormat, ToolName> = {
  auto: { tool: "binrom_import_file", op: "format auto" },
  binary: { tool: "binrom_import_file", op: "format binary" },
  "intel-hex": { tool: "binrom_import_file", op: "format intel-hex" },
  "s-record": { tool: "binrom_import_file", op: "format s-record" },
  "c-array": { tool: "binrom_import_file", op: "format c-array" },
  assembly: { tool: "binrom_import_file", op: "format assembly" },
  "hex-dump": { tool: "binrom_import_file", op: "format hex-dump" },
};

type ImportFeature = "upload" | "preview" | "name" | "import-to-library" | "cancel" | "import-another" | "go-to-library";

const IMPORT_FEATURES: AgentCoverageMap<ImportFeature, ToolName> = {
  upload: { tool: "binrom_import_file", op: "file" },
  preview: { tool: "binrom_import_file", op: "format, size, addresses, entry point and warnings come back" },
  name: { tool: "binrom_import_file", op: "name" },
  "import-to-library": { tool: "binrom_import_file" },
  cancel: { excluded: "Cancel drops a preview the tool never leaves open: it parses and saves in one call." },
  "import-another": { excluded: "Import Another only clears the page for the next upload; the tool takes a file each call." },
  "go-to-library": { tool: "binrom_go_to", op: "library" },
};

type SharedFeature = "details" | "hex-preview" | "save-to-library" | "download" | "back-link";

const SHARED_FEATURES: AgentCoverageMap<SharedFeature, ToolName> = {
  details: { tool: "binrom_get_shared", op: "name, description, size, checksum" },
  "hex-preview": { tool: "binrom_get_shared", op: "preview" },
  "save-to-library": { tool: "binrom_save_shared" },
  download: { tool: "binrom_export_shared" },
  "back-link": { tool: "binrom_go_to", op: "library" },
};

type CompareFeature =
  | "drop-original"
  | "drop-modified"
  | "remove-file"
  | "swap"
  | "clear"
  | "summary"
  | "statistics"
  | "legend"
  | "diff-panes"
  | "click-byte"
  | "keyboard-f7";

const COMPARE_FEATURES: AgentCoverageMap<CompareFeature, ToolName> = {
  "drop-original": { tool: "binrom_compare_files", op: "original" },
  "drop-modified": { tool: "binrom_compare_files", op: "modified" },
  "remove-file": { tool: "binrom_compare_files", op: "a new file replaces one; clear removes both" },
  swap: { tool: "binrom_compare_files", op: "swap" },
  clear: { tool: "binrom_compare_files", op: "clear" },
  summary: { tool: "binrom_compare_files", op: "summary" },
  statistics: { tool: "binrom_compare_files", op: "stats" },
  legend: { tool: "binrom_compare_files", op: "stats: modified, added and removed bytes" },
  "diff-panes": { tool: "binrom_get_differences" },
  "click-byte": { tool: "binrom_set_compare_view", op: "offset" },
  "keyboard-f7": { tool: "binrom_set_compare_view", op: "step next, previous" },
};

const REGION_STEPS: AgentCoverageMap<RegionStep, ToolName> = {
  first: { tool: "binrom_set_compare_view", op: "step first" },
  previous: { tool: "binrom_set_compare_view", op: "step previous" },
  next: { tool: "binrom_set_compare_view", op: "step next" },
  last: { tool: "binrom_set_compare_view", op: "step last" },
};

const EXPORT_FORMATS: AgentCoverageMap<ExportFormat, ToolName> = {
  binary: { tool: "binrom_set_export_options", op: "format binary" },
  "intel-hex": { tool: "binrom_set_export_options", op: "format intel-hex, intelHex" },
  "s-record": { tool: "binrom_set_export_options", op: "format s-record, sRecord" },
  "c-array": { tool: "binrom_set_export_options", op: "format c-array, cArray" },
  assembly: { tool: "binrom_set_export_options", op: "format assembly, assembly" },
};

type ExportFeature = "filename" | "export-file" | "copy" | "preview" | "back-to-editor" | "return-to-library";

const EXPORT_FEATURES: AgentCoverageMap<ExportFeature, ToolName> = {
  filename: { tool: "binrom_set_export_options", op: "filename" },
  "export-file": { tool: "binrom_export_document", op: "download" },
  copy: { tool: "binrom_export_document", op: "text formats come back as text" },
  preview: { tool: "binrom_get_export", op: "preview" },
  "back-to-editor": { tool: "binrom_open_editor" },
  "return-to-library": { tool: "binrom_go_to", op: "library" },
};

export const AGENT_COVERAGE = {
  exportFormats: EXPORT_FORMATS,
  exportFeatures: EXPORT_FEATURES,
  compareFeatures: COMPARE_FEATURES,
  regionSteps: REGION_STEPS,
  libraryActions: LIBRARY_ACTIONS,
  libraryFeatures: LIBRARY_FEATURES,
  exportAllFeatures: EXPORT_ALL_FEATURES,
  addFeatures: ADD_FEATURES,
  fillPatterns: FILL_PATTERNS,
  importFormats: IMPORT_FORMATS,
  importFeatures: IMPORT_FEATURES,
  sharedFeatures: SHARED_FEATURES,
};
