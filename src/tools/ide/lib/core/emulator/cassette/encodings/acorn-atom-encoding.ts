/**
 * Acorn Atom cassette encoding.
 *
 * Uses the same KCS-style FSK as BBC Micro but at the original 300 baud rate:
 *   "0" = 4 cycles of 1200 Hz
 *   "1" = 8 cycles of 2400 Hz
 *
 * Systems: Acorn Atom.
 *
 * Serial framing: 1 start bit + 8 data bits + 1 stop bit, LSB first.
 * The Atom uses a block-based format:
 *   - 4-byte header (filename, load address, exec address, block length)
 *   - Up to 256-byte data blocks
 *   - CRC checksum per block
 *
 * Acorn Atom CPU clock: 1,000,000 Hz.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { KcsParams } from "./kcs";
import { kcsEncode, kcsDecode } from "./kcs";

export const ACORN_ATOM_PARAMS: KcsParams = {
  baudRate: 300,
  zeroFreqHz: 1200,
  oneFreqHz: 2400,
  zeroCyclesPerBit: 4,
  oneCyclesPerBit: 8,
  bitOrder: "lsb",
  startBits: 1,
  stopBits: 1,
  parity: "none",
  leaderDurationMs: 5000,
};

export function acornAtomEncode(data: Uint8Array, clockHz: number): Transition[] {
  return kcsEncode(data, clockHz, ACORN_ATOM_PARAMS);
}

export function acornAtomDecode(transitions: Transition[], clockHz: number): Uint8Array {
  return kcsDecode(transitions, clockHz, ACORN_ATOM_PARAMS);
}
