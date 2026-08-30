/**
 * Reading and driving screensaver state from React.
 *
 * A thin `useSyncExternalStore` binding over the module store, mirroring
 * `useOwnerMode`. There is no provider to place, so the footer, the root
 * layout and any tool can all reach it without a shared ancestor.
 *
 * @module core/screensaver/hooks/useScreensaver
 */
"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  getScreensaverServerSnapshot,
  getScreensaverSnapshot,
  startScreensaver,
  stopScreensaver,
  subscribeScreensaver,
  type ScreensaverSource,
} from "@/core/screensaver/lib/store";

export interface UseScreensaverResult {
  readonly isRunning: boolean;
  readonly source: ScreensaverSource | null;
  readonly inhibited: boolean;
  readonly start: (from?: ScreensaverSource) => void;
  readonly stop: () => void;
}

export function useScreensaver(): UseScreensaverResult {
  const snapshot = useSyncExternalStore(
    subscribeScreensaver,
    getScreensaverSnapshot,
    getScreensaverServerSnapshot,
  );

  const start = useCallback((from: ScreensaverSource = "manual") => startScreensaver(from), []);
  const stop = useCallback(() => stopScreensaver(), []);

  return {
    isRunning: snapshot.status === "running",
    source: snapshot.source,
    inhibited: snapshot.inhibited,
    start,
    stop,
  };
}
