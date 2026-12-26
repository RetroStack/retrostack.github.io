/**
 * Screensaver preferences.
 *
 * There is no settings page on this site. Two of these a visitor sets from
 * the screensaver's own window: the drive's noise, and whether an idle page
 * starts it at all. The rest are escape hatches: a kill switch for the
 * end-to-end suite, and a way to shorten the timeout when testing without
 * waiting five minutes.
 *
 * @module core/screensaver/lib/settings
 */

import { IDLE_TIMEOUT_MS } from "@/core/screensaver/lib/constants";
import { CORE_STORAGE_KEY_SCREENSAVER } from "@/core/lib/storage/keys";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";

export interface ScreensaverSettings {
  /** Whether inactivity starts it automatically. */
  readonly enabled: boolean;
  /** Whether the drive is silent. */
  readonly muted: boolean;
  /** How long the page must go untouched first. */
  readonly timeoutMs: number;
  /** The drive letter shown in the title bar. */
  readonly driveLetter: string;
}

/** Shortest timeout that can be configured, so a typo cannot make it constant. */
const MIN_TIMEOUT_MS = 1000;

export const DEFAULT_SETTINGS: ScreensaverSettings = Object.freeze({
  enabled: true,
  muted: false,
  timeoutMs: IDLE_TIMEOUT_MS,
  driveLetter: "C",
});

/**
 * Whether this looks like an automated browser.
 *
 * Playwright's default test timeout is well below five minutes, so nothing in
 * the suite can trip the screensaver today. But one spec already runs for
 * five minutes, the visual baselines span six snapshot directories, and an
 * overlay appearing in a full-page screenshot would be a confusing failure a
 * long way from its cause. Defaulting off under automation is one line and
 * removes the whole category, without every spec having to remember a helper.
 */
function isAutomated(): boolean {
  return typeof navigator !== "undefined" && navigator.webdriver === true;
}

/**
 * The preferences that are stored, each only if it is usable. Storage that
 * throws, nothing stored and corrupt JSON are all no preferences: defaults are
 * a better outcome than a broken page.
 */
function readStored(storage?: IKeyValueStorage): Partial<ScreensaverSettings> {
  let record: Partial<Record<keyof ScreensaverSettings, unknown>>;
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(CORE_STORAGE_KEY_SCREENSAVER) ?? "null");
    if (typeof parsed !== "object" || parsed === null) return {};
    record = parsed;
  } catch {
    return {};
  }

  const { enabled, muted, timeoutMs, driveLetter } = record;
  return {
    ...(typeof enabled === "boolean" && { enabled }),
    ...(typeof muted === "boolean" && { muted }),
    ...(typeof timeoutMs === "number" && Number.isFinite(timeoutMs) && { timeoutMs: Math.max(MIN_TIMEOUT_MS, timeoutMs) }),
    ...(typeof driveLetter === "string" && driveLetter.length > 0 && { driveLetter: driveLetter.slice(0, 1).toUpperCase() }),
  };
}

/** What is stored over the defaults, where an automated browser's default is off. */
const overDefaults = (stored: Partial<ScreensaverSettings>): ScreensaverSettings => ({ ...DEFAULT_SETTINGS, enabled: !isAutomated(), ...stored });

/** Read preferences, falling back to defaults on anything unusable. */
export function readSettings(storage?: IKeyValueStorage): ScreensaverSettings {
  return overDefaults(readStored(storage));
}

/** Persist preferences, those given and no others. Writes are not swallowed - a failure should surface. */
export function writeSettings(settings: Partial<ScreensaverSettings>, storage?: IKeyValueStorage): void {
  storage?.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify(settings));
}

/** The preferences as React reads them. */
export interface ScreensaverSettingsSnapshot {
  readonly settings: ScreensaverSettings;
  /**
   * Whether the visitor turned the automatic start off. Not the same as its
   * being off: an automated browser has it off with nothing chosen.
   */
  readonly turnedOff: boolean;
}

let snapshots = new WeakMap<IKeyValueStorage, ScreensaverSettingsSnapshot>();
const listeners = new Set<() => void>();

/**
 * The preferences as last read: one object until they change, which
 * `useSyncExternalStore` needs, and one read of storage where a read a render
 * would be a localStorage hit on every commit.
 */
export function getSettingsSnapshot(storage: IKeyValueStorage): ScreensaverSettingsSnapshot {
  let snapshot = snapshots.get(storage);
  if (!snapshot) {
    const stored = readStored(storage);
    snapshot = { settings: overDefaults(stored), turnedOff: stored.enabled === false };
    snapshots.set(storage, snapshot);
  }
  return snapshot;
}

/** Hear of every change: one made here, and one another tab made to the same storage. */
export function subscribeSettings(storage: IKeyValueStorage, listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== CORE_STORAGE_KEY_SCREENSAVER) return;
    snapshots.delete(storage);
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Change some preferences and leave the rest as they are stored. Only what
 * was chosen is written: a default written down beside it would outlive a
 * change to the default, and "off for an automated browser" would become the
 * visitor's choice.
 */
export function updateSettings(patch: Partial<ScreensaverSettings>, storage: IKeyValueStorage): void {
  writeSettings({ ...readStored(storage), ...patch }, storage);
  snapshots.delete(storage);
  for (const listener of listeners) listener();
}

/** Forget what was read, as a page that has just loaded has. Tests clear storage behind the snapshots' back. */
export function resetSettingsSnapshotsForTests(): void {
  snapshots = new WeakMap();
}
