/**
 * Every KiCad Viewer feature, and the agent tool that serves it.
 *
 * The library's actions are a catalogue the compiler sees: one added fails
 * typecheck here until it is mapped. The library page's controls are listed
 * by hand.
 *
 * @module tools/schematics/lib/agent/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { UseProjectLibraryResult } from "@/tools/schematics/hooks/useProjectLibrary";
import type { AGENT_SURFACES } from "@/tools/schematics/lib/agent/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type ActionsOf<T> = { [K in keyof T]: T[K] extends (...args: never[]) => unknown ? K : never }[keyof T];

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

export const AGENT_COVERAGE = {
  libraryActions: LIBRARY_ACTIONS,
  libraryFeatures: LIBRARY_FEATURES,
};
