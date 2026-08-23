"use client";

import { useToastStore } from "@/tools/ide/store/toast-store";

const typeStyles = {
  info: "bg-[#2a2a4a] border-[#3a3a5a] text-gray-200",
  success: "bg-green-900/80 border-green-700/50 text-green-200",
  error: "bg-red-900/80 border-red-700/50 text-red-200",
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
              className="shrink-0 -mr-1 px-1 leading-none text-red-300/70 hover:text-red-100"
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
