import { create } from "zustand";

interface CassetteState {
  mode: "idle" | "playing" | "recording";
  position: number;
  length: number;
  /** How many ticks of the machine's clock make a second: what position and length are counted in. 0 until the machine has said. */
  clockHz: number;
  fileName: string | null;
  /** What the reader of the tape in the deck left out of it, or could not act on: the machine says so when the tape goes in. */
  warnings: string[];
  recordedData: Uint8Array | null;

  setMode: (mode: "idle" | "playing" | "recording") => void;
  setPosition: (position: number, length: number) => void;
  /** Apply a whole transport update in one set(), rather than two notification passes. */
  setTransport: (
    mode: "idle" | "playing" | "recording",
    position: number,
    length: number,
    clockHz: number,
  ) => void;
  /** Name the tape in the deck, or none. What was said of the tape before it goes with it. */
  setFileName: (name: string | null) => void;
  setWarnings: (warnings: string[]) => void;
  setRecordedData: (data: Uint8Array | null) => void;
  /** An empty deck: what a machine that has just been loaded has. */
  reset: () => void;
}

export const useCassetteStore = create<CassetteState>((set) => ({
  mode: "idle",
  position: 0,
  length: 0,
  clockHz: 0,
  fileName: null,
  warnings: [],
  recordedData: null,

  setMode: (mode) => set((s) => (s.mode === mode ? s : { mode })),
  // Also driven from a per-frame worker message; skip the notification pass when the
  // values have not moved.
  setPosition: (position, length) =>
    set((s) => (s.position === position && s.length === length ? s : { position, length })),
  setTransport: (mode, position, length, clockHz) =>
    set((s) =>
      s.mode === mode && s.position === position && s.length === length && s.clockHz === clockHz
        ? s
        : { mode, position, length, clockHz },
    ),
  setFileName: (fileName) => set({ fileName, warnings: [] }),
  setWarnings: (warnings) => set({ warnings }),
  setRecordedData: (recordedData) => set({ recordedData }),
  reset: () => set({ mode: "idle", position: 0, length: 0, clockHz: 0, fileName: null, warnings: [], recordedData: null }),
}));
