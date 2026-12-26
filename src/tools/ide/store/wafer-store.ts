import { create } from "zustand";

/** The wafer in the Stringy Floppy, as the panel shows it. */
export interface Wafer {
  fileName: string;
  /** How many bytes round the loop. */
  length: number;
  writeProtected: boolean;
}

interface WaferState {
  /** The name the wafer was loaded or made under. Null while the drive is empty. */
  fileName: string | null;
  length: number;
  writeProtected: boolean;
  /** What the drive holds now, as the machine answered: a wafer, or none. */
  setWafer: (wafer: Wafer | null) => void;
  /** An empty drive: what a machine that has just been loaded has, and one the drive was taken out of. */
  reset: () => void;
}

const EMPTY = { fileName: null, length: 0, writeProtected: false };

export const useWaferStore = create<WaferState>((set) => ({
  ...EMPTY,
  setWafer: (wafer) => set(wafer ?? EMPTY),
  reset: () => set(EMPTY),
}));
