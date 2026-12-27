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
  "cas-trs80":     "trs80-cas",
  "uef":           "bbc-micro",
  // csw, wav — user must select. ddp is no recording: see DATA_IMAGE_FORMATS.
};

/**
 * Formats whose file is the data itself and no recording of it: a Coleco
 * Adam data pack, which is the pack's 256 blocks of 1,024 bytes. The signal
 * the converter makes of one is its own, for the waveform and the audio it
 * saves, and no encoding reads it back; the bytes are the file.
 */
export const DATA_IMAGE_FORMATS: ReadonlySet<string> = new Set(["ddp"]);

/** Accepted file extensions for the file input */
/**
 * What the file picker offers, and what the drop zone says it takes.
 *
 * Exactly the extensions the registered formats declare. `.bin` used to be on
 * this list and no format claims it, so choosing one got as far as
 * "Unrecognized file format" — the tool advertised support it does not have.
 */
export const ACCEPTED_EXTENSIONS = ".tzx,.tap,.cas,.uef,.csw,.wav,.ddp,.svi";

/**
 * What the emulator's cassette deck offers: every tape the converter reads,
 * and a raw dump. The deck gives what is no container to the machine as raw
 * bytes, in the machine's own encoding, which is also how it reads the
 * TRS-80's own `.cas`.
 */
export const CASSETTE_DECK_EXTENSIONS = `${ACCEPTED_EXTENSIONS},.bin`;

/** The file formats the converter reads, as its format reference lists them. */
export const INPUT_FORMATS: readonly { format: string; extensions: string; systems: string }[] = [
  { format: "TZX", extensions: ".tzx", systems: "ZX Spectrum 48K/128K/+2/+3" },
  { format: "TAP (Spectrum)", extensions: ".tap", systems: "ZX Spectrum" },
  { format: "TAP (Commodore)", extensions: ".tap", systems: "C64, VIC-20, C16, Plus/4" },
  { format: "CAS (Atari/FUJI)", extensions: ".cas", systems: "Atari 400/800/XL/XE" },
  { format: "CAS (MSX/SVI)", extensions: ".cas, .svi", systems: "MSX, MSX2, SVI-318/328" },
  { format: "CAS (TRS-80)", extensions: ".cas", systems: "TRS-80 Model I, III and 4" },
  { format: "UEF", extensions: ".uef", systems: "BBC Micro, Acorn Electron" },
  { format: "CSW", extensions: ".csw", systems: "Cross-platform" },
  { format: "WAV", extensions: ".wav", systems: "Any (PCM audio)" },
  { format: "DDP", extensions: ".ddp", systems: "Coleco Adam" },
];

/** What the converter writes, as its Direct Conversion panel describes them. */
export const OUTPUT_FORMATS = {
  wav: "44.1 kHz, 16-bit PCM",
  csw: "RLE-compressed transitions",
  raw: "The decoded bytes: a .cas with its leader for a TRS-80 tape, a .bin for any other",
} as const;
