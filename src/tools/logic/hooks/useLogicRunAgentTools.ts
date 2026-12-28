/**
 * The Logic Simulator's simulation tools: the mode, the clock, clicks,
 * signals, sniffers and their trace, the truth table, the sheet test and the
 * warnings. Each does what its panel or toolbar does, in the mode that shows
 * it. The Device Showcase serves the same bindings under its own prefix.
 *
 * @module tools/logic/hooks/useLogicRunAgentTools
 */

import { useAgentTools, type AgentBindingContext } from "@/core/agent/hooks/useAgentTools";
import type { AgentToolInput } from "@/core/agent/lib/types";
import { textOutput } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { useLatestSchematic } from "@/tools/logic/hooks/useLatestSchematic";
import { LOGIC_RUN_SPECS } from "@/tools/logic/lib/agent/logic/specs";
import { deviceSignals, noDevice } from "@/tools/logic/lib/agent/logic/describe";
import { mergeValidationResults } from "@/tools/logic/lib/diagnostics";
import { hasSamples, snifferTracesToVcd, VCD_FILE_NAME, VCD_MEDIA_TYPE } from "@/tools/logic/lib/export/vcd";
import { pauseRuntime, playRuntime, resetRuntime, stepLevels } from "@/tools/logic/lib/runtime-controls";
import { runSheetScript } from "@/tools/logic/lib/sheet-test";
import { evaluateTruthTable } from "@/tools/logic/lib/truth-table";
import type { DeviceId, SnifferId } from "@/tools/logic/lib/types";
import { formatSignalValue } from "@/tools/logic/lib/utils";

/** The prefix of the surface serving the tools, which names its mode tool in errors. */
type Prefix = "logic" | "devices";

type RunSpec = (typeof LOGIC_RUN_SPECS)[number];

/**
 * The bindings as plain functions of their input, so a surface that serves the
 * same specs under another name can take them as they are.
 */
export type LogicRunBindings = { [S in RunSpec as S["name"]]: (input: AgentToolInput<S>, ctx: AgentBindingContext) => unknown };

// Invalid stays Invalid: `?? null` reported a conflict between drivers as High-Z.
const value = formatSignalValue;

export function useLogicRunAgentTools(): void {
  useAgentTools(LOGIC_RUN_SPECS, useLogicRunBindings("logic"));
}

