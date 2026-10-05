import { create } from "zustand";
import type { EmulatorRunState } from "@/tools/ide/lib/types/emulator";

interface EmulatorState {
  /** Current run state */
  runState: EmulatorRunState;
  /** Current machine id */
  machineId: string;
  /** CPU registers snapshot (updated each frame) */
  cpuState: Record<string, unknown>;
  /** Previous CPU state (for before/after comparison) */
  prevCpuState: Record<string, unknown>;
  /** Program counter as a top-level primitive for efficient selectors */
  pc: number | null;
  /** Total cycles executed */
  totalCycles: number;
  /** Display buffer (machine-specific format) */
  displayBuffer: Uint8Array | null;
  /** Missing ROM components */
  missingRoms: string[];
  /** The machine the worker last finished loading, so a switch can be waited for. */
  loadedMachineId: string | null;
  setLoadedMachineId: (id: string | null) => void;
  /** Clock speed display */
  effectiveClockHz: number;
  /**
   * The loaded machine's saved-state slots, as far as this side has seen them:
   * listed by the worker and added to by every save, the menu's and an
   * agent's. Null until listed, when any slot may hold a state.
   */
  stateSlots: string[] | null;
  setStateSlots: (slots: string[] | null) => void;
  addStateSlot: (slot: string) => void;

  // Actions
  setRunState: (state: EmulatorRunState) => void;
  setMachineId: (id: string) => void;
  setCpuState: (state: Record<string, unknown>) => void;
  setTotalCycles: (cycles: number) => void;
  setDisplayBuffer: (buffer: Uint8Array) => void;
  setMissingRoms: (roms: string[]) => void;
  /**
   * Whether the loaded machine has anything that can drive a terminal.
   *
   * Only 4 of the 15 shipped machines do. The Terminal panel opens for all of
   * them, so on the other 11 it was a blank green screen with no explanation —
   * indistinguishable from a terminal that is connected and idle.
   */
  hasSerial: boolean;
  setHasSerial: (hasSerial: boolean) => void;
  setEffectiveClockHz: (hz: number) => void;
  batchUpdate: (partial: Partial<Pick<EmulatorState, "cpuState" | "pc" | "totalCycles" | "displayBuffer">>) => void;
  /** Drop everything read out of the machine that is being replaced. */
  clearMachineState: () => void;
}

export const useEmulatorStore = create<EmulatorState>((set) => ({
  runState: "stopped",
  machineId: "",
  cpuState: {},
  prevCpuState: {},
  pc: null,
  totalCycles: 0,
  displayBuffer: null,
  missingRoms: [],
  loadedMachineId: null,
  effectiveClockHz: 0,
  stateSlots: null,

  setRunState: (runState) => set({ runState }),
  setMachineId: (machineId) => set({ machineId }),
  setCpuState: (cpuState) => {
    const pc = typeof cpuState.pc === "number" ? cpuState.pc : null;
    set({ cpuState, pc });
  },
  setTotalCycles: (totalCycles) => set({ totalCycles }),
  setDisplayBuffer: (displayBuffer) => set({ displayBuffer }),
  setMissingRoms: (missingRoms) => set({ missingRoms }),
  setLoadedMachineId: (loadedMachineId) => set({ loadedMachineId }),
  hasSerial: false,
  setHasSerial: (hasSerial) => set({ hasSerial }),
  setEffectiveClockHz: (effectiveClockHz) => set({ effectiveClockHz }),
  setStateSlots: (stateSlots) => set({ stateSlots }),
  addStateSlot: (slot) => set((s) => (s.stateSlots === null || s.stateSlots.includes(slot) ? s : { stateSlots: [...s.stateSlots, slot] })),
  clearMachineState: () =>
    set({
      cpuState: {},
      prevCpuState: {},
      pc: null,
      totalCycles: 0,
      displayBuffer: null,
      effectiveClockHz: 0,
    }),
  batchUpdate: (partial) => {
    if (partial.cpuState && typeof partial.cpuState.pc === "number") {
      partial.pc = partial.cpuState.pc;
    }
    set((s) => ({
      ...partial,
      // Save previous CPU state for before/after comparison
      prevCpuState: partial.cpuState ? s.cpuState : s.prevCpuState,
    }));
  },
}));
