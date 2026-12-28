import { create } from "zustand";
import type { WorkerCommand, WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { WorkerRequest } from "@/tools/ide/lib/worker-requests";

interface ActionsState {
  onAssemble: (() => void) | null;
  onRun: (() => void) | null;
  onPause: (() => void) | null;
  onStep: (() => void) | null;
  onStepOver: (() => void) | null;
  onStepOut: (() => void) | null;
  onMachineReset: (() => void) | null;
  onPowerToggle: (() => void) | null;
  onBuildAndRun: (() => void) | null;
  /** Ask for a name and save the program, as the toolbar's Save does: the toolbar registers it. */
  onSaveSource: (() => void) | null;
  /** Open the sheet of keyboard shortcuts, as "?" does: the page, which holds the sheet, registers it. */
  onShowShortcuts: (() => void) | null;
  /**
   * Type text on the machine's keyboard, a character at a time, as the on-screen keyboard of a touch screen sends it.
   * Null where the machine has no keyboard that takes text.
   */
  onTypeText: ((text: string) => void) | null;
  onCassetteRecord: (() => void) | null;
  onCassetteEject: (() => void) | null;
  onDiskLoad: ((drive: number, data: Uint8Array, format: string) => void) | null;
  onDiskEject: ((drive: number) => void) | null;
  /** The disk in a drive as the file it is now. Rejects with the machine's reason where there is none. */
  onDiskSave: ((drive: number) => Promise<Uint8Array>) | null;
  /** Typed worker command sender for peripheral management etc. */
  send: ((cmd: WorkerCommand) => void) | null;
  /** The same, for a command the machine answers: the answer, or its `error`. */
  request: ((cmd: WorkerRequest) => Promise<WorkerEvent>) | null;
  register: (actions: Partial<Omit<ActionsState, "register" | "unregister">>) => void;
  /** Clear every registered callback. The page that registers them unmounts; the store
   *  does not, so without this the callbacks outlive their worker. */
  unregister: () => void;
}

const NO_ACTIONS = {
  onAssemble: null,
  onRun: null,
  onPause: null,
  onStep: null,
  onStepOver: null,
  onStepOut: null,
  onMachineReset: null,
  onPowerToggle: null,
  onBuildAndRun: null,
  onSaveSource: null,
  onShowShortcuts: null,
  onTypeText: null,
  onCassetteRecord: null,
  onCassetteEject: null,
  onDiskLoad: null,
  onDiskEject: null,
  onDiskSave: null,
  send: null,
  request: null,
} as const;

export const useActionsStore = create<ActionsState>((set) => ({
  ...NO_ACTIONS,
  register: (actions) => set(actions),
  unregister: () => set({ ...NO_ACTIONS }),
}));
