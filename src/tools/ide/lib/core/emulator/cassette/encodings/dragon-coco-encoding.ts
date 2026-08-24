/**
 * Dragon 32/64 and Tandy Color Computer (CoCo) cassette encoding.
 *
 * Uses a KCS-style FSK scheme at 1500 baud:
 *   "0" = 1 cycle of 1200 Hz
 *   "1" = 2 cycles of 2400 Hz
 *
 * Systems: Dragon 32, Dragon 64, Tandy Color Computer (CoCo 1/2/3).
 *
 * These systems use the MC6847 VDG and share a common tape format.
 * Data is organized in blocks:
 *   - Leader block: 128 bytes of 0x55 (alternating bits)
 *   - Sync byte: 0x3C
 *   - Block type: 0x00 = filename, 0x01 = data, 0xFF = EOF
 *   - Block length (1 byte)
 *   - Block data
 *   - Checksum
 *
 * Serial framing: 1 start bit + 8 data bits + 1 stop bit, MSB first.
 *
 * Dragon CPU clock: 894,886 Hz (PAL) / 894,886 Hz.
 * CoCo CPU clock: 894,886 Hz (NTSC).
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { KcsParams } from "./kcs";
import { kcsEncode, kcsDecode } from "./kcs";

export const DRAGON_COCO_PARAMS: KcsParams = {
  baudRate: 1500,
  zeroFreqHz: 1200,
  oneFreqHz: 2400,
  zeroCyclesPerBit: 1,
  oneCyclesPerBit: 2,
  bitOrder: "msb",
  startBits: 1,
  stopBits: 1,
  parity: "none",
  leaderDurationMs: 5000,
};

export function dragonCocoEncode(data: Uint8Array, clockHz: number): Transition[] {
  return kcsEncode(data, clockHz, DRAGON_COCO_PARAMS);
}

export function dragonCocoDecode(transitions: Transition[], clockHz: number): Uint8Array {
  return kcsDecode(transitions, clockHz, DRAGON_COCO_PARAMS);
}
