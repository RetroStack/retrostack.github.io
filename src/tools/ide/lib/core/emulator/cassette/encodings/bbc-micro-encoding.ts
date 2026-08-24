/**
 * BBC Micro / Acorn Electron cassette encoding.
 *
 * Uses a KCS-style FSK scheme at 1200 baud:
 *   "0" = 1 cycle of 1200 Hz
 *   "1" = 2 cycles of 2400 Hz
 *
 * Systems: BBC Micro Model A/B, Acorn Electron, BBC Master (tape mode).
 *
 * Serial framing: 1 start bit + 8 data bits + 1 stop bit, LSB first.
 * Data is organized in 256-byte blocks with CRC-16 checksums,
 * but the encoding itself handles raw byte streams.
 *
 * BBC Micro CPU clock: 2,000,000 Hz.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { KcsParams } from "./kcs";
import { kcsEncode, kcsDecode } from "./kcs";

export const BBC_MICRO_PARAMS: KcsParams = {
  baudRate: 1200,
  zeroFreqHz: 1200,
  oneFreqHz: 2400,
  zeroCyclesPerBit: 1,
  oneCyclesPerBit: 2,
  bitOrder: "lsb",
  startBits: 1,
  stopBits: 1,
  parity: "none",
  leaderDurationMs: 5000,
};

export function bbcMicroEncode(data: Uint8Array, clockHz: number): Transition[] {
  return kcsEncode(data, clockHz, BBC_MICRO_PARAMS);
}

export function bbcMicroDecode(transitions: Transition[], clockHz: number): Uint8Array {
  return kcsDecode(transitions, clockHz, BBC_MICRO_PARAMS);
}
