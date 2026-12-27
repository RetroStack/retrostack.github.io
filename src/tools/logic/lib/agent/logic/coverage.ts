/**
 * Every Logic Simulator feature, and the agent tool that serves it.
 *
 * The schematic's slices, its modes, decoration kinds, alignments and
 * distributions are catalogues the compiler sees: one added fails typecheck
 * here until it is mapped. The keyboard, toolbars and panels are listed by
 * hand.
 *
 * @module tools/logic/lib/agent/logic/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { SchematicActionsSlice, SchematicDebugSlice, SchematicFileSlice, SchematicModeSlice } from "@/tools/logic/hooks/useSchematicState";
import type { AGENT_SURFACES } from "@/tools/logic/lib/agent/logic/specs";
import type { BezierEditMode, ComponentMode, DecorationType, DistributionAxis, EditMouseMode, HorizontalAlignment, VerticalAlignment } from "@/tools/logic/lib/types";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

const MODES: AgentCoverageMap<ComponentMode, ToolName> = {
  edit: { tool: "logic_set_mode", op: "edit" },
  run: { tool: "logic_set_mode", op: "run" },
  debug: { tool: "logic_set_mode", op: "debug" },
};

const MODE_SLICE: AgentCoverageMap<keyof SchematicModeSlice, ToolName> = {
  mode: { tool: "logic_get_state" },
  setMode: { tool: "logic_set_mode" },
  editMouseMode: { tool: "logic_get_state" },
  setEditMouseMode: { tool: "logic_set_view", op: "mouseMode" },
  bezierEditMode: { excluded: "the pointer mode the bezier point tools use; logic_edit_decoration adds and removes points directly" },
  setBezierEditMode: { excluded: "the pointer mode the bezier point tools use; logic_edit_decoration adds and removes points directly" },
  touchSelectMode: { tool: "logic_get_state" },
  setTouchSelectMode: { tool: "logic_set_view", op: "touchSelect" },
};

const MOUSE_MODES: AgentCoverageMap<EditMouseMode, ToolName> = {
  select: { tool: "logic_set_view", op: "mouseMode" },
  pan: { tool: "logic_set_view", op: "mouseMode" },
};

const BEZIER_MODES: AgentCoverageMap<BezierEditMode, ToolName> = {
  normal: { excluded: "the pointer mode for dragging a bezier's points; logic_edit_decoration changes it by its points" },
  add: { tool: "logic_edit_decoration", op: "addPoint" },
  remove: { tool: "logic_edit_decoration", op: "removePoint" },
};

const DECORATIONS: AgentCoverageMap<DecorationType, ToolName> = {
  line: { tool: "logic_add_decoration", op: "line" },
  rectangle: { tool: "logic_add_decoration", op: "rectangle" },
  circle: { tool: "logic_add_decoration", op: "circle" },
  ellipse: { tool: "logic_add_decoration", op: "ellipse" },
  text: { tool: "logic_add_decoration", op: "text" },
  bezier: { tool: "logic_add_decoration", op: "bezier" },
  image: { tool: "logic_add_decoration", op: "image" },
};

const ALIGNMENTS: AgentCoverageMap<HorizontalAlignment | VerticalAlignment, ToolName> = {
  left: { tool: "logic_arrange", op: "align_left" },
  center: { tool: "logic_arrange", op: "align_center" },
  right: { tool: "logic_arrange", op: "align_right" },
  top: { tool: "logic_arrange", op: "align_top" },
  middle: { tool: "logic_arrange", op: "align_middle" },
  bottom: { tool: "logic_arrange", op: "align_bottom" },
};

const DISTRIBUTIONS: AgentCoverageMap<DistributionAxis, ToolName> = {
  horizontal: { tool: "logic_arrange", op: "distribute_horizontal" },
  vertical: { tool: "logic_arrange", op: "distribute_vertical" },
};

const ACTIONS: AgentCoverageMap<keyof SchematicActionsSlice, ToolName> = {
  deleteSelected: { tool: "logic_delete_items" },
  duplicateSelected: { tool: "logic_arrange", op: "duplicate" },
  alignSelected: { tool: "logic_arrange", op: "align_*" },
  distributeSelected: { tool: "logic_arrange", op: "distribute_*" },
  rotateSelected: { tool: "logic_arrange", op: "rotate_*" },
  flipSelected: { tool: "logic_arrange", op: "flip_*" },
  createGroup: { tool: "logic_arrange", op: "group" },
  ungroupSelected: { tool: "logic_arrange", op: "ungroup" },
  copy: { tool: "logic_use_clipboard", op: "copy" },
  cut: { tool: "logic_use_clipboard", op: "cut" },
  paste: { tool: "logic_use_clipboard", op: "paste" },
  canPaste: { tool: "logic_get_state" },
};

const DEBUG: AgentCoverageMap<keyof SchematicDebugSlice, ToolName> = {
  sniffers: { tool: "logic_get_trace", op: "sniffers" },
  snifferData: { tool: "logic_get_trace", op: "sniffers" },
  selectedSniffer: { excluded: "which sniffer the analyzer highlights; sniffers are named by id in every call" },
  setSelectedSniffer: { excluded: "which sniffer the analyzer highlights; sniffers are named by id in every call" },
  addSniffer: { tool: "logic_edit_sniffers", op: "add" },
  removeSniffer: { tool: "logic_edit_sniffers", op: "remove" },
  renameSniffer: { tool: "logic_edit_sniffers", op: "rename" },
  recordSnifferValues: { tool: "logic_control_runtime", op: "step" },
  clearSnifferHistory: { tool: "logic_edit_sniffers", op: "clear_history" },
  tickLogs: { tool: "logic_get_trace", op: "tick_log" },
  clearTickLogs: { tool: "logic_set_mode", op: "leaving debug clears it, as in the UI" },
};

const FILE: AgentCoverageMap<keyof SchematicFileSlice, ToolName> = {
  newSchematic: { tool: "logic_new_schematic" },
  loadSchematic: { tool: "logic_open_file" },
  saveSchematic: { tool: "logic_save_file" },
  captureDocument: { tool: "logic_save_file" },
  recoverDocument: { tool: "logic_recover", op: "recover" },
  isDirty: { tool: "logic_get_state" },
  documentsReplaced: { excluded: "a count by which the panels forget their open rows; a call keeps none" },
  markSaved: { tool: "logic_save_file", op: "download: true hands the user the file, as Download does" },
  notice: { tool: "logic_get_state" },
  showNotice: { excluded: "how the editor reports a failure; a call reports it as its error" },
  dismissNotice: { excluded: "closes a banner on screen; a call's errors are returned, not shown" },
  undo: { tool: "logic_edit_history", op: "undo" },
  redo: { tool: "logic_edit_history", op: "redo" },
  canUndo: { tool: "logic_get_state" },
  canRedo: { tool: "logic_get_state" },
};

/** The keyboard, toolbars, panels and dialogs, by hand. */
const FEATURES: AgentCoverageMap<string, ToolName> = {
  "key-delete": { tool: "logic_delete_items" },
  "key-save": { tool: "logic_save_file", op: "circuit" },
  "key-save-snapshot": { tool: "logic_save_file", op: "snapshot" },
  "key-open": { tool: "logic_open_file" },
  "files-open": { tool: "logic_open_file", op: "file.path" },
  "files-save": { tool: "logic_save_schematic" },
  "files-save-as": { tool: "logic_save_schematic", op: "path" },
  "files-open-file-name": { tool: "logic_get_state", op: "file" },
  "files-link": { excluded: "A link from Files (?file=) is how a person arrives; an agent opens the same file with logic_open_file and its path" },
  "recovery-dialog": { tool: "logic_recover" },
  "recovery-copy": { excluded: "written by itself while the sheet has unsaved work; logic_get_state says when one is waiting" },
  "key-undo-redo": { tool: "logic_edit_history" },
  "key-clipboard": { tool: "logic_use_clipboard" },
  "key-escape": { excluded: "cancels a gesture in progress; an agent call never leaves one half done" },
  "device-catalog": { tool: "logic_list_devices" },
  "quick-add": { tool: "logic_place_device" },
  "place-device": { tool: "logic_place_device" },
  "draw-wire": { tool: "logic_connect" },
  "wire-to-junction": { tool: "logic_connect", op: "junction" },
  "wire-to-wire": { tool: "logic_connect", op: "wire" },
  "wire-segment-drag": { excluded: "reshapes a wire's route on screen; the connection, which is what simulates, is unchanged" },
  "drag-device": { tool: "logic_move_items" },
  "drag-decoration": { tool: "logic_move_items" },
  "resize-decoration": { tool: "logic_edit_decoration", op: "properties: width, height, radius" },
  "decoration-rotation": { tool: "logic_edit_decoration", op: "properties: rotation" },
  "decoration-arc": { tool: "logic_edit_decoration", op: "properties: startAngle, endAngle, arc" },
  "decoration-corners": { tool: "logic_edit_decoration", op: "properties: cornerRadius, borderRadius" },
  "decoration-points": { tool: "logic_edit_decoration", op: "properties: start, end, controlPoint1, controlPoint2" },
  "text-formatting": { tool: "logic_edit_decoration", op: "properties: the face, weight, slant, lines, alignment, colours, border, padding" },
  "image-picture": { tool: "logic_edit_decoration", op: "image" },
  "image-aspect": { tool: "logic_edit_decoration", op: "properties: preserveAspectRatio" },
  "rectangle-select": { tool: "logic_select" },
  "click-select": { tool: "logic_select" },
  "decoration-lock": { tool: "logic_arrange", op: "lock" },
  "decoration-order": { tool: "logic_arrange", op: "to_front" },
  "decoration-style": { tool: "logic_edit_decoration", op: "style" },
  "default-style": { tool: "logic_add_decoration", op: "style" },
  "properties-config": { tool: "logic_configure_device", op: "config" },
  "sub-sheet-load": { tool: "logic_configure_device", op: "config: schematicJson takes the saved sheet's text" },
  "sub-sheet-download": { tool: "logic_get_schematic", op: "a Schematic device's config carries its sheet's text" },
  "properties-pin-options": { tool: "logic_configure_device", op: "pinOptions" },
  "items-list": { tool: "logic_get_schematic" },
  "highlight-pin": { tool: "logic_set_view", op: "highlight" },
  zoom: { tool: "logic_set_view", op: "zoom" },
  "export-dialog": { tool: "logic_export_image" },
  "runtime-panel": { tool: "logic_control_runtime" },
  "runtime-queue": { excluded: "the panel's view of pending events; logic_get_state reports the queue's size and logic_get_trace what each tick computed" },
  "tick-log-panel": { tool: "logic_get_trace", op: "tick_log" },
  "digital-analyzer": { tool: "logic_get_trace", op: "sniffers" },
  "analyzer-download-vcd": { tool: "logic_export_trace" },
  "truth-table": { tool: "logic_run_truth_table" },
  "sheet-test": { tool: "logic_run_sheet_test" },
  "sheet-test-script-editor": { tool: "logic_run_sheet_test", op: "the script is the call's rows" },
  "warnings-panel": { tool: "logic_get_warnings" },
  "device-click": { tool: "logic_click_device" },
  "signal-values": { tool: "logic_read_signals" },
  "side-panel-tabs": { excluded: "which panel tab is open; what each panel shows is a tool of its own" },
};

export const AGENT_COVERAGE = {
  modes: MODES,
  modeSlice: MODE_SLICE,
  mouseModes: MOUSE_MODES,
  bezierModes: BEZIER_MODES,
  decorations: DECORATIONS,
  alignments: ALIGNMENTS,
  distributions: DISTRIBUTIONS,
  actions: ACTIONS,
  debug: DEBUG,
  file: FILE,
  features: FEATURES,
};
