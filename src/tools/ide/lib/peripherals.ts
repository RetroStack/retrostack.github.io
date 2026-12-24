/**
 * Which optional peripherals the user has enabled, per machine — and getting them into
 * the worker.
 *
 * The selection was persisted and read back into the ConfigPanel's checkboxes, but nothing
 * ever replayed it. On reload the panel showed a printer as enabled while the worker had
 * no printer component at all, and the same thing happened on every machine switch: the
 * worker rebuilds its component list from the machine config, which does not include
 * peripherals. The UI said one thing and the emulator was another.
 */

import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { reportStorageFailure } from "@/tools/ide/lib/storage-report";
import { storageFailure } from "@/core/lib/storage/storageErrors";
import { isRecord } from "@/core/lib/guards";
import { readJson } from "@/tools/ide/lib/persistence";
import type { WorkerCommand } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { useLayoutStore } from "@/tools/ide/store/layout-store";

const PERIPHERAL_STORAGE_KEY = "retro-asm-ide:peripherals";

type Send = (cmd: WorkerCommand) => void;

/** machineId → enabled peripheral ids */
type PeripheralMap = Record<string, string[]>;

function isPeripheralMap(v: unknown): v is PeripheralMap {
  return (
    isRecord(v) &&
    Object.values(v).every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"))
  );
}

/** A corrupt record reads as empty and is replaced wholesale by the next save. */
function readPeripheralMap(): PeripheralMap {
  return readJson(PERIPHERAL_STORAGE_KEY, isPeripheralMap) ?? {};
}

export function getEnabledPeripherals(machineId: string): Set<string> {
  return new Set(readPeripheralMap()[machineId] ?? []);
}

export function saveEnabledPeripherals(machineId: string, enabled: Set<string>): void {
  const map = readPeripheralMap();
  map[machineId] = [...enabled];
  try {
    localStorage.setItem(PERIPHERAL_STORAGE_KEY, JSON.stringify(map));
  } catch (e) {
    reportStorageFailure(storageFailure(e), "your peripheral selection");
  }
}

/**
 * Add one peripheral's component to the running machine and wire its default ports.
 * `openPanel` also docks the panel the peripheral declares — for the user's own toggle,
 * never for a replay, which must not re-open a panel the user closed.
 */
export function addPeripheral(
  send: Send,
  peripheralId: string,
  options: { openPanel?: boolean } = {},
): boolean {
  const peripheral = peripheralRegistry.get(peripheralId);
  if (!peripheral) return false;

  send({
    type: "addComponent",
    componentType: peripheral.component.type,
    componentId: peripheral.component.id,
    config: peripheral.component.config,
  });
  for (const conn of peripheral.connections ?? []) {
    send({ type: "connectPorts", portKeyA: conn.portA, portKeyB: conn.portB });
  }
  if (options.openPanel && peripheral.panel) {
    useLayoutStore.getState().addPanel(peripheral.panel.id);
  }
  return true;
}

export function removePeripheral(send: Send, peripheralId: string): boolean {
  const peripheral = peripheralRegistry.get(peripheralId);
  if (!peripheral) return false;
  send({ type: "removeComponent", componentId: peripheral.component.id });
  return true;
}

/**
 * Re-add every peripheral enabled for this machine.
 *
 * Called when the worker reports a machine loaded, not when a panel mounts: the ConfigPanel
 * is a dockable tab the user may never open, and the machine is rebuilt on every switch.
 * Returns the ids that were replayed, dropping any that no longer exist in the registry —
 * from storage too, or a retired id would be re-tried on every load forever.
 */
export function replayPeripherals(send: Send, machineId: string): string[] {
  const enabled = getEnabledPeripherals(machineId);
  const replayed = [...enabled].filter((id) => addPeripheral(send, id));
  if (replayed.length !== enabled.size) saveEnabledPeripherals(machineId, new Set(replayed));
  return replayed;
}