/** The simulation tools' bindings, named as the Logic Simulator names them. */
export function useLogicRunBindings(prefix: Prefix): LogicRunBindings {
  const latest = useLatestSchematic();
  const state = () => latest.current;
  const requireMode = (modes: readonly string[], what: string) => {
    if (!modes.includes(state().mode.mode)) {
      throw new AgentToolError("conflict", `${what} works in ${modes.join(" or ")} mode; switch with ${prefix}_set_mode.`);
    }
  };
  const status = () => {
    const { runtime } = state().runtime;
    const now = runtime.status.getSnapshot();
    // The tick and queue from the runtime itself: the status store catches up a frame later.
    // Numbers and the mode only. Which breakpoints stopped a run is for
    // logic_get_state to say: a device id is whatever an opened file called
    // the device, and these tools' results are marked as the site's own text.
    return { mode: state().mode.mode, tick: runtime.runtime.getTickCount(), queue: runtime.runtime.getQueueSize(), running: now.isRunning, intervalMs: now.tickInterval };
  };

  return {
    logic_set_mode: async ({ mode }, ctx) => {
      ctx.commit(() => state().mode.setMode(mode));
      // Debug mode logs each tick from an effect; wait until it does.
      const logging = () => state().runtime.runtime.runtime.getComputeLogger() !== undefined;
      await ctx.waitFor(() => logging() === (mode === "debug"), { what: `${mode} mode to start` });
      return status();
    },

    logic_control_runtime: ({ op, steps, intervalMs }, ctx) => {
      requireMode(["run", "debug"], "The Runtime panel");
      if (op === "step") {
        // One step per commit, so each sniffer sample reads that step's values.
        for (let i = 0; i < (steps ?? 1); i++) ctx.commit(() => stepLevels(state().runtime.runtime, 1, state().debug.recordSnifferValues));
      } else if (op === "set_clock") {
        if (intervalMs === undefined) throw new AgentToolError("invalid-input", "set_clock needs intervalMs.");
        ctx.commit(() => state().runtime.runtime.setTickInterval(intervalMs));
      } else {
        ctx.commit(() => {
          const { runtime, debug } = state();
          if (op === "play") playRuntime(runtime.runtime);
          else if (op === "pause") pauseRuntime(runtime.runtime);
          else resetRuntime(runtime.runtime, debug.clearSnifferHistory);
        });
      }
      return status();
    },

    logic_click_device: ({ device, target }, ctx) => {
      requireMode(["run", "debug"], "Clicking a device");
      const deviceId = device as DeviceId;
      if (!state().document.positions.has(deviceId)) throw noDevice(device);
      ctx.commit(() => state().runtime.runtime.triggerClick(deviceId, target));
      return deviceSignals(state().runtime.runtime.runtime, deviceId);
    },

    logic_read_signals: ({ devices }) => {
      const ids = devices?.length ? (devices as DeviceId[]) : [...state().document.positions.keys()];
      return { tick: status().tick, devices: ids.map((deviceId) => deviceSignals(state().runtime.runtime.runtime, deviceId)) };
    },

    logic_edit_sniffers: ({ op, device, pin, sniffer, name }, ctx) => {
      const debug = () => state().debug;
      if (op === "clear_history") {
        ctx.commit(() => debug().clearSnifferHistory());
        return { cleared: true };
      }
      if (op === "add") {
        requireMode(["debug"], "Adding a sniffer");
        if (!device || !pin) throw new AgentToolError("invalid-input", "add needs device and pin.");
        const layout = state().runtime.runtime.runtime.getDeviceLayout(device as DeviceId);
        if (!layout) throw noDevice(device);
        if (!Object.hasOwn(layout.pins, pin)) throw new AgentToolError("not-found", `${device} has no pin ${pin}; its pins are ${Object.keys(layout.pins).join(", ")}.`);
        const id = ctx.commit(() => debug().addSniffer({ deviceId: device as DeviceId, pinName: pin }, name));
        return { id, name: debug().sniffers.get(id)?.name };
      }
      if (!sniffer || !debug().sniffers.has(sniffer as SnifferId)) throw new AgentToolError("not-found", `There is no sniffer ${sniffer}.`);
      if (op === "remove") {
        ctx.commit(() => debug().removeSniffer(sniffer as SnifferId));
        return { removed: sniffer };
      }
      if (!name) throw new AgentToolError("invalid-input", "rename needs name.");
      ctx.commit(() => debug().renameSniffer(sniffer as SnifferId, name));
      return { id: sniffer, name };
    },

    logic_export_trace: ({ download, offset, limit }) => {
      const traces = [...state().debug.snifferData.values()];
      if (!hasSamples(traces)) {
        throw new AgentToolError("conflict", `No sniffer has a sample yet: add one with ${prefix}_edit_sniffers and step the simulation in debug mode.`);
      }
      // What the Digital Analyzer's Download VCD writes.
      return textOutput(snifferTracesToVcd(traces), { name: VCD_FILE_NAME, type: VCD_MEDIA_TYPE, download, offset, limit });
    },

    logic_get_trace: ({ view, limit = 50 }) => {
      const debug = state().debug;
      if (view === "sniffers") {
        return {
          sniffers: [...debug.snifferData.values()].map(({ sniffer, samples }) => ({
            id: sniffer.id,
            name: sniffer.name,
            pin: `${sniffer.target.deviceId}.${sniffer.target.pinName}`,
            samples: samples.slice(-limit).map((sample) => ({ tick: sample.tick, value: value(sample.value) })),
          })),
        };
      }
      return {
        // Newest first, as the Tick Log panel lists them.
        ticks: debug.tickLogs.slice(0, limit).map((log) => ({
          tick: log.tickNumber,
          computed: log.entries.map((entry) => ({
            device: entry.deviceId,
            type: entry.deviceType,
            inputs: Object.fromEntries(Object.entries(entry.inputs).map(([pin, signal]) => [pin, value(signal)])),
            outputs: Object.fromEntries(Object.entries(entry.outputs).map(([pin, signal]) => [pin, value(signal)])),
            ...(Object.keys(entry.stateChanges).length ? { stateChanges: entry.stateChanges } : {}),
          })),
        })),
      };
    },

    logic_run_truth_table: async (_input, ctx) => {
      requireMode(["debug"], "The Truth Table");
      const { runtime, debug } = state();
      // A row to a task, as the panel runs it: the table was run inside one
      // commit, and 256 rows of up to 1,000 ticks each held the page until
      // the last. The table is of the circuit in Debug, so leaving Debug
      // between two rows ends the run, with the inputs put back.
      const result = await evaluateTruthTable(runtime.runtime.runtime, debug.sniffers, runtime.runtime.setConfig, {
        step: (work) => ctx.commit(work),
        betweenRows: async () => {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
          requireMode(["debug"], "The Truth Table");
        },
      });
      if (!result.ok) throw new AgentToolError("conflict", result.message);
      const { inputs, outputs, rows } = result.results;
      return { inputs, outputs, rows: rows.map((row) => ({ ...row, outputs: Object.fromEntries(Object.entries(row.outputs).map(([name, signal]) => [name, value(signal)])) })) };
    },

    logic_run_sheet_test: ({ rows }, ctx) => {
      const logic = state().runtime.runtime.runtime;
      const inputs = logic.getSheetInputDevices();
      if (inputs.length === 0 && logic.getSheetOutputDevices().length === 0) throw new AgentToolError("conflict", "The sheet has no Sheet Inputs or Sheet Outputs to test.");
      const labels = new Set(inputs.map((input) => input.label));
      const unknown = rows.flatMap((row) => row.inputs.map((input) => input.label)).filter((label) => !labels.has(label));
      if (unknown.length) throw new AgentToolError("not-found", `No Sheet Input is labelled ${[...new Set(unknown)].join(", ")}; they are ${[...labels].join(", ") || "none"}.`);
      const script = rows.map((row) => ({ tick: row.tick, inputs: Object.fromEntries(row.inputs.map((input) => [input.label, input.value])) }));
      const log = ctx.commit(() => {
        const { runtime } = state();
        // As the panel's Reset does before a run: every input low, the circuit at power-on.
        for (const input of inputs) runtime.runtime.runtime.setSheetInputValue(input.deviceId, false);
        runtime.runtime.reset();
        return runSheetScript(runtime.runtime.runtime, script);
      });
      return { changes: log.map((entry) => ({ tick: entry.tick, output: entry.outputLabel, from: value(entry.oldValue), to: value(entry.newValue) })) };
    },

    logic_get_warnings: () => {
      const { runtime } = state();
      const result = mergeValidationResults(runtime.runtime.validate(), runtime.runtime.runtime.getRuntimeDiagnostics());
      return { valid: result.valid, errors: result.errors, warnings: result.warnings };
    },
  };
}
