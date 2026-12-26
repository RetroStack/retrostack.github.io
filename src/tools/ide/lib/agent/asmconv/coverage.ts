/**
 * Every Assembly Converter feature, and the agent tool that serves it.
 *
 * The store's actions are the catalogue: an action added to it fails
 * typecheck here until it is mapped. The page's own features beyond the
 * store are listed by hand.
 *
 * @module tools/ide/lib/agent/asmconv/coverage
 */

import type { AgentCoverageMap, SurfaceToolName, ActionsOf } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/ide/lib/agent/asmconv/specs";
import type { ConverterState } from "@/tools/ide/store/converter-store";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type ConverterAction = ActionsOf<ConverterState>;

type ConverterFeature = "examples" | "copy-output" | "download-output" | "open-source-file" | "clear-source" | "detect-on-paste" | "status" | "syntax-lists";

const STORE_ACTIONS: AgentCoverageMap<ConverterAction, ToolName> = {
  setInputSource: { tool: "asmconv_convert", op: "source" },
  setFromCpu: { tool: "asmconv_convert", op: "from" },
  setFromVariant: { tool: "asmconv_convert", op: "from" },
  setToCpu: { tool: "asmconv_convert", op: "to" },
  setToVariant: { tool: "asmconv_convert", op: "to" },
  doConvert: { tool: "asmconv_convert" },
  autoDetect: { tool: "asmconv_convert", op: "from: auto" },
  swapDirection: { tool: "asmconv_swap" },
};

const FEATURES: AgentCoverageMap<ConverterFeature, ToolName> = {
  examples: { tool: "asmconv_load_example" },
  "copy-output": { tool: "asmconv_get_text", op: "output" },
  "download-output": { tool: "asmconv_export_output" },
  "open-source-file": { tool: "asmconv_convert", op: "file" },
  "clear-source": { tool: "asmconv_convert", op: 'source: ""' },
  "detect-on-paste": { tool: "asmconv_convert", op: "from: auto" },
  status: { tool: "asmconv_convert" },
  "syntax-lists": { tool: "asmconv_list_syntaxes" },
};

export const AGENT_COVERAGE = { storeActions: STORE_ACTIONS, features: FEATURES };
