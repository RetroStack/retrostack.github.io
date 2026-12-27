import { create } from "zustand";
import { VT52 } from "@/tools/ide/lib/core/terminal/vt52";

interface TerminalState {
  /** The VT52 terminal engine instance */
  terminal: VT52;
  /** Incremented on each update to trigger React re-renders */
  revision: number;
  /** Cursor position */
  cursorX: number;
  cursorY: number;
  /** Callback to send keyboard input to the worker */
  sendInput: ((byte: number) => void) | null;

  /** Process incoming serial output bytes */
  appendOutput: (bytes: number[]) => void;
  /** Clear the terminal screen */
  clear: () => void;
  /** Reset terminal to initial state */
  resetTerminal: () => void;
  /** Set the input callback (wired by use-emulator-worker) */
  setSendInput: (cb: ((byte: number) => void) | null) => void;
}

export const useTerminalStore = create<TerminalState>()((set, get) => {
  const terminal = new VT52(80, 24);
  // What the terminal sends of its own accord goes the way its keys go: its
  // answer to Identify (ESC Z). The callback was never set, so a program
  // that asked what terminal it had waited for an answer that did not come.
  terminal.onOutput = (byte) => get().sendInput?.(byte);

  return {
    terminal,
    revision: 0,
    cursorX: 0,
    cursorY: 0,
    sendInput: null,

    appendOutput: (bytes: number[]) => {
      const t = get().terminal;
      t.putBytes(bytes);
      set({
        revision: get().revision + 1,
        cursorX: t.cursorX,
        cursorY: t.cursorY,
      });
    },

    clear: () => {
      const t = get().terminal;
      t.clear();
      set({ revision: get().revision + 1, cursorX: 0, cursorY: 0 });
    },

    resetTerminal: () => {
      const t = get().terminal;
      t.reset();
      set({ revision: get().revision + 1, cursorX: 0, cursorY: 0 });
    },

    setSendInput: (cb) => set({ sendInput: cb }),
  };
});
