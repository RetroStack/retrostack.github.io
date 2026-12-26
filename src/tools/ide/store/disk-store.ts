import { create } from "zustand";

export interface DriveState {
  drive: number;
  track: number;
  loaded: boolean;
  /** The machine has the drive in use: what its light shows. */
  active: boolean;
  fileName: string | null;
}

interface DiskState {
  drives: DriveState[];
  setDrives: (drives: { drive: number; track: number; loaded: boolean; active: boolean }[]) => void;
  setFileName: (drive: number, name: string | null) => void;
  /** Four empty drives: what a machine that has just been loaded has. */
  reset: () => void;
}

const emptyDrives = (): DriveState[] => [0, 1, 2, 3].map((drive) => ({ drive, track: 0, loaded: false, active: false, fileName: null }));

export const useDiskStore = create<DiskState>((set) => ({
  drives: emptyDrives(),
  reset: () => set({ drives: emptyDrives() }),
  // The worker posts diskState on every frame, so this runs ~60x/s for any machine with
  // a floppy controller. Allocating a new array and new drive objects unconditionally
  // meant Object.is failed for all four FloppyDrivePanel selectors every single frame.
  // Return the previous references when nothing actually changed.
  setDrives: (incoming) =>
    set((state) => {
      let changed = false;
      const drives = state.drives.map((d) => {
        const match = incoming.find((i) => i.drive === d.drive);
        if (!match || (match.track === d.track && match.loaded === d.loaded && match.active === d.active)) return d;
        changed = true;
        return { ...d, track: match.track, loaded: match.loaded, active: match.active };
      });
      return changed ? { drives } : state;
    }),
  setFileName: (drive, name) =>
    set((state) => {
      const target = state.drives.find((d) => d.drive === drive);
      if (!target || target.fileName === name) return state;
      return {
        drives: state.drives.map((d) => (d.drive === drive ? { ...d, fileName: name } : d)),
      };
    }),
}));
