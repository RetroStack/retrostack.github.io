import { create } from "zustand";
import { newId } from "@/core/lib/id";

export type ToastType = "info" | "success" | "error";

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
  /** Toasts that share a key say the same thing anew: the latest takes the place of the one before. */
  key?: string;
}

interface ToastState {
  toasts: ToastMessage[];
  addToast: (message: string, type?: ToastType, options?: { key?: string }) => void;
  removeToast: (id: string) => void;
}

/** Transient toasts auto-dismiss; errors do not. */
const AUTO_DISMISS_MS = 3000;
/** Kept per type, so a burst of storage errors cannot push a success message out. */
const MAX_PER_TYPE = 3;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  addToast: (message, type = "info", { key } = {}) => {
    const id = newId();
    set((s) => {
      // One with a key is the latest word on its subject: the word before it goes.
      const standing = key === undefined ? s.toasts : s.toasts.filter((t) => t.key !== key);
      const sameType = standing.filter((t) => t.type === type);
      const drop = Math.max(0, sameType.length + 1 - MAX_PER_TYPE);
      const dropIds = new Set(sameType.slice(0, drop).map((t) => t.id));
      return { toasts: [...standing.filter((t) => !dropIds.has(t.id)), { id, message, type, ...(key === undefined ? {} : { key }) }] };
    });

    // Errors persist until dismissed. This is the app's only error channel — storage
    // failures, worker crashes and ROM load failures all land here — and a three-second
    // flash is not a way to tell someone their program was not saved.
    if (type !== "error") {
      setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, AUTO_DISMISS_MS);
    }
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
