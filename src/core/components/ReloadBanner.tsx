/**
 * Reload Banner
 *
 * A notice that stays on the page until the page is reloaded, for a condition
 * only a reload ends. It does not cover the page: what is on screen may be the
 * only copy of unsaved work, and it has to stay reachable to copy out.
 *
 * It sits in the bottom-left corner, clear of the toasts in the bottom-right,
 * and above every dialog and the onboarding tour (z-[100], z-[2000]): whatever
 * is open when the tab goes stale, the reason saving stopped has to be legible.
 * Tooltips (z-[9999]) still go over it.
 *
 * @module core/components/ReloadBanner
 */
"use client";

import { Button } from "@/core/components/Button";

export interface ReloadBannerProps {
  /** What happened and why reloading helps. */
  message: string;
  /** Injected so tests can observe it; production reloads the page. */
  onReload?: () => void;
}

export function ReloadBanner({ message, onReload = () => window.location.reload() }: ReloadBannerProps) {
  return (
    <div
      role="alert"
      className="fixed bottom-4 left-4 z-[3000] flex w-[min(28rem,calc(100vw-2rem))] flex-wrap items-center justify-end gap-3 rounded border border-status-warn bg-retro-navy px-4 py-3 text-sm text-text-primary shadow-lg"
    >
      <p className="min-w-[12rem] flex-1">{message}</p>
      <Button variant="amber" size="sm" className="shrink-0" onClick={onReload}>
        Reload Page
      </Button>
    </div>
  );
}
