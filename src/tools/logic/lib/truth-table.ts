/**
 * Evaluating a combinational circuit's truth table: every combination of its
 * Truth Table Input devices, run until it settles, read at its sniffers.
 *
 * It drives the live runtime, as the Truth Table panel does: each row resets
 * it and sets the inputs.
 *
 * @module tools/logic/lib/truth-table
 */

import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type {
  DeviceId,
  SignalValue,
  Sniffer,
  SnifferId,
  TruthTableInputLabel,
  TruthTableResults,
  TruthTableRow,
} from "@/tools/logic/lib/types";

/** Max ticks before considering a row as timeout */
const MAX_TICKS = 1000;
/** Number of idle ticks (no queue activity) before considering settled */
const SETTLE_TICKS = 50;
/** Window size for oscillation detection */
const OSCILLATION_WINDOW = 20;
/** The most Truth Table Inputs a table takes: 256 rows. */
export const MAX_TRUTH_TABLE_INPUTS = 8;

export type SetDeviceConfig = (deviceId: DeviceId, key: string, value: boolean) => void;

/** All truth table inputs, ordered by label. */
export function truthTableInputs(runtime: LogicRuntime): Array<{ deviceId: DeviceId; label: TruthTableInputLabel }> {
  const inputs: Array<{ deviceId: DeviceId; label: TruthTableInputLabel }> = [];

  for (const deviceId of runtime.getAllDevices()) {
    const device = runtime.getDevice(deviceId);
    if (device && device.type === "TRUTH_TABLE_INPUT") {
      const label = device.context.config.get("label") as TruthTableInputLabel;
      inputs.push({ deviceId, label });
    }
  }

  // Sort by label (A, B, C, ...)
  inputs.sort((a, b) => a.label.localeCompare(b.label));

  return inputs;
}

/**
 * Note each Truth Table Input's value before a run; the function returned
 * puts them back and brings the circuit to power-on with them.
 *
 * A run sets the inputs row by row. They were left at the last row's
 * values, all high, and they are config: saved with the sheet. A run only
 * borrows them.
 */
export function holdTruthTableInputs(runtime: LogicRuntime, setConfig: SetDeviceConfig): () => void {
  const held = truthTableInputs(runtime).map(({ deviceId }) => [deviceId, runtime.getConfig(deviceId, "value") === true] as const);
  return () => {
    for (const [deviceId, value] of held) setConfig(deviceId, "value", value);
    // As each row does: a reset computes every input from its config.
    runtime.reset();
  };
}

/** Detect oscillation in output values */
export function detectOscillation(history: SignalValue[]): boolean {
  if (history.length < 4) return false;

  // Check for period-2 oscillation (most common)
  const last = history.length - 1;
  if (
    history[last] !== history[last - 1] &&
    history[last] === history[last - 2] &&
    history[last - 1] === history[last - 3]
  ) {
    return true;
  }

  // Check for period-3 oscillation. A value that holds also repeats every
  // three samples, so the three must not all be the same: without that, every
  // settled output read as oscillating.
  if (history.length >= 6) {
    if (
      !(history[last] === history[last - 1] && history[last - 1] === history[last - 2]) &&
      history[last] === history[last - 3] &&
      history[last - 1] === history[last - 4] &&
      history[last - 2] === history[last - 5]
    ) {
      return true;
    }
  }

  return false;
}

/** Why the circuit cannot be tabulated, or null when it can. */
export function truthTableProblem(inputCount: number, snifferCount: number): string | null {
  if (inputCount === 0) return "No Truth Table Input devices found. Add TRUTH_TABLE_INPUT devices to the schematic.";
  if (snifferCount === 0) return "No sniffers found. Add sniffers to outputs you want to monitor.";
  if (inputCount > MAX_TRUTH_TABLE_INPUTS) return "Too many inputs. Maximum 8 Truth Table Inputs supported.";
  return null;
}

/** The input values of row `rowIndex`: the first input is the most significant bit. */
export function rowInputValues(
  inputs: ReadonlyArray<{ label: TruthTableInputLabel }>,
  rowIndex: number,
): Record<TruthTableInputLabel, boolean> {
  const inputValues = {} as Record<TruthTableInputLabel, boolean>;
  for (let i = 0; i < inputs.length; i++) {
    const bitValue = (rowIndex >> (inputs.length - 1 - i)) & 1;
    inputValues[inputs[i].label] = bitValue === 1;
  }
  return inputValues;
}

