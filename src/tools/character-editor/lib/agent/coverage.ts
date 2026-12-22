/**
 * Every Character ROM Editor feature, and the agent tool that serves it.
 *
 * The library, editor, snapshot and notes hooks' actions, the editor's
 * shortcut table and dialogs, and the shared document actions are catalogues
 * the compiler sees: one added fails typecheck here until it is mapped. The
 * pages' own controls are listed by hand.
 *
 * @module tools/character-editor/lib/agent/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { DocumentActionId } from "@/core/editor/lib/types";
import type { UseCharacterEditorResult } from "@/tools/character-editor/hooks/useCharacterEditor";
import type { UseCharacterLibraryResult } from "@/tools/character-editor/hooks/useCharacterLibrary";
import type { createEditorShortcuts } from "@/tools/character-editor/hooks/useKeyboardShortcuts";
import type { UseNotesResult } from "@/tools/character-editor/hooks/useNotes";
import type { UseSnapshotsResult } from "@/tools/character-editor/hooks/useSnapshots";
import type { CharacterEditorModal } from "@/tools/character-editor/lib/modals";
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

/** Drawing on the canvas changes pixels by pointer; an agent writes the pixels themselves. */
const DRAWN = { tool: "charrom_set_characters", op: "the drawn pixels, as rows" } as const;
const PIXEL_SELECTION = "A pixel selection gathers part of a character to move, copy or clear by pointer; charrom_read_characters and charrom_set_characters do it on whole rows.";

const EDITOR_ACTIONS: AgentCoverageMap<ActionsOf<UseCharacterEditorResult>, ToolName> = {
  setSelectedIndex: { tool: "charrom_select_characters", op: "indices" },
  toggleBatchSelection: { tool: "charrom_select_characters", op: "indices" },
  clearBatchSelection: { tool: "charrom_select_characters", op: "indices" },
  selectAll: { tool: "charrom_select_characters", op: "all" },
  selectIndices: { tool: "charrom_select_characters", op: "indices" },
  toggleSelectedPixel: DRAWN,
  setSelectedPixel: DRAWN,
  getSelectedPixelState: { tool: "charrom_read_characters" },
  rotateSelected: { tool: "charrom_transform_characters", op: "rotate-left, rotate-right" },
  shiftSelected: { tool: "charrom_transform_characters", op: "shift-*" },
  invertSelected: { tool: "charrom_transform_characters", op: "invert" },
  flipSelectedHorizontal: { tool: "charrom_transform_characters", op: "flip-horizontal" },
  flipSelectedVertical: { tool: "charrom_transform_characters", op: "flip-vertical" },
  clearSelected: { tool: "charrom_transform_characters", op: "clear" },
  fillSelected: { tool: "charrom_transform_characters", op: "fill" },
  centerSelected: { tool: "charrom_transform_characters", op: "center" },
  scaleSelected: { tool: "charrom_transform_characters", op: "scale" },
  addCharacter: { tool: "charrom_edit_characters", op: "add" },
  insertCharacterAfter: { tool: "charrom_edit_characters", op: "insert" },
  addCharacters: { tool: "charrom_add_from_set" },
  duplicateSelected: { tool: "charrom_edit_characters", op: "duplicate" },
  deleteSelected: { tool: "charrom_edit_characters", op: "delete" },
  copyCharacter: { tool: "charrom_edit_characters", op: "copy" },
  resizeCharacters: { tool: "charrom_resize_set" },
  updateCharacter: DRAWN,
  setCharacters: { tool: "charrom_edit_characters", op: "reorder" },
  replaceCharactersAtIndices: { tool: "charrom_set_characters" },
  undo: { tool: "charrom_move_history", op: "undo" },
  redo: { tool: "charrom_move_history", op: "redo" },
  jumpToHistory: { tool: "charrom_move_history", op: "jump" },
  startBatch: { excluded: "Groups a pointer drag into one undo step; every agent call is one step already." },
  endBatch: { excluded: "Groups a pointer drag into one undo step; every agent call is one step already." },
  clearHistory: { tool: "charrom_clear_history" },
  markSaved: { tool: "charrom_save_set" },
  reset: { tool: "charrom_reset_set" },
  recover: { tool: "charrom_recover_changes", op: "recover" },
  replaceState: { tool: "charrom_restore_snapshot" },
};

const SNAPSHOT_ACTIONS: AgentCoverageMap<ActionsOf<UseSnapshotsResult>, ToolName> = {
  saveNewSnapshot: { tool: "charrom_create_snapshot" },
  restore: { tool: "charrom_restore_snapshot" },
  remove: { tool: "charrom_delete_snapshot" },
  rename: { tool: "charrom_rename_snapshot" },
  refresh: { tool: "charrom_list_snapshots" },
};

