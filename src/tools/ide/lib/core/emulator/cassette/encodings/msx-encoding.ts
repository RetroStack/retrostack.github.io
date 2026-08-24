/**
 * MSX cassette encoding.
 *
 * KCS variant with two speed modes:
 *   1200 baud: "0" = 1 cycle of 1200 Hz, "1" = 2 cycles of 2400 Hz
 *   2400 baud: "0" = 1 cycle of 2400 Hz, "1" = 2 cycles of 4800 Hz
 *
 * Systems: MSX, MSX2, MSX2+, MSX turboR, Spectravideo SVI-318/328.
 *
 * Serial framing: 1 start bit + 8 data bits + 2 stop bits, LSB first.
 *
 * MSX Z80 clock: 3,579,545 Hz (NTSC) / 3,546,893 Hz (PAL).
 *
 * Leader tones are generated separately by the CAS format parser;
 * this encoding handles the raw byte-to-transition conversion.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { KcsParams } from "./kcs";
import { kcsEncode, kcsDecode } from "./kcs";

/** MSX standard 1200 baud parameters */
export const MSX_1200_PARAMS: KcsParams = {
  baudRate: 1200,
  zeroFreqHz: 1200,
  oneFreqHz: 2400,
  zeroCyclesPerBit: 1,
  oneCyclesPerBit: 2,
  bitOrder: "lsb",
  startBits: 1,
  stopBits: 2,
  parity: "none",
  leaderDurationMs: 4000,
};

/** MSX fast 2400 baud parameters */
export const MSX_2400_PARAMS: KcsParams = {
  baudRate: 2400,
  zeroFreqHz: 2400,
  oneFreqHz: 4800,
  zeroCyclesPerBit: 1,
  oneCyclesPerBit: 2,
  bitOrder: "lsb",
  startBits: 1,
  stopBits: 2,
  parity: "none",
  leaderDurationMs: 4000,
};

export function msxEncode(
  data: Uint8Array,
  clockHz: number,
  fast = false,
): Transition[] {
  return kcsEncode(data, clockHz, fast ? MSX_2400_PARAMS : MSX_1200_PARAMS);
}

export function msxDecode(
  transitions: Transition[],
  clockHz: number,
  fast = false,
): Uint8Array {
  return kcsDecode(transitions, clockHz, fast ? MSX_2400_PARAMS : MSX_1200_PARAMS);
}
