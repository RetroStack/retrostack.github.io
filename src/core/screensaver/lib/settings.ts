/**
 * Screensaver preferences.
 *
 * There is no settings page on this site, so these exist mainly as escape
 * hatches rather than as something a visitor will ever open: a kill switch
 * for the end-to-end suite, and a way to shorten the timeout when testing
 * without waiting five minutes.
 *
 * @module core/screensaver/lib/settings
 */

import { IDLE_TIMEOUT_MS } from "@/core/screensaver/lib/constants";
import { CORE_STORAGE_KEY_SCREENSAVER } from "@/core/lib/storage/keys";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";

export interface ScreensaverSettings {
  /** Whether inactivity starts it automatically. */
  readonly enabled: boolean;
  /** How long the page must go untouched first. */
  readonly timeoutMs: number;
  /** The drive letter shown in the title bar. */
  readonly driveLetter: string;
}

/** Shortest timeout that can be configured, so a typo cannot make it constant. */
const MIN_TIMEOUT_MS = 1000;

export const DEFAULT_SETTINGS: ScreensaverSettings = Object.freeze({
  enabled: true,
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

/** Read preferences, falling back to defaults on anything unusable. */
export function readSettings(storage?: IKeyValueStorage): ScreensaverSettings {
  const base: ScreensaverSettings = { ...DEFAULT_SETTINGS, enabled: !isAutomated() };

  let raw: string | null = null;
  try {
    raw = storage?.getItem(CORE_STORAGE_KEY_SCREENSAVER) ?? null;
  } catch {
    return base;
  }
  if (!raw) return base;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return base;
    const record = parsed as Partial<Record<keyof ScreensaverSettings, unknown>>;

    return {
      enabled: typeof record.enabled === "boolean" ? record.enabled : base.enabled,
      timeoutMs:
        typeof record.timeoutMs === "number" && Number.isFinite(record.timeoutMs)
          ? Math.max(MIN_TIMEOUT_MS, record.timeoutMs)
          : base.timeoutMs,
      driveLetter:
        typeof record.driveLetter === "string" && record.driveLetter.length > 0
          ? record.driveLetter.slice(0, 1).toUpperCase()
          : base.driveLetter,
    };
  } catch {
    // Corrupt JSON. Defaults are a better outcome than a broken page.
    return base;
  }
}

/** Persist preferences. Writes are not swallowed - a failure should surface. */
export function writeSettings(settings: ScreensaverSettings, storage?: IKeyValueStorage): void {
  storage?.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify(settings));
}
