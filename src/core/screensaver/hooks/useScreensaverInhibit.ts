/**
 * Hold the screensaver off while something is genuinely happening.
 *
 * Someone listening to a song or watching an emulator run is not idle in any
 * useful sense, but a mouse-based timer cannot tell the difference. Any tool
 * that keeps working without input calls this, and an automatic start is
 * blocked for as long as it does.
 *
 * A manual launch ignores inhibitors - the user asked for it.
 *
 * @module core/screensaver/hooks/useScreensaverInhibit
 */
"use client";

import { useEffect } from "react";
import { setScreensaverInhibited } from "@/core/screensaver/lib/store";

/**
 * @param key - Identifies the holder. Keyed rather than counted so that one
 *   subsystem finishing cannot release another's hold.
 * @param active - Whether this holder is currently blocking a start.
 */
export function useScreensaverInhibit(key: string, active: boolean): void {
  useEffect(() => {
    setScreensaverInhibited(key, active);
    // Releasing on unmount matters: a tool page navigated away from while
    // playing would otherwise hold the screensaver off for the whole session.
    return () => setScreensaverInhibited(key, false);
  }, [key, active]);
}
