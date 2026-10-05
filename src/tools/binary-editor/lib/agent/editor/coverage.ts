/**
 * Every feature of the Binary ROM Editor's editor page, and the agent tool
 * that serves it.
 *
 * The grid, the panels and the view controls are listed by hand.
 *
 * @module tools/binary-editor/lib/agent/editor/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/binary-editor/lib/agent/editor/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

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
  | "display-mode"
  | "bookmark-sort"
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
  "display-mode": { tool: "binrom_set_view", op: "mode" },
  "bookmark-sort": { tool: "binrom_set_view", op: "bookmarkSort" },
  "sidebar-collapse": { excluded: "Collapsing a sidebar only changes how much of the screen the grid has." },
};

export const AGENT_COVERAGE = { editorFeatures: EDITOR_FEATURES };
