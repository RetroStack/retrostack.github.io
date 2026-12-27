/**
 * The Device Showcase's agent tools.
 *
 * The showcase is a picker over every device's demo schematic, each running
 * in the Logic Simulator's editor. Its own tools list and open the demos and
 * lead to a device's catalogue page. The demo's tools are the simulator's
 * simulation tools under this page's prefix: the same bindings, so a demo
 * runs, clicks and probes exactly as a schematic in the simulator does.
 * Editing a demo is not the showcase's purpose; the simulator's own page
 * serves that, and a demo saved here opens there.
 *
 * @module tools/logic/lib/agent/devices/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { pageArguments } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import {
  logicClickDevice,
  logicControlRuntime,
  logicEditSniffers,
  logicExportTrace,
  logicGetTrace,
  logicGetWarnings,
  logicReadSignals,
  logicRunSheetTest,
  logicRunTruthTable,
  logicSaveFile,
  logicSetMode,
} from "@/tools/logic/lib/agent/logic/specs";

// --- The showcase ----------------------------------------------------------------

export const devicesListShowcases = defineAgentTool({
  name: "devices_list_showcases",
  title: "List the demos",
  description: "List the devices that have a demo schematic, and which one is open. Filtered as the Device picker filters.",
  inputSchema: s.object({
    search: s.string({ maxLength: 60, description: "Matches the picker's label: the category and the device's name, as in 'Gates' or '74LS00'" }),
    offset: s.integer({ minimum: 0, description: "Skip this many matches" }),
    limit: s.integer({ minimum: 1, maximum: 300, description: "At most this many (default 50)" }),
  }),
  effect: "read",
  untrustedOutput: false,
});

export const devicesOpenShowcase = defineAgentTool({
  name: "devices_open_showcase",
  title: "Open a demo",
  description: "Open a device's demo schematic, as picking it in the Device picker does. Returns its title and what it shows.",
  inputSchema: s.object({ device: s.string({ minLength: 1, maxLength: 40, description: "The device type, as devices_list_showcases gives it" }) }, { required: ["device"] }),
  effect: "view",
  untrustedOutput: true,
});

export const devicesOpenCatalogPage = defineAgentTool({
  name: "devices_open_catalog_page",
  title: "Open its catalog page",
  description: "Open the open device's page in the Component Catalog, where it has one, as its link does.",
  inputSchema: s.object({}),
  effect: "navigate",
  untrustedOutput: false,
});

// --- The demo ----------------------------------------------------------------------

export const devicesGetSchematic = defineAgentTool({
  name: "devices_get_schematic",
  title: "Read the demo",
  description: "Read the open demo's schematic: its devices and their wiring. Devices come with their config, a page at a time.",
  inputSchema: s.object({ ...pageArguments }),
  effect: "read",
  untrustedOutput: true,
});

export const devicesSaveFile = defineAgentTool({
  ...logicSaveFile,
  name: "devices_save_file",
  title: "Save the demo",
  description:
    "Save the open demo to a file, as its Download does: the circuit, or a snapshot with its state. " +
    "Returns it a page at a time; download: true saves it. The file opens in the Logic Simulator, with logic_open_file there.",
});

export const devicesSetMode = defineAgentTool({ ...logicSetMode, name: "devices_set_mode" });
export const devicesControlRuntime = defineAgentTool({ ...logicControlRuntime, name: "devices_control_runtime" });
export const devicesClickDevice = defineAgentTool({ ...logicClickDevice, name: "devices_click_device" });
export const devicesReadSignals = defineAgentTool({ ...logicReadSignals, name: "devices_read_signals" });
export const devicesEditSniffers = defineAgentTool({ ...logicEditSniffers, name: "devices_edit_sniffers" });
export const devicesGetTrace = defineAgentTool({ ...logicGetTrace, name: "devices_get_trace" });
export const devicesExportTrace = defineAgentTool({ ...logicExportTrace, name: "devices_export_trace" });
export const devicesRunTruthTable = defineAgentTool({ ...logicRunTruthTable, name: "devices_run_truth_table" });
export const devicesRunSheetTest = defineAgentTool({ ...logicRunSheetTest, name: "devices_run_sheet_test" });
export const devicesGetWarnings = defineAgentTool({ ...logicGetWarnings, name: "devices_get_warnings" });

/** Registered by the showcase page. */
export const SHOWCASE_SPECS = [devicesListShowcases, devicesOpenShowcase, devicesOpenCatalogPage] as const;

/** Registered by the demo's editor. */
export const DEMO_SPECS = [
  devicesGetSchematic,
  devicesSaveFile,
  devicesSetMode,
  devicesControlRuntime,
  devicesClickDevice,
  devicesReadSignals,
  devicesEditSniffers,
  devicesGetTrace,
  devicesExportTrace,
  devicesRunTruthTable,
  devicesRunSheetTest,
  devicesGetWarnings,
] as const;

export const DEVICES_SPECS = [...SHOWCASE_SPECS, ...DEMO_SPECS] as const;

export const AGENT_SURFACES = { "/tools/logic/devices": DEVICES_SPECS } satisfies AgentSurfaces;
