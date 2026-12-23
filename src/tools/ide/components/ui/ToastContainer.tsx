"use client";

import { useToastStore } from "@/tools/ide/store/toast-store";

// The site's toast surface, opaque: a tint let whatever was under the toast show through its text.
const typeStyles = {
  info: "bg-retro-navy/95 border-retro-grid/50 text-text-primary",
  success: "bg-retro-navy/95 border-status-ok/60 text-status-ok",
  error: "bg-retro-navy/95 border-status-error/60 text-status-error",
};

export default function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const removeToast = useToastStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-10 right-4 z-[999] flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.type === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex items-start gap-3 px-4 py-2 rounded-lg border shadow-lg text-sm font-mono animate-in fade-in slide-in-from-right ${typeStyles[toast.type]}`}
          onClick={() => removeToast(toast.id)}
          style={{ cursor: "pointer", animation: "fadeInRight 0.2s ease-out" }}
        >
          <span className="max-w-[22rem]">{toast.message}</span>
          {/* Errors do not auto-dismiss, so they need a visible way out. */}
          {toast.type === "error" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                removeToast(toast.id);
              }}
              aria-label="Dismiss"
              className="shrink-0 -mr-1 px-1 leading-none text-status-error/70 hover:text-status-error"
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
