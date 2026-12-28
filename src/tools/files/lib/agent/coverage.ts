/**
 * Every Files feature, and the agent tool that serves it.
 *
 * The page's actions are the catalogue: an action added to
 * `createFilesActions` fails typecheck here until it is mapped. The page's
 * other features are listed by hand.
 *
 * @module tools/files/lib/agent/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { FilesActions } from "@/tools/files/lib/actions";
import type { AGENT_SURFACES } from "@/tools/files/lib/agent/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type FilesFeature = "browse-folder" | "folder-tree" | "select" | "search" | "type-filter" | "details" | "open" | "storage-meter" | "protect-storage" | "retry-storage";

const ACTIONS: AgentCoverageMap<keyof FilesActions, ToolName> = {
  download: { tool: "files_download_file", op: "download; a folder with files_download_all" },
  downloadAll: { tool: "files_download_all" },
  createFolder: { tool: "files_create_folder" },
  rename: { tool: "files_rename_item" },
  remove: { tool: "files_delete_item" },
  setLocked: { tool: "files_set_flags", op: "locked" },
  setPinned: { tool: "files_set_flags", op: "pinned" },
  move: { tool: "files_move_item" },
  duplicate: { tool: "files_duplicate_item" },
  changeType: { tool: "files_set_type" },
  upload: { tool: "files_upload_file" },
};

const FEATURES: AgentCoverageMap<FilesFeature, ToolName> = {
  "browse-folder": { tool: "files_set_view", op: "folder" },
  "folder-tree": { tool: "files_list_folder" },
  select: { tool: "files_set_view", op: "select" },
  search: { tool: "files_search_files" },
  "type-filter": { tool: "files_search_files", op: "type" },
  details: { tool: "files_get_item" },
  open: { tool: "files_open_item" },
  "storage-meter": { tool: "files_get_space" },
  "protect-storage": {
    excluded:
      "The answer is the browser's, and in Firefox its user's in a prompt. The site asks by itself once a save has landed, an agent's save included, and files_get_space reports what was answered.",
  },
  "retry-storage": {
    excluded: "Opening storage again helps only once the user has changed the browser's settings; every tool reports the failure, with what to change.",
  },
};

export const AGENT_COVERAGE = { actions: ACTIONS, features: FEATURES };
