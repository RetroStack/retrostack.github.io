/**
 * The playback quality tier, remembered per browser.
 *
 * It is a property of the machine, not of the song: the same song on a fast
 * desktop and a phone wants different settings, and storing it in the song
 * would carry one machine's compromise to the other. Export always uses
 * `maximum` regardless, so files never inherit a playback compromise either.
 */

import type { QualityTier } from "@/core/lib/audio/dsp";
import { CHIPTUNE_STORAGE_KEY_QUALITY } from "@/tools/chiptune/lib/storage/keys";

export const QUALITY_TIERS: QualityTier[] = ["fast", "accurate", "maximum"];

export const DEFAULT_QUALITY: QualityTier = "accurate";

/** Always used for rendering files, whatever the playback setting says. */
export const EXPORT_QUALITY: QualityTier = "maximum";

export const QUALITY_LABELS: Record<QualityTier, string> = {
  fast: "Fast",
  accurate: "Accurate",
  maximum: "Maximum",
};

export const QUALITY_DESCRIPTIONS: Record<QualityTier, string> = {
  fast: "Lightest on the CPU. Some aliasing on high, fast parts.",
  accurate: "Full chip-rate emulation. The right choice on most machines.",
  maximum: "Longest filter. Used for exports whatever this is set to.",
};

function isQualityTier(value: unknown): value is QualityTier {
  return typeof value === "string" && (QUALITY_TIERS as string[]).includes(value);
}

function safeStorage(injected?: Storage): Storage | null {
  if (injected) return injected;
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readQualityPreference(storage?: Storage): QualityTier {
  const store = safeStorage(storage);
  if (!store) return DEFAULT_QUALITY;
  try {
    const stored = store.getItem(CHIPTUNE_STORAGE_KEY_QUALITY);
    return isQualityTier(stored) ? stored : DEFAULT_QUALITY;
  } catch {
    return DEFAULT_QUALITY;
  }
}

export function writeQualityPreference(tier: QualityTier, storage?: Storage): void {
  const store = safeStorage(storage);
  if (!store) return;
  try {
    store.setItem(CHIPTUNE_STORAGE_KEY_QUALITY, tier);
  } catch {
    // A full or disabled store is not worth failing playback over.
  }
}
