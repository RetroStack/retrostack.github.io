/**
 * Screensaver preferences, read once per mount.
 *
 * Storage is injectable for tests, following the convention every other
 * preference hook in `src/core/hooks` uses.
 *
 * @module core/screensaver/hooks/useScreensaverSettings
 */
"use client";

import { useMemo } from "react";
import { createLocalStorageWrapper, type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { DEFAULT_SETTINGS, readSettings, type ScreensaverSettings } from "@/core/screensaver/lib/settings";

const defaultStorage = createLocalStorageWrapper();

export function useScreensaverSettings(options?: { storage?: IKeyValueStorage }): ScreensaverSettings {
  const storage = options?.storage ?? defaultStorage;
  // Read once: these are escape hatches, not something that changes while
  // someone is looking at the page, and re-reading per render would mean a
  // localStorage hit on every commit.
  return useMemo(() => readSettings(storage), [storage]);
}

export { DEFAULT_SETTINGS };
export type { ScreensaverSettings };
