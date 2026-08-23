import { create } from "zustand";

interface PrinterState {
  /** Accumulated printed text */
  text: string;
  /** Revision counter for React re-renders */
  revision: number;

  /** Append new text output from the printer */
  appendOutput: (bytes: number[]) => void;
  /** Clear all printed text */
  clear: () => void;
}

/** Only the most recent output is kept; a printer that never stops must not grow the page. */
const MAX_TEXT = 64 * 1024;

export const usePrinterStore = create<PrinterState>()((set, get) => ({
  text: "",
  revision: 0,

  appendOutput: (bytes: number[]) => {
    let newText = "";
    for (const b of bytes) {
      if (b === 0x0d) continue; // skip CR
      if (b === 0x0a) { newText += "\n"; continue; }
      if (b >= 0x20 && b < 0x7f) newText += String.fromCharCode(b);
    }
    if (newText.length > 0) {
      const text = get().text + newText;
      set({ text: text.length > MAX_TEXT ? text.slice(-MAX_TEXT) : text, revision: get().revision + 1 });
    }
  },

  clear: () => set({ text: "", revision: get().revision + 1 }),
}));
