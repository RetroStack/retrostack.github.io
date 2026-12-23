/**
 * Toast Notification Provider
 *
 * Context provider for the toast notification system. Wrap your app
 * with this provider to enable toast notifications via useToast hook.
 *
 * Features:
 * - Automatic stacking (max 5 toasts visible)
 * - Convenience methods: success(), error(), info(), warning()
 * - Positioned at bottom-right of viewport
 * - Auto-dismissal after a duration that grows with the message's length,
 *   or none at all (`duration: null`) for a toast that waits to be answered
 * - One action per toast (`action: { label, onClick }`)
 *
 * @module components/ui/ToastProvider
 */
"use client";

import { createContext, useCallback, useState, ReactNode } from "react";
import { newId } from "@/core/lib/id";
import { Toast, type ToastAction, type ToastVariant } from "./Toast";

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
  /** Milliseconds; null keeps the toast until it is dismissed. */
  duration: number | null;
  action?: ToastAction;
}

export interface ToastOptions {
  /** Milliseconds before the toast goes by itself; null keeps it until it is dismissed. */
  duration?: number | null;
  /** Something the toast offers to do, such as "Reload". */
  action?: ToastAction;
}

/** A duration in milliseconds, as before, or the options above. */
export type ToastTiming = number | ToastOptions;

export interface ToastContextType {
  showToast: (message: string, variant?: ToastVariant, timing?: ToastTiming) => void;
  success: (message: string, timing?: ToastTiming) => void;
  error: (message: string, timing?: ToastTiming) => void;
  info: (message: string, timing?: ToastTiming) => void;
  warning: (message: string, timing?: ToastTiming) => void;
}

/** Four seconds at least, and seventy milliseconds a character: a sentence takes longer to read than "Saved". */
const defaultDuration = (message: string) => Math.max(4000, message.length * 70);

export const ToastContext = createContext<ToastContextType | null>(null);

const MAX_TOASTS = 5;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = "info", timing?: ToastTiming) => {
      const id = newId();
      const options = typeof timing === "number" ? { duration: timing } : (timing ?? {});
      const duration = options.duration === undefined ? defaultDuration(message) : options.duration;
      const newToast: ToastItem = { id, message, variant, duration, action: options.action };

      setToasts((prev) => {
        // Keep only the most recent toasts up to MAX_TOASTS - 1, then add new one
        const updated = [...prev.slice(-(MAX_TOASTS - 1)), newToast];
        return updated;
      });
    },
    []
  );

  const success = useCallback(
    (message: string, timing?: ToastTiming) => showToast(message, "success", timing),
    [showToast]
  );

  const error = useCallback(
    (message: string, timing?: ToastTiming) => showToast(message, "error", timing),
    [showToast]
  );

  const info = useCallback(
    (message: string, timing?: ToastTiming) => showToast(message, "info", timing),
    [showToast]
  );

  const warning = useCallback(
    (message: string, timing?: ToastTiming) => showToast(message, "warning", timing),
    [showToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, success, error, info, warning }}>
      {children}
      {/* Toast container - bottom right */}
      <div
        className="fixed bottom-4 right-4 z-[100] flex flex-col-reverse gap-2 pointer-events-none"
        aria-live="polite"
        aria-label="Notifications"
      >
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <Toast
              id={toast.id}
              message={toast.message}
              variant={toast.variant}
              duration={toast.duration}
              action={toast.action}
              onDismiss={removeToast}
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
