/**
 * Every Assembly Converter feature, and the agent tool that serves it.
 *
 * The store's actions are the catalogue: an action added to it fails
 * typecheck here until it is mapped. The page's own features beyond the
 * store are listed by hand.
 *
 * @module tools/ide/lib/agent/asmconv/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/ide/lib/agent/asmconv/specs";
import type { ConverterState } from "@/tools/ide/store/converter-store";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type ConverterAction = { [K in keyof ConverterState]: ConverterState[K] extends (...args: never[]) => unknown ? K : never }[keyof ConverterState];

type ConverterFeature = "examples" | "copy-output" | "clear-source" | "detect-on-paste" | "status" | "syntax-lists";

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
  "clear-source": { tool: "asmconv_convert", op: 'source: ""' },
  "detect-on-paste": { tool: "asmconv_convert", op: "from: auto" },
  status: { tool: "asmconv_convert" },
  "syntax-lists": { tool: "asmconv_list_syntaxes" },
};

export const AGENT_COVERAGE = { storeActions: STORE_ACTIONS, features: FEATURES };
