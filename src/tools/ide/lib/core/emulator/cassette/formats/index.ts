/**
 * Barrel export and registration for all cassette tape file format parsers.
 *
 * Format summary (9 total):
 *
 * System-specific container formats:
 *   - TZX — ZX Spectrum (block-based, pre-timed pulses, ~30 block types)
 *   - TAP (Spectrum) — ZX Spectrum (simple block sequence, ROM timing)
 *   - TAP (Commodore) — C64/VIC-20 (raw pulse durations from datasette)
 *   - CAS (Atari/FUJI) — Atari 8-bit (chunk-based, FSK + PWM turbo support)
 *   - CAS (MSX/SVI) — MSX, Spectravideo (in-stream leader patterns)
 *   - UEF — BBC Micro, Acorn Electron (chunk-based, optional gzip)
 *   - DDP — Coleco Adam (block-structured digital tape, 256×1024 bytes)
 *
 * Cross-platform formats:
 *   - CSW — Compressed Square Wave (RLE-compressed transitions)
 *   - WAV — PCM audio (zero-crossing detection / square wave synthesis)
 */

import { cassetteFormatRegistry } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { tzxFormat } from "./tzx";
import { tapSpectrumFormat } from "./tap-spectrum";
import { tapCommodoreFormat } from "./tap-commodore";
import { casAtariFormat } from "./cas-atari";
import { casMsxFormat } from "./cas-msx";
import { uefFormat } from "./uef";
import { cswFormat } from "./csw";
import { wavFormat } from "./wav";
import { ddpFormat } from "./ddp";

// Re-export all format objects
export { tzxFormat } from "./tzx";
export { tapSpectrumFormat } from "./tap-spectrum";
export { tapCommodoreFormat } from "./tap-commodore";
export { casAtariFormat } from "./cas-atari";
export { casMsxFormat } from "./cas-msx";
export { uefFormat } from "./uef";
export { cswFormat } from "./csw";
export { wavFormat } from "./wav";
export { ddpFormat } from "./ddp";

/** Register all cassette file format parsers with the global registry. */
export function registerAllCassetteFormats(): void {
  cassetteFormatRegistry.register(tzxFormat);
  cassetteFormatRegistry.register(tapSpectrumFormat);
  cassetteFormatRegistry.register(tapCommodoreFormat);
  cassetteFormatRegistry.register(casAtariFormat);
  cassetteFormatRegistry.register(casMsxFormat);
  cassetteFormatRegistry.register(uefFormat);
  cassetteFormatRegistry.register(cswFormat);
  cassetteFormatRegistry.register(wavFormat);
  cassetteFormatRegistry.register(ddpFormat);
}
