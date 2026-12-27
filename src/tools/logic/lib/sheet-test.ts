/**
 * A sheet test: a script of the sheet's inputs by tick, run against the
 * circuit a tick at a time, logging each change on the sheet's outputs.
 *
 * @module tools/logic/lib/sheet-test
 */

import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { DeviceId, SignalValue } from "@/tools/logic/lib/types";

/**
 * A row in the test script table
 * Maps input labels to boolean values at a specific tick
 */
export interface TestScriptRow {
  tick: number;
  inputs: Record<string, boolean>;
}

/**
 * An entry in the output change log
 */
export interface OutputChangeEntry {
  tick: number;
  outputLabel: string;
  oldValue: SignalValue;
  newValue: SignalValue;
  timestamp: number;
}

/**
 * Sheet device info
 */
export interface SheetDeviceInfo {
  deviceId: DeviceId;
  label: string;
}

/** Set the sheet's inputs from the script rows for `tick`; the last row for a tick wins. */
export function applySheetInputs(runtime: LogicRuntime, script: readonly TestScriptRow[], sheetInputs: readonly SheetDeviceInfo[], tick: number): void {
  // Find all rows for this tick
  const rowsForTick = script.filter((row) => row.tick === tick);

  // Apply each matching row's inputs (last one wins if duplicates)
  for (const row of rowsForTick) {
    for (const input of sheetInputs) {
      const value = row.inputs[input.label] ?? false;
      runtime.setSheetInputValue(input.deviceId, value);
    }
  }
}

/**
 * The outputs that changed since `previous`, which is brought up to date.
 * `previous` holds each output's last value by its device: it held them by
 * label, so two outputs that shared one shared a value, and each was logged
 * as changed at every tick the two differed.
 */
export function sheetOutputChanges(
  runtime: LogicRuntime,
  sheetOutputs: readonly SheetDeviceInfo[],
  previous: Record<DeviceId, SignalValue>,
  tick: number,
): OutputChangeEntry[] {
  const changes: OutputChangeEntry[] = [];

  for (const output of sheetOutputs) {
    const currentValue = runtime.getSheetOutputValue(output.deviceId);
    const previousValue = previous[output.deviceId];

    if (currentValue !== previousValue) {
      changes.push({
        tick,
        outputLabel: output.label,
        oldValue: previousValue,
        newValue: currentValue,
        timestamp: Date.now(),
      });
      previous[output.deviceId] = currentValue;
    }
  }
  return changes;
}

/** Ticks a run goes on past the script's last row, so its signals settle. */
export const SETTLE_STEPS = 4;

/**
 * Run a whole script from where the circuit is, as Run does, without the
 * panel's 10 Hz pacing: a tick at a time to the last row and SETTLE_STEPS
 * beyond. Returns the output log.
 */
export function runSheetScript(runtime: LogicRuntime, script: readonly TestScriptRow[]): OutputChangeEntry[] {
  const inputs = runtime.getSheetInputDevices();
  const outputs = runtime.getSheetOutputDevices();
  const previous: Record<DeviceId, SignalValue> = {};
  for (const output of outputs) previous[output.deviceId] = runtime.getSheetOutputValue(output.deviceId);
  const lastTick = script.length > 0 ? Math.max(...script.map((row) => row.tick)) : -1;
  const log: OutputChangeEntry[] = [];
  for (let tick = 0; tick <= lastTick + SETTLE_STEPS; tick++) {
    applySheetInputs(runtime, script, inputs, tick);
    runtime.loop();
    log.push(...sheetOutputChanges(runtime, outputs, previous, tick));
  }
  return log;
}
