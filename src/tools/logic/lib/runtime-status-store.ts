/**
 * Runtime status store
 *
 * The volatile view of a LogicRuntime - tick count, queue size, run state,
 * measured speed and the config/diagnostics version counters - kept outside
 * React state. useLogicRuntime writes it after every tick and every control
 * call; components read it through useRuntimeStatus, which subscribes only
 * the components that render these values. Keeping them out of the provider's
 * state is what stops every context consumer from re-rendering on each tick.
 */

import type { DeviceId } from "@/tools/logic/lib/types";

export interface RuntimeStatus {
  /** Ticks completed since the runtime was created or last reset */
  tickCount: number;
  /** Items waiting in the runtime queue (ready and delayed) */
  queueSize: number;
  /** Whether the simulation loop is running */
  isRunning: boolean;
  /** Whether ticks advance only through step() */
  isStepMode: boolean;
  /** Tick interval in milliseconds (0 = max speed) */
  tickInterval: number;
  /** Measured ticks per second over the last second (0 while stopped) */
  actualHz: number;
  /** Increments on every device or pin config change, load and clear */
  configVersion: number;
  /** Mirrors LogicRuntime.getDiagnosticsVersion() */
  diagnosticsVersion: number;
  /** The breakpoints a free run stopped at; empty once the circuit is played, stepped, reset or replaced. */
  stoppedAt: readonly DeviceId[];
}

export interface RuntimeStatusStore {
  /** The current status. A new object whenever a field changed, the same one otherwise. */
  getSnapshot(): RuntimeStatus;
  /** Register a change listener; returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /**
   * Merge a partial status. Listeners fire only when at least one field
   * actually changed (Object.is), so callers may publish freely after every
   * runtime operation. Returns whether anything changed.
   */
  set(patch: Partial<RuntimeStatus>): boolean;
}

export function createRuntimeStatusStore(initial: RuntimeStatus): RuntimeStatusStore {
  let status: RuntimeStatus = { ...initial };
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => status,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (patch) => {
      const keys = Object.keys(patch) as Array<keyof RuntimeStatus>;
      if (keys.every((key) => Object.is(status[key], patch[key]))) return false;
      status = { ...status, ...patch };
      for (const listener of listeners) listener();
      return true;
    },
  };
}
