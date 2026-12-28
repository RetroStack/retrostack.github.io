/**
 * Every KiCad Viewer feature, and the agent tool that serves it.
 *
 * The library's actions, the import's actions and states, and the viewer
 * store's actions are catalogues the compiler sees: one added fails
 * typecheck here until it is mapped. The pages' controls and gestures are
 * listed by hand.
 *
 * @module tools/schematics/lib/agent/coverage
 */

import type { AgentCoverageMap, SurfaceToolName, ActionsOf } from "@/core/agent/lib/coverage";
import type { UseProjectLibraryResult } from "@/tools/schematics/hooks/useProjectLibrary";
import type { AGENT_SURFACES } from "@/tools/schematics/lib/agent/specs";
import type { ViewerState } from "@/tools/schematics/lib/viewer/viewerStore";
import type { ImportState, useProjectImport } from "@/tools/schematics/views/import/useProjectImport";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;


type LibraryFeature =
  | "search"
  | "origin-filter"
  | "board-filter"
  | "pinned-filter"
  | "sort"
  | "pagination"
  | "page-size"
  | "view-mode"
  | "open"
  | "select-and-delete"
  | "import-button"
  | "hosted-problem"
  | "retry";

const LIBRARY_ACTIONS: AgentCoverageMap<ActionsOf<UseProjectLibraryResult>, ToolName> = {
  togglePinned: { tool: "kicad_pin_project" },
  rename: { tool: "kicad_rename_project" },
  remove: { tool: "kicad_delete_projects" },
  projectFile: { tool: "kicad_download_project", op: "id" },
};

const LIBRARY_FEATURES: AgentCoverageMap<LibraryFeature, ToolName> = {
  search: { tool: "kicad_set_library_view", op: "search" },
  "origin-filter": { tool: "kicad_set_library_view", op: "origin" },
  "board-filter": { tool: "kicad_set_library_view", op: "board" },
  "pinned-filter": { tool: "kicad_set_library_view", op: "pinned" },
  sort: { tool: "kicad_set_library_view", op: "sort, direction" },
  pagination: { tool: "kicad_set_library_view", op: "page" },
  "page-size": { tool: "kicad_set_library_view", op: "pageSize" },
  "view-mode": { tool: "kicad_set_library_view", op: "view" },
  open: { tool: "kicad_open_project" },
  "select-and-delete": { tool: "kicad_delete_projects", op: "ids" },
  "import-button": { tool: "kicad_go_to", op: "import" },
  "hosted-problem": { tool: "kicad_list_projects", op: "hostedProblem" },
  retry: { excluded: "Retry reloads the page, which is the user's to do; every library tool says why the files could not be opened." },
};

const IMPORT_ACTIONS: AgentCoverageMap<ActionsOf<ReturnType<typeof useProjectImport>>, ToolName> = {
  importFiles: { tool: "kicad_import_project", op: "file, files" },
  importFolders: { tool: "kicad_import_project", op: "files: a dropped folder is its files, each with its path" },
  importCandidate: { tool: "kicad_import_project", op: "project" },
  cancel: { tool: "kicad_import_project", op: "aborting the call" },
  reset: { excluded: "Import another and Try another only clear the page for the pickers; the next call imports afresh." },
};

const IMPORT_STEPS: AgentCoverageMap<ImportState["step"], ToolName> = {
  idle: { tool: "kicad_import_project", op: "cancelled" },
  reading: { tool: "kicad_import_project", op: "the call waits" },
  choosing: { tool: "kicad_import_project", op: "choose" },
  importing: { tool: "kicad_import_project", op: "the call waits" },
  imported: { tool: "kicad_import_project", op: "name, notes, navigatingTo" },
  linked: { tool: "kicad_import_project", op: "linked" },
  failed: { tool: "kicad_import_project", op: "the error" },
};

const VIEWER_ACTIONS: AgentCoverageMap<ActionsOf<ViewerState>, ToolName> = {
  togglePane: { tool: "kicad_set_view", op: "panes" },
  togglePanel: { tool: "kicad_set_view", op: "panels" },
  showSheet: { tool: "kicad_set_view", op: "sheet" },
  enterSheet: { tool: "kicad_set_view", op: "sheet" },
  leaveSheet: { tool: "kicad_set_view", op: "sheet up" },
  setFollowSelection: { tool: "kicad_set_view", op: "follow" },
  setZoomToFit: { tool: "kicad_set_view", op: "zoomToFit" },
  flipBoard: { tool: "kicad_set_view", op: "boardSide" },
  toggleLayer: { tool: "kicad_set_view", op: "showLayers, hideLayers" },
  pickNet: { tool: "kicad_select_items", op: "net:, pcb:" },
  pickPin: { tool: "kicad_select_items", op: "pin:" },
  pickDevice: { tool: "kicad_select_items", op: "ref:" },
  clearSelection: { tool: "kicad_select_items", op: "clear" },
  locate: { tool: "kicad_set_view", op: "locate" },
  zoomPane: { tool: "kicad_set_view", op: "zoom" },
  setMarks: { tool: "kicad_set_view", op: "marks" },
};

