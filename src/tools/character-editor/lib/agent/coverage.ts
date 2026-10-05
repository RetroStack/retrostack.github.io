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

type AddFeature = "details-step" | "source-mode" | "copy-search" | "copy-select" | "dimensions" | "dimension-presets" | "anchor" | "character-count" | "count-presets" | "create";

const ADD_FEATURES: AgentCoverageMap<AddFeature, ToolName> = {
  "details-step": { tool: "charrom_create_set", op: "name and details" },
  "source-mode": { tool: "charrom_create_set", op: "copyFrom" },
  "copy-search": { tool: "charrom_list_copy_sources", op: "search" },
  "copy-select": { tool: "charrom_create_set", op: "copyFrom" },
  dimensions: { tool: "charrom_create_set", op: "width, height" },
  "dimension-presets": { tool: "charrom_create_set", op: "width, height" },
  anchor: { tool: "charrom_create_set", op: "anchor" },
  "character-count": { tool: "charrom_create_set", op: "characters" },
  "count-presets": { tool: "charrom_create_set", op: "characters" },
  create: { tool: "charrom_create_set" },
};

type ImportHubFeature = "binary" | "image" | "font" | "bdf" | "psf" | "text" | "editor-return";

const IMPORT_HUB_FEATURES: AgentCoverageMap<ImportHubFeature, ToolName> = {
  binary: { tool: "charrom_go_to", op: "import-binary" },
  image: { tool: "charrom_go_to", op: "import-image" },
  font: { tool: "charrom_go_to", op: "import-font" },
  bdf: { tool: "charrom_go_to", op: "import-bdf" },
  psf: { tool: "charrom_go_to", op: "import-psf" },
  text: { tool: "charrom_go_to", op: "import-text" },
  "editor-return": { excluded: "The links carry where the editor's Back button returns to; an agent opens the imported set itself from the importer's result." },
};

type SharedFeature = "preview" | "details" | "save-as-name" | "import" | "cancel";

const SHARED_FEATURES: AgentCoverageMap<SharedFeature, ToolName> = {
  preview: { tool: "charrom_get_shared", op: "glyphs" },
  details: { tool: "charrom_get_shared" },
  "save-as-name": { tool: "charrom_save_shared", op: "name" },
  import: { tool: "charrom_save_shared" },
  cancel: { tool: "charrom_go_to", op: "library" },
};

type ExportAllFeature = "filter-bar" | "sort" | "select" | "select-all" | "add-filtered" | "clear-selection" | "size-estimate" | "export" | "empty-results-clear";

const EXPORT_ALL_FEATURES: AgentCoverageMap<ExportAllFeature, ToolName> = {
  "filter-bar": { tool: "charrom_list_sets" },
  sort: { tool: "charrom_list_sets", op: "sort, direction" },
  select: { tool: "charrom_export_sets", op: "ids" },
  "select-all": { tool: "charrom_export_sets", op: "all" },
  "add-filtered": { tool: "charrom_export_sets", op: "ids from charrom_list_sets" },
  "clear-selection": { excluded: "The selection only gathers sets for Export; the tool takes them directly." },
  "size-estimate": { tool: "charrom_export_sets", op: "the text's total length" },
  export: { tool: "charrom_export_sets" },
  "empty-results-clear": { tool: "charrom_list_sets", op: "clearFilters" },
};

/** What every importer page has: its metadata step, its preview, and its two save buttons. */
type ImporterCommon = "metadata-step" | "preview" | "save-to-library" | "save-and-edit" | "back-to-hub";

const importerCommon = (tool: ToolName): AgentCoverageMap<ImporterCommon, ToolName> => ({
  "metadata-step": { tool, op: "name and details" },
  preview: { tool, op: "preview" },
  "save-to-library": { tool, op: "open: false" },
  "save-and-edit": { tool },
  "back-to-hub": { tool: "charrom_go_to", op: "import" },
});

const encoding = (tool: ToolName) => ({
  dimensions: { tool, op: "width, height" },
  "dimension-presets": { tool, op: "width, height" },
  padding: { tool, op: "padding" },
  "bit-direction": { tool, op: "bitDirection" },
  "byte-order": { tool, op: "byteOrder" },
});

const BINARY_IMPORT_FEATURES: AgentCoverageMap<ImporterCommon | "upload" | "example" | "binary-editor-handoff" | "dimensions" | "dimension-presets" | "padding" | "bit-direction" | "byte-order", ToolName> = {
  ...importerCommon("charrom_import_binary"),
  ...encoding("charrom_import_binary"),
  upload: { tool: "charrom_import_binary", op: "file" },
  example: { tool: "charrom_import_binary", op: "example" },
  "binary-editor-handoff": { tool: "charrom_import_binary", op: "file left out" },
};

const TEXT_IMPORT_FEATURES: AgentCoverageMap<ImporterCommon | "paste" | "parse-status" | "dimensions" | "dimension-presets" | "padding" | "bit-direction" | "byte-order", ToolName> = {
  ...importerCommon("charrom_import_text"),
  ...encoding("charrom_import_text"),
  paste: { tool: "charrom_import_text", op: "text" },
  "parse-status": { tool: "charrom_import_text", op: "detectedFormat, invalidValues" },
};

