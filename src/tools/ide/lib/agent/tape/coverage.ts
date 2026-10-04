/**
 * Every Tape Converter feature, and the agent tool that serves it.
 *
 * The store's actions are the catalogue: an action added to it fails
 * typecheck here until it is mapped. The page's own features beyond the
 * store are listed by hand.
 *
 * @module tools/ide/lib/agent/tape/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/ide/lib/agent/tape/specs";
import type { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type TapeConverterState = ReturnType<typeof useTapeConverterStore.getState>;
type TapeConverterAction = { [K in keyof TapeConverterState]: TapeConverterState[K] extends (...args: never[]) => unknown ? K : never }[keyof TapeConverterState];

type TapeConverterFeature = "drop-zone" | "input-info" | "waveform" | "hex-dump-pages" | "basic-listing" | "decode-status" | "format-reference";

const STORE_ACTIONS: AgentCoverageMap<TapeConverterAction, ToolName> = {
  loadFile: { tool: "tape_open_file" },
  openTape: { tool: "tape_open_file" },
  reset: { tool: "tape_open_file", op: "replaces the open tape" },
  setSourceEncoding: { tool: "tape_set_encoding" },
  setActiveTab: { tool: "tape_set_view" },
  runConversion: { tool: "tape_convert_tape" },
  convertDirect: { tool: "tape_convert_tape", op: "no encoding" },
  convertReEncoded: { tool: "tape_convert_tape", op: "encoding" },
  convertAll: { tool: "tape_convert_all" },
  downloadResult: { tool: "tape_convert_tape", op: "download" },
};

const FEATURES: AgentCoverageMap<TapeConverterFeature, ToolName> = {
  "drop-zone": { tool: "tape_open_file" },
  "input-info": { tool: "tape_get_tape" },
  waveform: { tool: "tape_set_view", op: "waveform" },
  "hex-dump-pages": { tool: "tape_get_content", op: "hex" },
  "basic-listing": { tool: "tape_get_content", op: "basic" },
  "decode-status": { tool: "tape_get_tape" },
  "format-reference": { tool: "tape_list_formats" },
};

export const AGENT_COVERAGE = { storeActions: STORE_ACTIONS, features: FEATURES };
