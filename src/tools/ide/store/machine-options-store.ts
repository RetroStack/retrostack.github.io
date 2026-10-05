import { create } from "zustand";
import type { CharRomChoice } from "@/tools/ide/lib/char-rom-bank";
import { addPeripheral, getEnabledPeripherals, removePeripheral, saveEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { useActionsStore } from "@/tools/ide/store/actions-store";

/**
 * What the Config panel chooses for the loaded machine beyond its config: the
 * character set out of its bank and its optional peripherals. Held here, not
 * in the panel, so the page and its agent tools see the same choice.
 */
interface MachineOptionsState {
  /** Null until a set is chosen: the machine's own character ROM. */
  charRom: CharRomChoice | null;
  setCharRom: (choice: CharRomChoice | null) => void;
  /** Bumped when a machine's enabled peripherals change, so their checkboxes re-read them. */
  peripheralsVersion: number;
  /** Plug a peripheral into the running machine, or take it out, and remember it for the machine. */
  setPeripheral: (machineId: string, peripheralId: string, enabled: boolean) => boolean;
}

export const useMachineOptionsStore = create<MachineOptionsState>((set) => ({
  charRom: null,
  setCharRom: (charRom) => set({ charRom }),
  peripheralsVersion: 0,
  setPeripheral: (machineId, peripheralId, enabled) => {
    if (!peripheralRegistry.has(peripheralId)) return false;
    const next = getEnabledPeripherals(machineId);
    if (next.has(peripheralId) === enabled) return true;
    const send = useActionsStore.getState().send;
    if (enabled) {
      next.add(peripheralId);
      if (send) addPeripheral(send, peripheralId, { openPanel: true });
    } else {
      next.delete(peripheralId);
      if (send) removePeripheral(send, peripheralId);
    }
    saveEnabledPeripherals(machineId, next);
    set((s) => ({ peripheralsVersion: s.peripheralsVersion + 1 }));
    return true;
  },
}));