/** Evaluate a single row */
export function evaluateTruthTableRow(
  runtime: LogicRuntime,
  sniffers: ReadonlyMap<SnifferId, Sniffer>,
  inputValues: Record<TruthTableInputLabel, boolean>,
  setConfig: SetDeviceConfig,
): TruthTableRow {
  const inputs = truthTableInputs(runtime);
  const snifferList = Array.from(sniffers.values());

  // Set the input values, then reset: a reset computes each input from its
  // config, and setting a config afterwards computes nothing, so the other way
  // round every row ran with the inputs the previous reset left.
  for (const { deviceId, label } of inputs) {
    setConfig(deviceId, "value", inputValues[label]);
  }
  runtime.reset();

  // Process initial propagation (tick 0 to start)
  runtime.loop();

  // Track sniffer output history for oscillation detection
  const outputHistory: Map<SnifferId, SignalValue[]> = new Map();
  for (const sniffer of snifferList) {
    outputHistory.set(sniffer.id, []);
  }

  let idleTicks = 0;
  let totalTicks = 0;
  let oscillating = false;

  // Run until settled, timeout, or oscillation
  while (totalTicks < MAX_TICKS && idleTicks < SETTLE_TICKS && !oscillating) {
    const queueSizeBefore = runtime.getQueueSize();
    runtime.loop();
    const queueSizeAfter = runtime.getQueueSize();
    totalTicks++;

    // A tick drains propagation to quiescence, so a feedback loop that
    // toggles within a tick never shows up in per-tick samples; the
    // runtime reports it instead. The samples below still catch a
    // circuit that toggles from one tick to the next.
    if (runtime.getRuntimeDiagnostics().warnings.some((w) => w.code === "QUEUE_OVERFLOW")) {
      oscillating = true;
    }

    // Track if queue had activity
    if (queueSizeAfter === 0 && queueSizeBefore === 0) {
      idleTicks++;
    } else {
      idleTicks = 0;
    }

    // Record sniffer values and check for oscillation
    for (const sniffer of snifferList) {
      const device = runtime.getDevice(sniffer.target.deviceId);
      const layout = runtime.getDeviceLayout(sniffer.target.deviceId);
      if (!device || !layout) continue;

      const pinDef = layout.pins[sniffer.target.pinName];
      let value: SignalValue = null;
      if (pinDef?.direction === "output") {
        value = device.context.output.get(sniffer.target.pinName) ?? null;
      } else if (pinDef?.direction === "input") {
        value = device.context.input.get(sniffer.target.pinName) ?? null;
      }

      const history = outputHistory.get(sniffer.id)!;
      history.push(value);

      // Keep only the last OSCILLATION_WINDOW values
      if (history.length > OSCILLATION_WINDOW) {
        history.shift();
      }

      // Check for oscillation
      if (detectOscillation(history)) {
        oscillating = true;
      }
    }
  }

  // Determine status
  let status: TruthTableRow["status"];
  if (oscillating) {
    status = "oscillating";
  } else if (totalTicks >= MAX_TICKS) {
    status = "timeout";
  } else {
    status = "stable";
  }

  // Get final output values
  const outputs: Record<string, SignalValue> = {};
  for (const sniffer of snifferList) {
    const device = runtime.getDevice(sniffer.target.deviceId);
    const layout = runtime.getDeviceLayout(sniffer.target.deviceId);
    if (!device || !layout) {
      outputs[sniffer.name] = null;
      continue;
    }

    const pinDef = layout.pins[sniffer.target.pinName];
    if (pinDef?.direction === "output") {
      outputs[sniffer.name] = device.context.output.get(sniffer.target.pinName) ?? null;
    } else if (pinDef?.direction === "input") {
      outputs[sniffer.name] = device.context.input.get(sniffer.target.pinName) ?? null;
    } else {
      outputs[sniffer.name] = null;
    }
  }

  return {
    inputs: inputValues,
    outputs,
    status,
    settleTime: totalTicks,
  };
}

/** The whole table at once, or why there is none. */
export function evaluateTruthTable(
  runtime: LogicRuntime,
  sniffers: ReadonlyMap<SnifferId, Sniffer>,
  setConfig: SetDeviceConfig,
): { ok: true; results: TruthTableResults } | { ok: false; message: string } {
  const inputs = truthTableInputs(runtime);
  const snifferList = Array.from(sniffers.values());
  const problem = truthTableProblem(inputs.length, snifferList.length);
  if (problem) return { ok: false, message: problem };
  const rows: TruthTableRow[] = [];
  const restore = holdTruthTableInputs(runtime, setConfig);
  try {
    for (let row = 0; row < 2 ** inputs.length; row++) {
      rows.push(evaluateTruthTableRow(runtime, sniffers, rowInputValues(inputs, row), setConfig));
    }
  } finally {
    restore();
  }
  return { ok: true, results: { inputs: inputs.map((i) => i.label), outputs: snifferList.map((s) => s.name), rows } };
}
