/** Reference clock rates for each encoding's canonical system */
export const REFERENCE_CLOCKS: Record<string, { clockHz: number; system: string }> = {
  "trs80-cas":     { clockHz: 1_774_080, system: "TRS-80 Model 1" },
  "apple1-aci":    { clockHz: 1_022_727, system: "Apple 1" },
  "kcs":           { clockHz: 1_000_000, system: "KIM-1 / Altair" },
  "cuts":          { clockHz: 1_000_000, system: "SOL-20" },
  "bbc-micro":     { clockHz: 2_000_000, system: "BBC Micro" },
  "acorn-atom":    { clockHz: 1_000_000, system: "Acorn Atom" },
  "msx-1200":      { clockHz: 3_579_545, system: "MSX" },
  "msx-2400":      { clockHz: 3_579_545, system: "MSX (turbo)" },
  "basicode":      { clockHz: 1_000_000, system: "Cross-platform" },
  "dragon-coco":   { clockHz: 894_886,   system: "Dragon 32 / CoCo" },
  "zx-spectrum":   { clockHz: 3_500_000, system: "ZX Spectrum" },
  "c64":           { clockHz: 985_248,   system: "C64 (PAL)" },
  "atari":         { clockHz: 1_789_773, system: "Atari 800 (NTSC)" },
  "apple2":        { clockHz: 1_020_484, system: "Apple II" },
  "ti99":          { clockHz: 3_000_000, system: "TI-99/4A" },
  "cosmac":        { clockHz: 1_760_000, system: "COSMAC VIP" },
};

/** Default clock used for format parsing (Spectrum reference) */
export const DEFAULT_PARSE_CLOCK = 3_500_000;

/** Map from format ID → implied source encoding for Tier 2 */
export const FORMAT_TO_ENCODING: Record<string, string> = {
  "tzx":           "zx-spectrum",
  "tap-spectrum":  "zx-spectrum",
  "tap-commodore": "c64",
  "cas-atari":     "atari",
  "cas-msx":       "msx-1200",
  "uef":           "bbc-micro",
  // csw, wav, ddp — user must select
};

/** Accepted file extensions for the file input */
/**
 * What the file picker offers, and what the drop zone says it takes.
 *
 * Exactly the extensions the registered formats declare. `.bin` used to be on
 * this list and no format claims it, so choosing one got as far as
 * "Unrecognized file format" — the tool advertised support it does not have.
 */
export const ACCEPTED_EXTENSIONS = ".tzx,.tap,.cas,.uef,.csw,.wav,.ddp,.svi";