type ViewerFeature =
  | "title-and-source"
  | "loading-or-problem"
  | "projects-link"
  | "address-bar-link"
  | "search"
  | "search-choose"
  | "canvas-click"
  | "canvas-double-click"
  | "hover-tooltip"
  | "drag-pan"
  | "wheel-zoom"
  | "zoom-buttons"
  | "home-key"
  | "arrow-keys-pan"
  | "zoom-keys"
  | "escape-key"
  | "leave-sheet-key"
  | "sheet-tree"
  | "sheet-breadcrumb"
  | "sheet-contents"
  | "pane-toggles"
  | "inspector-toggle"
  | "follow-toggles"
  | "view-back"
  | "layer-list"
  | "resize-separators"
  | "inspector-summary"
  | "inspector-pin-row"
  | "inspector-sheet-links"
  | "copy"
  | "print"
  | "import-notes"
  | "download-project-file"
  | "notes-index"
  | "attached-notes"
  | "note-anchor"
  | "capture-screen"
  | "picture"
  | "probe-markers"
  | "part-marks"
  | "mark-legend"
  | "mark-legend-part"
  | "hide-legend"
  | "clear-marks";

const VIEWER_FEATURES: AgentCoverageMap<ViewerFeature, ToolName> = {
  "title-and-source": { tool: "kicad_get_project" },
  "loading-or-problem": { tool: "kicad_get_project", op: "waits while loading; the reason it failed" },
  "projects-link": { tool: "kicad_go_to", op: "library" },
  "address-bar-link": { tool: "kicad_get_project", op: "view.link" },
  search: { tool: "kicad_find_items" },
  "search-choose": { tool: "kicad_select_items" },
  "canvas-click": { tool: "kicad_select_items", op: "mode" },
  "canvas-double-click": { tool: "kicad_set_view", op: "sheet" },
  "hover-tooltip": { excluded: "Hovering names the item under the pointer; kicad_get_sheet, kicad_find_items and kicad_get_selection name the same items." },
  "drag-pan": { excluded: "Dragging moves the camera by hand; kicad_set_view brings a pin into view or fits the sheet instead." },
  "wheel-zoom": { tool: "kicad_set_view", op: "zoom" },
  "zoom-buttons": { tool: "kicad_set_view", op: "zoom" },
  "home-key": { tool: "kicad_set_view", op: "zoom fit" },
  "arrow-keys-pan": { excluded: "The arrows move the camera by hand, as a drag does; kicad_set_view brings a pin into view or fits the sheet instead." },
  "zoom-keys": { tool: "kicad_set_view", op: "zoom" },
  "escape-key": { tool: "kicad_select_items", op: "clear" },
  "leave-sheet-key": { tool: "kicad_set_view", op: "sheet up" },
  "sheet-tree": { tool: "kicad_set_view", op: "sheet" },
  "sheet-breadcrumb": { tool: "kicad_set_view", op: "sheet" },
  "sheet-contents": { tool: "kicad_get_sheet" },
  "pane-toggles": { tool: "kicad_set_view", op: "panes" },
  "inspector-toggle": { tool: "kicad_set_view", op: "panels" },
  "follow-toggles": { tool: "kicad_set_view", op: "follow, zoomToFit" },
  "view-back": { tool: "kicad_set_view", op: "boardSide" },
  "layer-list": { tool: "kicad_set_view", op: "showLayers, hideLayers" },
  "resize-separators": { excluded: "Dragging a separator only sizes the panes on screen; what each shows is unchanged." },
  "inspector-summary": { tool: "kicad_get_selection" },
  "inspector-pin-row": { tool: "kicad_set_view", op: "locate" },
  "inspector-sheet-links": { tool: "kicad_set_view", op: "sheet" },
  copy: { tool: "kicad_get_selection", op: "tsv" },
  print: { tool: "kicad_get_selection", op: "report" },
  "import-notes": { tool: "kicad_get_project", op: "importNotes" },
  "download-project-file": { tool: "kicad_download_project" },
  "notes-index": { tool: "kicad_get_notes" },
  "attached-notes": { tool: "kicad_get_notes", op: "selected" },
  "note-anchor": { tool: "kicad_select_items", op: "an anchor's select token" },
  "capture-screen": { tool: "kicad_get_notes", op: "id, samples" },
  picture: { tool: "kicad_get_notes", op: "picture" },
  "probe-markers": { tool: "kicad_get_notes", op: "anchors" },
  "part-marks": { tool: "kicad_set_view", op: "marks" },
  "mark-legend": { tool: "kicad_get_project", op: "view.marks" },
  "mark-legend-part": { tool: "kicad_select_items", op: "ref:" },
  "hide-legend": { excluded: "Hide only folds the legend away to uncover the board; the marks stay, and kicad_get_project still reports them." },
  "clear-marks": { tool: "kicad_set_view", op: "marks []" },
};

export const AGENT_COVERAGE = {
  libraryActions: LIBRARY_ACTIONS,
  libraryFeatures: LIBRARY_FEATURES,
  importActions: IMPORT_ACTIONS,
  importSteps: IMPORT_STEPS,
  viewerActions: VIEWER_ACTIONS,
  viewerFeatures: VIEWER_FEATURES,
};