const BDF_IMPORT_FEATURES: AgentCoverageMap<ImporterCommon | "upload" | "dimensions" | "code-range" | "center-glyphs" | "preserve-offset" | "font-info", ToolName> = {
  ...importerCommon("charrom_import_bdf"),
  upload: { tool: "charrom_import_bdf", op: "file" },
  dimensions: { tool: "charrom_import_bdf", op: "width, height" },
  "code-range": { tool: "charrom_import_bdf", op: "startCode, endCode" },
  "center-glyphs": { tool: "charrom_import_bdf", op: "centerGlyphs" },
  "preserve-offset": { tool: "charrom_import_bdf", op: "preserveOffset" },
  "font-info": { tool: "charrom_import_bdf", op: "fontCodes, imported, missing" },
};

const PSF_IMPORT_FEATURES: AgentCoverageMap<ImporterCommon | "upload" | "dimensions" | "glyph-range" | "anchor" | "font-info", ToolName> = {
  ...importerCommon("charrom_import_psf"),
  upload: { tool: "charrom_import_psf", op: "file" },
  dimensions: { tool: "charrom_import_psf", op: "width, height" },
  "glyph-range": { tool: "charrom_import_psf", op: "startGlyph, endGlyph" },
  anchor: { tool: "charrom_import_psf", op: "anchor" },
  "font-info": { tool: "charrom_import_psf", op: "font" },
};

const FONT_IMPORT_FEATURES: AgentCoverageMap<
  ImporterCommon | "upload" | "dimensions" | "dimension-presets" | "font-size" | "code-range" | "range-presets" | "threshold" | "center-glyphs" | "baseline" | "progress",
  ToolName
> = {
  ...importerCommon("charrom_import_font"),
  upload: { tool: "charrom_import_font", op: "file" },
  dimensions: { tool: "charrom_import_font", op: "width, height" },
  "dimension-presets": { tool: "charrom_import_font", op: "width, height" },
  "font-size": { tool: "charrom_import_font", op: "fontSize" },
  "code-range": { tool: "charrom_import_font", op: "startCode, endCode" },
  "range-presets": { tool: "charrom_import_font", op: "startCode, endCode" },
  threshold: { tool: "charrom_import_font", op: "threshold" },
  "center-glyphs": { tool: "charrom_import_font", op: "centerGlyphs" },
  baseline: { tool: "charrom_import_font", op: "baselineOffset" },
  progress: { excluded: "The progress bar reports a parse the call awaits; the call returns when it is done." },
};

const IMAGE_IMPORT_FEATURES: AgentCoverageMap<
  | ImporterCommon
  | "upload"
  | "settings-from-png"
  | "dimensions"
  | "dimension-presets"
  | "offset"
  | "gap"
  | "pixel-size"
  | "grid-count"
  | "threshold"
  | "invert"
  | "rotation"
  | "reading-order"
  | "pickers"
  | "grid-line-offset",
  ToolName
> = {
  ...importerCommon("charrom_import_image"),
  upload: { tool: "charrom_import_image", op: "file" },
  "settings-from-png": { tool: "charrom_import_image", op: "settingsFromFile" },
  dimensions: { tool: "charrom_import_image", op: "width, height" },
  "dimension-presets": { tool: "charrom_import_image", op: "width, height" },
  offset: { tool: "charrom_import_image", op: "offsetX, offsetY" },
  gap: { tool: "charrom_import_image", op: "gapX, gapY" },
  "pixel-size": { tool: "charrom_import_image", op: "pixelWidth, pixelHeight" },
  "grid-count": { tool: "charrom_import_image", op: "columns, rows" },
  threshold: { tool: "charrom_import_image", op: "threshold" },
  invert: { tool: "charrom_import_image", op: "invert" },
  rotation: { tool: "charrom_import_image", op: "rotation" },
  "reading-order": { tool: "charrom_import_image", op: "readingOrder" },
  pickers: { tool: "charrom_import_image", op: "offsetX/Y, gapX/Y, pixelWidth/Height: the clicks only measure these" },
  "grid-line-offset": { excluded: "The grid line offset moves the overlay drawn to line the grid up by eye; it changes nothing that is imported." },
};

export const AGENT_COVERAGE = {
  libraryActions: LIBRARY_ACTIONS,
  libraryFeatures: LIBRARY_FEATURES,
  addFeatures: ADD_FEATURES,
  importHubFeatures: IMPORT_HUB_FEATURES,
  sharedFeatures: SHARED_FEATURES,
  exportAllFeatures: EXPORT_ALL_FEATURES,
  binaryImportFeatures: BINARY_IMPORT_FEATURES,
  textImportFeatures: TEXT_IMPORT_FEATURES,
  bdfImportFeatures: BDF_IMPORT_FEATURES,
  psfImportFeatures: PSF_IMPORT_FEATURES,
  fontImportFeatures: FONT_IMPORT_FEATURES,
  imageImportFeatures: IMAGE_IMPORT_FEATURES,
};
