/**
 * The Device Showcase demo's agent tools: the simulator's simulation tools
 * under the showcase's prefix, the demo's schematic as data, and the demo as
 * the file its Download writes.
 *
 * @module tools/logic/hooks/useDemoAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { pageText } from "@/core/agent/lib/files";
import { useLatestSchematic } from "@/tools/logic/hooks/useLatestSchematic";
import { useLogicRunBindings } from "@/tools/logic/hooks/useLogicRunAgentTools";
import { DEMO_SPECS } from "@/tools/logic/lib/agent/devices/specs";
import { describeSchematic } from "@/tools/logic/lib/agent/logic/describe";
import { saveFileOutput } from "@/tools/logic/lib/agent/logic/save-file";

export function useDemoAgentTools(): void {
  const latest = useLatestSchematic();
  const run = useLogicRunBindings("devices");

  useAgentTools(DEMO_SPECS, {
    devices_get_schematic: ({ offset, limit }) =>
      pageText(JSON.stringify(describeSchematic(latest.current.runtime.runtime.runtime, latest.current.document)), { offset, limit }),
    devices_save_file: (input, ctx) => saveFileOutput(() => latest.current.file, input, ctx),
    devices_set_mode: run.logic_set_mode,
    devices_control_runtime: run.logic_control_runtime,
    devices_click_device: run.logic_click_device,
    devices_read_signals: run.logic_read_signals,
    devices_edit_sniffers: run.logic_edit_sniffers,
    devices_get_trace: run.logic_get_trace,
    devices_export_trace: run.logic_export_trace,
    devices_run_truth_table: run.logic_run_truth_table,
    devices_run_sheet_test: run.logic_run_sheet_test,
    devices_get_warnings: run.logic_get_warnings,
  });
}
