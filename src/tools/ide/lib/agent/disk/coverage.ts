/**
 * Every Disk Converter feature, and the agent tool that serves it.
 *
 * The store's actions are the catalogue: an action added to it fails
 * typecheck here until it is mapped. The page's own features beyond the
 * store are listed by hand.
 *
 * @module tools/ide/lib/agent/disk/coverage
 */

import type { AgentCoverageMap, SurfaceToolName, ActionsOf } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/ide/lib/agent/disk/specs";
import type { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type DiskConverterState = ReturnType<typeof useDiskConverterStore.getState>;
type DiskConverterAction = ActionsOf<DiskConverterState>;

type DiskConverterFeature = "drop-zone" | "file-info" | "convert-buttons" | "format-reference" | "parse-error" | "convert-error";

const STORE_ACTIONS: AgentCoverageMap<DiskConverterAction, ToolName> = {
  loadFile: { tool: "disk_open_file" },
  setInputFormat: { tool: "disk_open_file" },
  setParseError: { tool: "disk_get_image", op: "error" },
  setConvertError: { tool: "disk_get_image", op: "conversionError" },
  reset: { tool: "disk_clear_image" },
};

const FEATURES: AgentCoverageMap<DiskConverterFeature, ToolName> = {
  "drop-zone": { tool: "disk_open_file" },
  "file-info": { tool: "disk_get_image" },
  "convert-buttons": { tool: "disk_convert_image" },
  "format-reference": { tool: "disk_get_image", op: "formats" },
  "parse-error": { tool: "disk_get_image", op: "error" },
  "convert-error": { tool: "disk_get_image", op: "conversionError" },
};

export const AGENT_COVERAGE = { storeActions: STORE_ACTIONS, features: FEATURES };
