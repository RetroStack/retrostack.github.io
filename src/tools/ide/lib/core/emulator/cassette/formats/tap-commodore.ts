/**
 * TAP file format parser — Commodore 64/VIC-20/C16 tape images.
 *
 * Commodore TAP files store raw pulse timing data from the datasette.
 * Each byte (or extended entry) represents the duration of one pulse: the
 * time from one falling edge of the read line to the next, which is a whole
 * cycle and so two transitions here. Read as one transition each, every
 * pulse came out twice as long as it is and no tape decoded.
 *
 * Header (20 bytes):
 *   0x00: "C64-TAPE-RAW" signature (12 bytes)
 *   0x0C: TAP version (0 or 1)
 *   0x0D: Computer type (0=C64, 1=VIC-20, 2=C16/Plus4)
 *   0x0E: Video standard (0=PAL, 1=NTSC)
 *   0x0F: Reserved (0x00)
 *   0x10: Data size in bytes (4 bytes, little-endian)
 *
 * Pulse data:
 *   Version 0: each byte = pulse duration × 8 CPU cycles; 0x00 = overflow (~2048 cycles)
 *   Version 1: 0x00 followed by 3 bytes (LE) = exact cycle count
 *
 * Systems: Commodore PET, VIC-20, C64, C128, C16, Plus/4.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { encodeCycle } from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";

import { readU16, readU32 } from "./bytes";
const C64_TAP_SIGNATURE = [0x43, 0x36, 0x34, 0x2d, 0x54, 0x41, 0x50, 0x45, 0x2d, 0x52, 0x41, 0x57]; // "C64-TAPE-RAW"

/** Machine cycle rates by computer type and video standard */
const CYCLE_RATES: Record<string, number> = {
  "0-0": 985248,    // C64 PAL
  "0-1": 1022727,   // C64 NTSC
  "1-0": 1108405,   // VIC-20 PAL
  "1-1": 1022727,   // VIC-20 NTSC
  "2-0": 886724,    // C16/Plus4 PAL
  "2-1": 894886,    // C16/Plus4 NTSC
};

function readU24(data: Uint8Array, offset: number): number {
  return data[offset] | (data[offset + 1] << 8) | (data[offset + 2] << 16);
}

function tapC64ToTransitions(data: Uint8Array, clockHz: number): Transition[] {
  if (data.length < 20) return [];

  const version = data[0x0c];
  const computerType = data[0x0d];
  const videoStandard = data[0x0e];
  const dataSize = readU32(data, 0x10);
  const machineCycles = CYCLE_RATES[`${computerType}-${videoStandard}`] ?? 985248;

  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  let offset = 20; // Skip header
  const endOffset = Math.min(offset + dataSize, data.length);

  while (offset < endOffset) {
    let pulseCycles: number;

    if (data[offset] !== 0) {
      // Normal pulse: duration = value × 8 machine cycles
      pulseCycles = data[offset] * 8;
      offset++;
    } else if (version >= 1 && offset + 3 < endOffset) {
      // Version 1 overflow: exact 24-bit cycle count
      pulseCycles = readU24(data, offset + 1);
      offset += 4;
    } else {
      // Version 0 overflow: treat as ~2048 cycles
      pulseCycles = 256 * 8;
      offset++;
    }

    // Scale from machine cycles to emulator T-states
    const duration = Math.round(pulseCycles * (clockHz / machineCycles));
    ({ tState, level } = encodeCycle(transitions, tState, level, duration));
  }

  return transitions;
}

/** Detect Commodore TAP by signature */
function detectTapC64(data: Uint8Array): boolean {
  if (data.length < 20) return false;
  for (let i = 0; i < C64_TAP_SIGNATURE.length; i++) {
    if (data[i] !== C64_TAP_SIGNATURE[i]) return false;
  }
  return true;
}

export const tapCommodoreFormat: CassetteFormat = {
  id: "tap-commodore",
  name: "TAP (Commodore)",
  extensions: [".tap"],
  priority: 80, // Higher than Spectrum TAP (has magic bytes for reliable detection)
  detect: detectTapC64,
  toTransitions: tapC64ToTransitions,
};