const NOTES_ACTIONS: AgentCoverageMap<ActionsOf<UseNotesResult>, ToolName> = {
  addNote: { tool: "charrom_set_note", op: "no id" },
  updateNote: { tool: "charrom_set_note", op: "id" },
  deleteNote: { tool: "charrom_delete_note" },
  refresh: { tool: "charrom_list_notes" },
};

type EditorShortcut = keyof Parameters<typeof createEditorShortcuts>[0];

const DRAWING_TOOL = "Chooses the pointer's drawing tool; an agent writes pixels with charrom_set_characters.";

const EDITOR_SHORTCUTS: AgentCoverageMap<EditorShortcut, ToolName> = {
  undo: { tool: "charrom_move_history", op: "undo" },
  redo: { tool: "charrom_move_history", op: "redo" },
  save: { tool: "charrom_save_set" },
  rotateLeft: { tool: "charrom_transform_characters", op: "rotate-left" },
  rotateRight: { tool: "charrom_transform_characters", op: "rotate-right" },
  shiftUp: { tool: "charrom_transform_characters", op: "shift-up" },
  shiftDown: { tool: "charrom_transform_characters", op: "shift-down" },
  shiftLeft: { tool: "charrom_transform_characters", op: "shift-left" },
  shiftRight: { tool: "charrom_transform_characters", op: "shift-right" },
  invert: { tool: "charrom_transform_characters", op: "invert" },
  flipHorizontal: { tool: "charrom_transform_characters", op: "flip-horizontal" },
  flipVertical: { tool: "charrom_transform_characters", op: "flip-vertical" },
  selectAll: { tool: "charrom_select_characters", op: "all" },
  deleteSelected: { tool: "charrom_edit_characters", op: "delete" },
  addCharacter: { tool: "charrom_edit_characters", op: "add" },
  duplicateSelected: { tool: "charrom_edit_characters", op: "duplicate" },
  copyFromSet: { tool: "charrom_edit_characters", op: "copy" },
  showHelp: { excluded: "The shortcut sheet lists keys; agents read the tool descriptions instead." },
  navigatePrev: { tool: "charrom_select_characters", op: "move: previous" },
  navigateNext: { tool: "charrom_select_characters", op: "move: next" },
  navigatePageUp: { tool: "charrom_select_characters", op: "move: page-up" },
  navigatePageDown: { tool: "charrom_select_characters", op: "move: page-down" },
  navigateFirst: { tool: "charrom_select_characters", op: "move: first" },
  navigateLast: { tool: "charrom_select_characters", op: "move: last" },
  goToCharacter: { tool: "charrom_select_characters", op: "indices" },
  showAsciiMap: { tool: "charrom_read_characters" },
  showTextPreview: { tool: "charrom_preview_text" },
  showSnapshots: { tool: "charrom_list_snapshots" },
  showNotes: { tool: "charrom_list_notes" },
  exportSet: { tool: "charrom_open_set", op: "in export" },
  importSet: { tool: "charrom_add_from_set" },
  pasteHex: { tool: "charrom_paste_bytes" },
  shareSet: { tool: "charrom_share_set" },
  saveAs: { tool: "charrom_save_set_as" },
  editMetadata: { tool: "charrom_update_set" },
  resetChanges: { tool: "charrom_reset_set" },
  reorderCharacters: { tool: "charrom_edit_characters", op: "reorder" },
  zoomToFit: { tool: "charrom_set_view", op: "fit" },
  selectPencil: { excluded: DRAWING_TOOL },
  selectBrush: { excluded: DRAWING_TOOL },
  selectLine: { excluded: DRAWING_TOOL },
  selectRectangle: { excluded: DRAWING_TOOL },
  selectEllipse: { excluded: DRAWING_TOOL },
  selectFill: { excluded: DRAWING_TOOL },
  selectSelection: { excluded: DRAWING_TOOL },
  toggleDrawMode: { excluded: DRAWING_TOOL },
  copySelection: { excluded: PIXEL_SELECTION },
  cutSelection: { excluded: PIXEL_SELECTION },
  pasteSelection: { excluded: PIXEL_SELECTION },
  deleteSelectionPixels: { excluded: PIXEL_SELECTION },
  cancelSelection: { excluded: PIXEL_SELECTION },
  commitSelectionMove: { excluded: PIXEL_SELECTION },
};

