/**
 * BASICODE cassette encoding.
 *
 * A cross-platform standard for distributing BASIC programs via radio
 * broadcast and cassette tape. Uses a 1200-baud KCS-compatible FSK scheme:
 *   "0" = 1 cycle of 1200 Hz
 *   "1" = 2 cycles of 2400 Hz
 *
 * Systems: Multi-system — used across ZX Spectrum, BBC Micro, MSX, C64,
 *          Acorn, Amstrad CPC, and others. Originated in the Netherlands
 *          for NOS radio broadcast distribution.
 *
 * Serial framing: 1 start bit + 8 data bits + 2 stop bits, LSB first.
 *
 * BASICODE adds a header/footer structure:
 *   - 5-second leader tone (2400 Hz continuous "1" bits)
 *   - STX byte (0x02) marks start of data
 *   - ASCII text data (BASICODE-encoded BASIC program)
 *   - ETX byte (0x03) marks end of data
 *   - Checksum byte (XOR of all bytes including STX/ETX)
 *   - 5-second trailer tone
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { KcsParams } from "./kcs";
import { kcsEncode, kcsDecode } from "./kcs";

export const BASICODE_PARAMS: KcsParams = {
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

export function basicodeEncode(data: Uint8Array, clockHz: number): Transition[] {
  // Wrap data in BASICODE framing: STX + data + ETX + checksum
  const framed = new Uint8Array(data.length + 3);
  framed[0] = 0x02; // STX
  framed.set(data, 1);
  framed[data.length + 1] = 0x03; // ETX

  // Checksum: XOR of all bytes including STX and ETX
  let checksum = 0;
  for (let i = 0; i <= data.length + 1; i++) {
    checksum ^= framed[i];
  }
  framed[data.length + 2] = checksum;

  return kcsEncode(framed, clockHz, BASICODE_PARAMS);
}

export function basicodeDecode(transitions: Transition[], clockHz: number): Uint8Array {
  const framed = kcsDecode(transitions, clockHz, BASICODE_PARAMS);
  if (framed.length < 3) return new Uint8Array(0);

  // Find STX (0x02) and ETX (0x03) boundaries
  let stxIdx = -1;
  for (let i = 0; i < framed.length; i++) {
    if (framed[i] === 0x02) { stxIdx = i; break; }
  }
  if (stxIdx < 0) return framed; // No framing found, return raw

  let etxIdx = -1;
  for (let i = stxIdx + 1; i < framed.length; i++) {
    if (framed[i] === 0x03) { etxIdx = i; break; }
  }
  if (etxIdx < 0) return framed.slice(stxIdx + 1); // No ETX, return after STX

  // Extract data between STX and ETX
  return framed.slice(stxIdx + 1, etxIdx);
}
