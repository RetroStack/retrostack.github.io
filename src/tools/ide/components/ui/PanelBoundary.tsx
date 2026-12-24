"use client";

import type { ReactNode } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { useToastStore } from "@/tools/ide/store/toast-store";

/** A crashed panel is easy to miss when it is one tab among many: it is said in a toast as well. */
const reportCrash = (error: Error) => useToastStore.getState().addToast(`Panel crashed: ${error.message}`, "error");

/** What stands in a crashed panel's place: small, as a panel may be, with the reason and a way to try again. */
function PanelCrashed({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full p-4 text-text-muted text-xs">
      <div className="text-status-error mb-2">Panel crashed</div>
      <div className="text-text-muted mb-3 text-center break-all">{error.message || "Unknown error"}</div>
      <button
        onClick={onRetry}
        className="px-3 py-1 bg-retro-grid/30 border border-retro-grid/50 rounded text-text-secondary hover:bg-retro-grid/50"
      >
        Retry
      </button>
    </div>
  );
}

/** Keeps a dock panel's crash to that panel. */
export function PanelBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary onError={reportCrash} fallback={(error, reset) => <PanelCrashed error={error} onRetry={reset} />}>
      {children}
    </ErrorBoundary>
  );
}