const EDITOR_MODALS: AgentCoverageMap<CharacterEditorModal, ToolName> = {
  "shortcuts-help": { excluded: "The shortcut sheet lists keys; agents read the tool descriptions instead." },
  metadata: { tool: "charrom_update_set" },
  notes: { tool: "charrom_list_notes" },
  "delete-confirm": { tool: "charrom_delete_sets" },
  "reset-confirm": { tool: "charrom_reset_set" },
  "clear-history-confirm": { tool: "charrom_clear_history" },
  "delete-character-confirm": { tool: "charrom_edit_characters", op: "delete" },
  "leave-confirm": { tool: "charrom_go_to" },
  "save-as": { tool: "charrom_save_set_as" },
  duplicate: { tool: "charrom_duplicate_set" },
  resize: { tool: "charrom_resize_set" },
  import: { tool: "charrom_add_from_set" },
  copy: { tool: "charrom_edit_characters", op: "copy" },
  reorder: { tool: "charrom_edit_characters", op: "reorder" },
  scale: { tool: "charrom_transform_characters", op: "scale" },
  "hex-paste": { tool: "charrom_paste_bytes" },
  goto: { tool: "charrom_select_characters", op: "indices" },
  "ascii-map": { tool: "charrom_read_characters" },
  "text-preview": { tool: "charrom_preview_text" },
  snapshots: { tool: "charrom_list_snapshots" },
  share: { tool: "charrom_share_set" },
  "overlay-search": { tool: "charrom_set_view", op: "overlay" },
  "similar-characters": { tool: "charrom_find_similar" },
};

const EDITOR_DOCUMENT_ACTIONS: AgentCoverageMap<DocumentActionId, ToolName> = {
  new: { tool: "charrom_go_to", op: "add" },
  save: { tool: "charrom_save_set" },
  saveAs: { tool: "charrom_save_set_as" },
  duplicate: { tool: "charrom_duplicate_set" },
  delete: { tool: "charrom_delete_sets" },
  editMetadata: { tool: "charrom_update_set" },
  notes: { tool: "charrom_list_notes" },
  undo: { tool: "charrom_move_history", op: "undo" },
  redo: { tool: "charrom_move_history", op: "redo" },
  reset: { tool: "charrom_reset_set" },
  snapshots: { tool: "charrom_list_snapshots" },
  import: { tool: "charrom_go_to", op: "import" },
  export: { tool: "charrom_open_set", op: "in export" },
  share: { tool: "charrom_share_set" },
  tips: { excluded: "The tips describe the page's own controls; agents read the tool descriptions instead." },
  keyboardShortcuts: { excluded: "The shortcut sheet lists keys; agents read the tool descriptions instead." },
};

type EditorFeature =
  | "canvas"
  | "brush-size"
  | "fill-mode"
  | "pixel-selection-strip"
  | "hover-coordinates"
  | "sidebar"
  | "context-menu"
  | "transform-bar"
  | "overlay-strip"
  | "zoom"
  | "colors"
  | "history-slider"
  | "recovery-question"
  | "header-info"
  | "unsaved-warning";

const EDITOR_FEATURES: AgentCoverageMap<EditorFeature, ToolName> = {
  canvas: DRAWN,
  "brush-size": { excluded: DRAWING_TOOL },
  "fill-mode": { excluded: DRAWING_TOOL },
  "pixel-selection-strip": { excluded: PIXEL_SELECTION },
  "hover-coordinates": { excluded: "Reports where the pointer is; an agent names pixels by row and column itself." },
  sidebar: { tool: "charrom_select_characters" },
  "context-menu": { tool: "charrom_transform_characters", op: "invert, clear, fill; copy and delete through charrom_edit_characters" },
  "transform-bar": { tool: "charrom_transform_characters" },
  "overlay-strip": { tool: "charrom_set_view", op: "overlay, overlayMode" },
  zoom: { tool: "charrom_set_view", op: "zoom, fit" },
  colors: { tool: "charrom_set_view", op: "colors, customColors" },
  "history-slider": { tool: "charrom_get_history" },
  "recovery-question": { tool: "charrom_recover_changes" },
  "header-info": { tool: "charrom_get_set" },
  "unsaved-warning": { tool: "charrom_go_to", op: "asks before leaving unsaved changes" },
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
  editorActions: EDITOR_ACTIONS,
  snapshotActions: SNAPSHOT_ACTIONS,
  notesActions: NOTES_ACTIONS,
  editorShortcuts: EDITOR_SHORTCUTS,
  editorModals: EDITOR_MODALS,
  editorDocumentActions: EDITOR_DOCUMENT_ACTIONS,
  editorFeatures: EDITOR_FEATURES,
};
