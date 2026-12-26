/**
 * A track's chip settings, as they are changed.
 *
 * A change is held to what a song that is opened is held to: the reader in
 * `validate.ts` is the one place that says what a chip's settings may be.
 *
 * @module tools/chiptune/lib/model/chipConfig
 */

import { AY_CLOCKS } from "@/tools/chiptune/lib/audio/chips/ay";
import { SID_CLOCKS } from "@/tools/chiptune/lib/audio/chips/sid";
import { readChipConfig } from "@/tools/chiptune/lib/model/validate";
import type { AyConfig, ChipConfig, ChipKind, SidConfig, SidFilterConfig } from "@/tools/chiptune/lib/types";

/** What may be changed of a chip: any of its settings, and any part of a SID's filter. */
export interface ChipConfigChanges {
  clockHz?: number;
  variant?: AyConfig["variant"];
  stereoMode?: AyConfig["stereoMode"];
  model?: SidConfig["model"];
  filterCharacter?: SidConfig["filterCharacter"];
  filter?: Partial<SidFilterConfig>;
  volume?: number;
}

const AY_SETTINGS = ["variant", "stereoMode"] as const;
const SID_SETTINGS = ["model", "filterCharacter", "filter", "volume"] as const;

/** The clock of each machine the chip was in. */
export const CHIP_CLOCKS: Record<ChipKind, readonly { label: string; hz: number }[]> = {
  ay: [
    { label: "ZX Spectrum", hz: AY_CLOCKS.zxSpectrum },
    { label: "Amstrad CPC", hz: AY_CLOCKS.amstradCpc },
    { label: "MSX", hz: AY_CLOCKS.msx },
    { label: "Atari ST", hz: AY_CLOCKS.atariSt },
  ],
  sid: [
    { label: "PAL C64", hz: SID_CLOCKS.pal },
    { label: "NTSC C64", hz: SID_CLOCKS.ntsc },
  ],
};

/** A clock in megahertz, to the hertz and no longer than it needs to be: 2, 1.7734, 0.985248. */
export function formatMegahertz(hz: number): string {
  return String(Number((hz / 1_000_000).toFixed(6)));
}

/** What is left of an object once the keys that hold nothing are gone: a key given as undefined changes nothing. */
function given<T extends object>(value: T | undefined): Partial<T> {
  return Object.fromEntries(Object.entries(value ?? {}).filter(([, entry]) => entry !== undefined)) as Partial<T>;
}

/** Whether the changes change anything: an empty set, or a filter with nothing in it, does not. */
export function hasChipSettings(changes: ChipConfigChanges): boolean {
  const { filter, ...rest } = given(changes);
  return Object.keys(rest).length > 0 || Object.keys(given(filter)).length > 0;
}

/** The settings among the changes that the other chip has and this one does not. */
export function chipSettingsOfOtherChip(chip: ChipKind, changes: ChipConfigChanges): string[] {
  const others: readonly (keyof ChipConfigChanges)[] = chip === "ay" ? SID_SETTINGS : AY_SETTINGS;
  return others.filter((setting) => changes[setting] !== undefined);
}

/**
 * The chip's settings with the changes made, each number held to what its
 * register can hold. A setting of the other chip is not taken.
 */
export function chipConfigWith(config: ChipConfig, changes: ChipConfigChanges): ChipConfig {
  const merged = { ...config, ...given(changes), kind: config.kind };
  return readChipConfig(config.kind === "sid" ? { ...merged, filter: { ...config.filter, ...given(changes.filter) } } : merged, config.kind);
}
