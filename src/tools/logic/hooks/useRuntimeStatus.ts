/**
 * useRuntimeStatus
 *
 * Rule: the volatile runtime fields - tick count, queue size, running/step
 * state, tick interval, measured Hz, config and diagnostics versions - are
 * read through this hook, never from the API object that useLogicRuntime
 * returns. That object is stable for the life of the runtime: its identity
 * never changes, not per tick and not on load or clear, so a component that
 * renders one of these values must subscribe here to re-render when the value
 * moves. Everything else (mode, selection, positions, ...) stays ordinary
 * React state in useSchematicState.
 *
 * The selector must return a primitive or a stable reference; the component
 * re-renders only when the selected value changes. Without a selector the
 * whole snapshot is returned and any change re-renders.
 */

import { useSyncExternalStore } from "react";
import type { RuntimeStatus, RuntimeStatusStore } from "@/tools/logic/lib/runtime-status-store";

/**
 * Selector for components that read pin values straight from the runtime
 * (device bodies, wire colours): the result changes after every completed
 * tick, after every propagation level that Step processes (queue size), and
 * after every config change.
 */
export function selectSignalVersion(status: RuntimeStatus): string {
  return `${status.tickCount}:${status.queueSize}:${status.configVersion}`;
}

export function useRuntimeStatus(store: RuntimeStatusStore): RuntimeStatus;
export function useRuntimeStatus<T>(store: RuntimeStatusStore, selector: (status: RuntimeStatus) => T): T;
export function useRuntimeStatus<T>(
  store: RuntimeStatusStore,
  selector?: (status: RuntimeStatus) => T
): T | RuntimeStatus {
  const getSelected = () => (selector ? selector(store.getSnapshot()) : store.getSnapshot());
  return useSyncExternalStore(store.subscribe, getSelected, getSelected);
}
