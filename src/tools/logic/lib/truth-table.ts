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
import { readPinValue, signalValuesEqual } from "@/tools/logic/lib/utils";
import { formatCount } from "@/core/lib/utils/formatting";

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
  onLoan.add(runtime);
  return () => {
    onLoan.delete(runtime);
    for (const [deviceId, value] of held) setConfig(deviceId, "value", value);
    // As each row does: a reset computes every input from its config.
    runtime.reset();
  };
}

/**
 * The circuits whose inputs a table run has on loan.
 *
 * One run at a time: the panel runs a row to a task and so does an agent's
 * call, and a run that started inside another would note a row of the
 * first as the values to put back.
 */
const onLoan = new WeakSet<LogicRuntime>();

/** Whether a table run has this circuit's inputs at the moment. */
export function isTruthTableRunning(runtime: LogicRuntime): boolean {
  return onLoan.has(runtime);
}

/** What a run is told that would start inside another. */
export const TRUTH_TABLE_BUSY = "A truth table is already being run on this sheet. Try again when it has finished.";

/**
 * Detect oscillation in output values.
 *
 * The samples are compared by what they hold. They were compared with ===,
 * and a bus's value is a new record at every change: no two samples of a
 * bus were ever the same, so a bus that toggled was never seen to.
 */
export function detectOscillation(history: SignalValue[]): boolean {
  if (history.length < 4) return false;
  const same = (a: number, b: number) => signalValuesEqual(history[a], history[b]);

  // Check for period-2 oscillation (most common)
  const last = history.length - 1;
  if (!same(last, last - 1) && same(last, last - 2) && same(last - 1, last - 3)) {
    return true;
  }

  // Check for period-3 oscillation. A value that holds also repeats every
  // three samples, so the three must not all be the same: without that, every
  // settled output read as oscillating.
  if (history.length >= 6) {
    if (!(same(last, last - 1) && same(last - 1, last - 2)) && same(last, last - 3) && same(last - 1, last - 4) && same(last - 2, last - 5)) {
      return true;
    }
  }

  return false;
}

/**
 * Why the circuit cannot be tabulated, or null when it can. `inputLabels` are
 * its Truth Table Inputs' letters, one for each input.
 *
 * Two inputs with one letter are one column: both took the same value in
 * every row, so the table repeated its rows and never tried the two unlike.
 * It was run all the same, and said nothing.
 */
export function truthTableProblem(inputLabels: readonly string[], snifferCount: number): string | null {
  if (inputLabels.length === 0) return "No Truth Table Input devices found. Add TRUTH_TABLE_INPUT devices to the schematic.";
  if (snifferCount === 0) return "No sniffers found. Add sniffers to outputs you want to monitor.";
  if (inputLabels.length > MAX_TRUTH_TABLE_INPUTS) return `Too many inputs. Maximum ${MAX_TRUTH_TABLE_INPUTS} Truth Table Inputs supported.`;
  const shared = inputLabels.find((label, i) => inputLabels.indexOf(label) !== i);
  if (shared !== undefined) return `Two Truth Table Inputs are labelled ${shared}. Give each its own letter.`;
  return null;
}

/** What a row's status means, for its tooltip: a row marked OSC or T/O did not settle, and is not said to have. */
export function rowStatusText(row: Pick<TruthTableRow, "status" | "settleTime">): string {
  const ticks = formatCount(row.settleTime, "tick");
  switch (row.status) {
    case "stable":
      return `Settled after ${ticks}`;
    case "oscillating":
      return `Still oscillating after ${ticks}`;
    case "timeout":
      return `Did not settle within ${ticks}`;
  }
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

      const value = readPinValue(device.context, layout.pins[sniffer.target.pinName]?.direction, sniffer.target.pinName);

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

    outputs[sniffer.name] = readPinValue(device.context, layout.pins[sniffer.target.pinName]?.direction, sniffer.target.pinName);
  }

  return {
    inputs: inputValues,
    outputs,
    status,
    // The ticks the row took, without the idle ones it then waited to be
    // sure: they were counted in, so a gate that settles at once read 50.
    settleTime: totalTicks - idleTicks,
  };
}

/** How a whole-table run does its work, for a caller with needs of its own. */
export interface TruthTableRunOptions {
  /** Does each piece of work that changes the circuit: taking the inputs, a row, putting them back. */
  step?: <T>(work: () => T) => T;
  /** Awaited between one row and the next. If it throws, the run ends there and the inputs are put back. */
  betweenRows?: () => void | Promise<void>;
}

/**
 * The whole table, or why there is none.
 *
 * A table is up to 256 rows of up to 1,000 ticks each, and it was run in
 * one go, so the page held for as long as that took. A caller that has a
 * page to keep alive passes `betweenRows` and waits a task in it, which is
 * how the panel has always run its rows.
 */
export async function evaluateTruthTable(
  runtime: LogicRuntime,
  sniffers: ReadonlyMap<SnifferId, Sniffer>,
  setConfig: SetDeviceConfig,
  { step = (work) => work(), betweenRows }: TruthTableRunOptions = {},
): Promise<{ ok: true; results: TruthTableResults } | { ok: false; message: string }> {
  const inputs = truthTableInputs(runtime);
  const snifferList = Array.from(sniffers.values());
  const problem = truthTableProblem(inputs.map((input) => input.label), snifferList.length) ?? (isTruthTableRunning(runtime) ? TRUTH_TABLE_BUSY : null);
  if (problem) return { ok: false, message: problem };
  const rows: TruthTableRow[] = [];
  const restore = step(() => holdTruthTableInputs(runtime, setConfig));
  try {
    for (let row = 0; row < 2 ** inputs.length; row++) {
      if (row > 0 && betweenRows) await betweenRows();
      rows.push(step(() => evaluateTruthTableRow(runtime, sniffers, rowInputValues(inputs, row), setConfig)));
    }
  } finally {
    step(restore);
  }
  return { ok: true, results: { inputs: inputs.map((i) => i.label), outputs: snifferList.map((s) => s.name), rows } };
}
