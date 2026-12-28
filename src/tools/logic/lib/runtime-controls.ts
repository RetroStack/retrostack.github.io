/**
 * The runtime panel's controls: play, pause, step a number of ticks, reset,
 * and the clock and step-size presets.
 *
 * @module tools/logic/lib/runtime-controls
 */

import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import type { QueueItem } from "@/tools/logic/lib/LogicRuntime";

/** Clock frequency presets for debug mode (in Hz) */
export const FREQUENCY_PRESETS = [
  { label: "0.25 Hz", value: 4000 },
  { label: "0.5 Hz", value: 2000 },
  { label: "1 Hz", value: 1000 },
  { label: "2 Hz", value: 500 },
  { label: "5 Hz", value: 200 },
  { label: "10 Hz", value: 100 },
  { label: "20 Hz", value: 50 },
  { label: "60 Hz", value: 16 },
  { label: "Max", value: 0 },
];

/**
 * Step size presets: how many levels of propagation one press of Step runs.
 * A level is not a tick. The tick moves on when a level leaves nothing queued.
 */
export const STEP_SIZE_PRESETS = [
  { label: "1", value: 1 },
  { label: "2", value: 2 },
  { label: "5", value: 5 },
  { label: "10", value: 10 },
  { label: "25", value: 25 },
  { label: "50", value: 50 },
  { label: "100", value: 100 },
];

/**
 * A label for a queue item, for the list's rows. It is not what the item is:
 * two items of one device with the same delay and pins share it.
 */
export function getQueueItemKey(item: QueueItem): string {
  const outputKeys = item.output ? Object.keys(item.output).sort().join(",") : "";
  return `${item.deviceId}-${item.ticks}-${outputKeys}`;
}

/**
 * Run `count` levels of propagation, one step each, recording the sniffers
 * after each, as Step does. Returns the queue items the steps added, which
 * the panel marks as new.
 *
 * The items themselves, and not a key made of their fields. The runtime keeps
 * an item as one object while it waits, counting its ticks down in place, so
 * an item that was there before is the same object after. A key of device,
 * ticks and pins took a clock's fresh item for the one just processed, and an
 * item that had only counted down for a new one.
 */
export function stepLevels(runtime: UseLogicRuntimeReturn, count: number, recordSnifferValues: () => void): Set<QueueItem> {
  // Before stepping, record current queue items
  const before = new Set(runtime.getQueueDebugInfo().items);

  // Execute the configured number of steps
  for (let i = 0; i < count; i++) {
    runtime.step();
    // Record sniffer values after each step
    recordSnifferValues();
  }

  // After stepping, identify new items
  const added = new Set<QueueItem>();
  for (const item of runtime.getQueueDebugInfo().items) {
    if (!before.has(item)) added.add(item);
  }
  return added;
}

/** Back to power-on values, with the sniffers' history cleared. */
export function resetRuntime(runtime: UseLogicRuntimeReturn, clearSnifferHistory: () => void): void {
  runtime.reset();
  clearSnifferHistory();
}

/**
 * What the simulation is doing, in the one pair of words the toolbar and the
 * runtime panel both use. Stepping counts as paused: nothing advances until
 * the user says so. (The panel said "Stopped" where the toolbar beside it
 * said "Paused".)
 */
export function runtimeStateLabel(status: { isRunning: boolean; isStepMode: boolean }): "Running" | "Paused" {
  return status.isRunning && !status.isStepMode ? "Running" : "Paused";
}

/** Run freely, as Play does. */
export function playRuntime(runtime: UseLogicRuntimeReturn): void {
  runtime.setStepMode(false);
  runtime.start();
}

/** Stop and go back to stepping, as Pause does. */
export function pauseRuntime(runtime: UseLogicRuntimeReturn): void {
  runtime.stop();
  runtime.setStepMode(true);
}
