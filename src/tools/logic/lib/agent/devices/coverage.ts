/**
 * Every Device Showcase feature, and the agent tool that serves it.
 *
 * The page has no catalogue of its own for the compiler to check, so its
 * features are listed by hand. The demo is the Logic Simulator's editor; its
 * simulation and its Save are mapped here under this page's tools, and its
 * editing is the simulator's own.
 *
 * @module tools/logic/lib/agent/devices/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/logic/lib/agent/devices/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

const FEATURES: AgentCoverageMap<string, ToolName> = {
  "device-picker": { tool: "devices_open_showcase" },
  "picker-search": { tool: "devices_list_showcases", op: "search" },
  "device-deep-link": { tool: "devices_open_showcase" },
  "showcase-description": { tool: "devices_open_showcase" },
  "catalog-link": { tool: "devices_open_catalog_page" },
  "demo-schematic": { tool: "devices_get_schematic" },
  "demo-modes": { tool: "devices_set_mode" },
  "demo-runtime-panel": { tool: "devices_control_runtime" },
  "demo-device-click": { tool: "devices_click_device" },
  "demo-signals": { tool: "devices_read_signals" },
  "demo-sniffers": { tool: "devices_edit_sniffers" },
  "demo-analyzer-and-tick-log": { tool: "devices_get_trace" },
  "demo-analyzer-download-vcd": { tool: "devices_export_trace" },
  "demo-truth-table": { tool: "devices_run_truth_table" },
  "demo-sheet-test": { tool: "devices_run_sheet_test" },
  "demo-warnings": { tool: "devices_get_warnings" },
  "demo-save": { tool: "devices_save_file" },
  "demo-editing": {
    excluded:
      "placing, wiring and changing a demo, opening a file over it and exporting its picture: a demo is for watching a device work, and the Logic Simulator's page serves all of that as logic_*, on a demo saved with devices_save_file",
  },
};

export const AGENT_COVERAGE = { features: FEATURES };
