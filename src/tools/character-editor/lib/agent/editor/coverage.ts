/**
 * Every feature of the Character ROM Editor's editor page, and the agent tool
 * that serves it.
 *
 * The editor, snapshot and notes hooks' actions, the shortcut table, the
 * page's dialogs and the shared document actions are catalogues the compiler
 * sees: one added fails typecheck here until it is mapped. The page's own
 * controls are listed by hand.
 *
 * @module tools/character-editor/lib/agent/editor/coverage
 */

import type { AgentCoverageMap, SurfaceToolName, ActionsOf } from "@/core/agent/lib/coverage";
import type { DocumentActionId } from "@/core/editor/lib/types";
import type { UseCharacterEditorResult } from "@/tools/character-editor/hooks/useCharacterEditor";
import type { CANVAS_KEYS, createEditorShortcuts } from "@/tools/character-editor/hooks/useKeyboardShortcuts";
import type { UseNotesResult } from "@/tools/character-editor/hooks/useNotes";
import type { UseSnapshotsResult } from "@/tools/character-editor/hooks/useSnapshots";
import type { CharacterEditorModal } from "@/tools/character-editor/lib/modals";
import type { AGENT_SURFACES } from "@/tools/character-editor/lib/agent/editor/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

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
  "open-file": { tool: "charrom_open_set", op: "in editor" },
  "save-as": { tool: "charrom_save_set_as", op: "name, folder" },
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

const PIXEL_CURSOR = "Moves the keyboard's pixel cursor on the canvas; an agent names the pixels it writes in charrom_set_characters.";

/** The pixel canvas's own keys, which are no shortcuts of the page. */
const CANVAS_KEY_COVERAGE: AgentCoverageMap<keyof typeof CANVAS_KEYS, ToolName> = {
  cursorUp: { excluded: PIXEL_CURSOR },
  cursorDown: { excluded: PIXEL_CURSOR },
  cursorLeft: { excluded: PIXEL_CURSOR },
  cursorRight: { excluded: PIXEL_CURSOR },
  pressPixel: { excluded: "The pointer's press, from the keyboard; an agent writes pixels with charrom_set_characters." },
};

export const AGENT_COVERAGE = {
  editorActions: EDITOR_ACTIONS,
  snapshotActions: SNAPSHOT_ACTIONS,
  notesActions: NOTES_ACTIONS,
  editorShortcuts: EDITOR_SHORTCUTS,
  canvasKeys: CANVAS_KEY_COVERAGE,
  editorModals: EDITOR_MODALS,
  editorDocumentActions: EDITOR_DOCUMENT_ACTIONS,
  editorFeatures: EDITOR_FEATURES,
};
