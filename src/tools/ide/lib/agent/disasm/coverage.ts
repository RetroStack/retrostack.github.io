/**
 * Every Disassembler feature, and the agent tool that serves it.
 *
 * The page has no catalogue the compiler can see, a store or a shortcut
 * table, so its features are listed by hand: the toolbar, the option strip,
 * the listing and the status bar.
 *
 * @module tools/ide/lib/agent/disasm/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/ide/lib/agent/disasm/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type DisassemblerFeature = "load-binary" | "drop-binary" | "cpu" | "syntax" | "address" | "listing" | "export-asm" | "status";

const FEATURES: AgentCoverageMap<DisassemblerFeature, ToolName> = {
  "load-binary": { tool: "disasm_open_file" },
  "drop-binary": { tool: "disasm_open_file" },
  cpu: { tool: "disasm_set_options", op: "cpu" },
  syntax: { tool: "disasm_set_options", op: "syntax" },
  address: { tool: "disasm_set_options", op: "address" },
  listing: { tool: "disasm_get_listing" },
  "export-asm": { tool: "disasm_export_asm" },
  status: { tool: "disasm_get_listing" },
};

export const AGENT_COVERAGE = { features: FEATURES };
