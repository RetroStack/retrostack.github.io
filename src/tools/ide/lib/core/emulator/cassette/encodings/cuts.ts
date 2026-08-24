/**
 * CUTS (Computer Using Tape Standard) — Processor Technology encoding.
 *
 * A high-speed variant of KCS running at 1200 baud instead of 300.
 * Uses the same 1200/2400 Hz frequencies but with fewer cycles per bit:
 *   "0" = 1 cycle of 1200 Hz
 *   "1" = 2 cycles of 2400 Hz
 *
 * Systems: Processor Technology SOL-20 (high-speed mode), other S-100 systems.
 *
 * Serial framing: 1 start bit + 8 data bits + 2 stop bits, LSB first.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { KcsParams } from "./kcs";
import { kcsEncode, kcsDecode } from "./kcs";

export const CUTS_PARAMS: KcsParams = {
  baudRate: 1200,
  zeroFreqHz: 1200,
  oneFreqHz: 2400,
  zeroCyclesPerBit: 1,
  oneCyclesPerBit: 2,
  bitOrder: "lsb",
  startBits: 1,
  stopBits: 2,
  parity: "none",
  leaderDurationMs: 5000,
};

export function cutsEncode(data: Uint8Array, clockHz: number): Transition[] {
  return kcsEncode(data, clockHz, CUTS_PARAMS);
}

export function cutsDecode(transitions: Transition[], clockHz: number): Uint8Array {
  return kcsDecode(transitions, clockHz, CUTS_PARAMS);
}
