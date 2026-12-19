/**
 * The playback quality tier, remembered per browser.
 *
 * It is a property of the machine, not of the song: the same song on a fast
 * desktop and a phone wants different settings, and storing it in the song
 * would carry one machine's compromise to the other. Export always uses
 * `maximum` regardless, so files never inherit a playback compromise either.
 */

import type { QualityTier } from "@/core/lib/audio/dsp";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { CHIPTUNE_STORAGE_KEY_QUALITY } from "@/tools/chiptune/lib/storage/keys";

/** What the preference needs of a store. A `Storage` and the shared wrapper both fit. */
type QualityStorage = Pick<Storage, "getItem" | "setItem">;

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

/** The browser's storage through the shared wrapper, unless a test supplies one. */
function storeFor(injected?: QualityStorage): QualityStorage {
  return injected ?? createLocalStorageWrapper();
}

export function readQualityPreference(storage?: QualityStorage): QualityTier {
  try {
    const stored = storeFor(storage).getItem(CHIPTUNE_STORAGE_KEY_QUALITY);
    return isQualityTier(stored) ? stored : DEFAULT_QUALITY;
  } catch {
    return DEFAULT_QUALITY;
  }
}

export function writeQualityPreference(tier: QualityTier, storage?: QualityStorage): void {
  try {
    storeFor(storage).setItem(CHIPTUNE_STORAGE_KEY_QUALITY, tier);
  } catch {
    // A full or disabled store is not worth failing playback over.
  }
}
