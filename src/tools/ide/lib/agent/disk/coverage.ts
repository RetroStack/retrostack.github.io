/**
 * Every Disk Converter feature, and the agent tool that serves it.
 *
 * The store's actions are the catalogue: an action added to it fails
 * typecheck here until it is mapped. The page's own features beyond the
 * store are listed by hand.
 *
 * @module tools/ide/lib/agent/disk/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/ide/lib/agent/disk/specs";
import type { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type DiskConverterState = ReturnType<typeof useDiskConverterStore.getState>;
type DiskConverterAction = { [K in keyof DiskConverterState]: DiskConverterState[K] extends (...args: never[]) => unknown ? K : never }[keyof DiskConverterState];

type DiskConverterFeature = "drop-zone" | "file-info" | "convert-buttons" | "format-reference" | "parse-error";

const STORE_ACTIONS: AgentCoverageMap<DiskConverterAction, ToolName> = {
  loadFile: { tool: "disk_open_file" },
  setInputFormat: { tool: "disk_open_file" },
  setParseError: { tool: "disk_get_image", op: "error" },
  reset: { tool: "disk_clear_image" },
};

const FEATURES: AgentCoverageMap<DiskConverterFeature, ToolName> = {
  "drop-zone": { tool: "disk_open_file" },
  "file-info": { tool: "disk_get_image" },
  "convert-buttons": { tool: "disk_convert_image" },
  "format-reference": { tool: "disk_get_image", op: "formats" },
  "parse-error": { tool: "disk_get_image", op: "error" },
};

export const AGENT_COVERAGE = { storeActions: STORE_ACTIONS, features: FEATURES };
