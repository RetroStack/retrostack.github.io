/**
 * Screensaver preferences, and the way to change them.
 *
 * Read once and then followed: a choice made in the screensaver's window
 * reaches the idle timer and the footer in the same breath, and one made in
 * another tab arrives with its storage event. Storage is injectable for
 * tests, following the convention every other preference hook in
 * `src/core/hooks` uses.
 *
 * @module core/screensaver/hooks/useScreensaverSettings
 */
"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createLocalStorageWrapper, type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import {
  DEFAULT_SETTINGS,
  getSettingsSnapshot,
  subscribeSettings,
  updateSettings,
  type ScreensaverSettings,
  type ScreensaverSettingsSnapshot,
} from "@/core/screensaver/lib/settings";

const defaultStorage = createLocalStorageWrapper();

/** The page as built has no storage to read: the defaults, with nothing chosen. */
const SERVER_SNAPSHOT: ScreensaverSettingsSnapshot = Object.freeze({ settings: DEFAULT_SETTINGS, turnedOff: false });
const getServerSnapshot = () => SERVER_SNAPSHOT;

export interface UseScreensaverSettingsResult extends ScreensaverSettingsSnapshot {
  /** Store a choice. Every reader of the settings follows it. */
  readonly update: (patch: Partial<ScreensaverSettings>) => void;
}

export function useScreensaverSettings(options?: { storage?: IKeyValueStorage }): UseScreensaverSettingsResult {
  const storage = options?.storage ?? defaultStorage;
  const subscribe = useCallback((listener: () => void) => subscribeSettings(storage, listener), [storage]);
  const getSnapshot = useCallback(() => getSettingsSnapshot(storage), [storage]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const update = useCallback((patch: Partial<ScreensaverSettings>) => updateSettings(patch, storage), [storage]);

  return { ...snapshot, update };
}

export { DEFAULT_SETTINGS };
export type { ScreensaverSettings };
