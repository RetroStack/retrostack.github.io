import { create } from "zustand";
import type { CharRomChoice } from "@/tools/ide/lib/char-rom-bank";
import { addPeripheral, getEnabledPeripherals, removePeripheral, saveEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import { forgetPeripheral } from "@/tools/ide/lib/peripheral-actions";
import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { useActionsStore } from "@/tools/ide/store/actions-store";

/**
 * What the Config panel chooses for the loaded machine beyond its config: the
 * character set out of its bank, its ROM images and its optional peripherals. Held here, not
 * in the panel, so the page and its agent tools see the same choice.
 */
interface MachineOptionsState {
  /** Null until a set is chosen: the machine's own character ROM. */
  charRom: CharRomChoice | null;
  setCharRom: (choice: CharRomChoice | null) => void;
  /** Each ROM component's chosen image: -1 for its own, else the alternative's index. */
  romChoices: Record<string, number>;
  setRomChoice: (componentId: string, choice: number) => void;
  /** Forget the choices made for the machine being replaced. */
  resetForMachine: () => void;
  /** Bumped when a machine's enabled peripherals change, so their checkboxes re-read them. */
  peripheralsVersion: number;
  /** Plug a peripheral into the running machine, or take it out, and remember it for the machine. */
  setPeripheral: (machineId: string, peripheralId: string, enabled: boolean) => boolean;
}

export const useMachineOptionsStore = create<MachineOptionsState>((set) => ({
  charRom: null,
  setCharRom: (charRom) => set({ charRom }),
  romChoices: {},
  setRomChoice: (componentId, choice) => set((s) => ({ romChoices: { ...s.romChoices, [componentId]: choice } })),
  resetForMachine: () => set({ charRom: null, romChoices: {} }),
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
      forgetPeripheral(peripheralId);
    }
    saveEnabledPeripherals(machineId, next);
    set((s) => ({ peripheralsVersion: s.peripheralsVersion + 1 }));
    return true;
  },
}));
