/**
 * A machine's saved states, kept in the browser for the next visit.
 *
 * The worker holds the states of a visit, in memory. Each one is kept here as
 * well, as it is saved, and a machine's are handed back to the worker when
 * the machine loads: a reload emptied every slot.
 *
 * They are in the IDE's database, beside the ROMs, each under a key that says
 * the machine and the slot.
 *
 * @module tools/ide/lib/saved-state-store
 */

import { createLogger } from "@/core/lib/log";
import { isRecord } from "@/core/lib/guards";
import type { StateSnapshot } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { deleteRom, listRomKeys, loadStored, saveStored } from "@/tools/ide/lib/persistence";
import { ideStateKey, ideStateKeyPrefix } from "@/tools/ide/lib/storage/keys";

const log = createLogger("ide");

/** Whether what was read back is a state: the database is the browser's, and anything may be in it. */
function isStateSnapshot(value: unknown): value is StateSnapshot {
  return (
    isRecord(value) &&
    isRecord(value.cpuState) &&
    typeof value.totalCycles === "number" &&
    typeof value.timestamp === "number" &&
    Array.isArray(value.memory) &&
    value.memory.every((held) => Array.isArray(held) && held.length === 2 && typeof held[0] === "string" && held[1] instanceof Uint8Array)
  );
}

/** Keep a machine's state under its slot's name, over what the slot held. */
export function storeState(machineId: string, slotName: string, state: StateSnapshot): Promise<void> {
  return saveStored(ideStateKey(machineId, slotName), state);
}

/** Let go of a machine's kept state. */
export function forgetState(machineId: string, slotName: string): Promise<void> {
  return deleteRom(ideStateKey(machineId, slotName));
}

/** A machine's kept states. What is under a state's key and is no state is left out, and said in the console. */
export async function storedStates(machineId: string): Promise<{ slotName: string; state: StateSnapshot }[]> {
  const prefix = ideStateKeyPrefix(machineId);
  const keys = (await listRomKeys()).filter((key) => key.startsWith(prefix));
  const states: { slotName: string; state: StateSnapshot }[] = [];
  for (const key of keys) {
    const state = await loadStored(key);
    if (isStateSnapshot(state)) states.push({ slotName: key.slice(prefix.length), state });
    else log.warn("a saved state could not be read, and was left out:", key.slice(prefix.length));
  }
  return states;
}
