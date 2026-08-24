/**
 * Apple II cassette encoding.
 *
 * Uses FSK similar to Apple 1 ACI but with differences in header and checksums:
 *   "0" bit = 1 cycle at ~2000 Hz (short period)
 *   "1" bit = 1 cycle at ~1000 Hz (long period)
 *
 * Tape format:
 *   - Header: ~4 seconds at ~770 Hz (sync tone)
 *   - Sync byte: 0x16 (marks transition from header to data)
 *   - Data bytes: 8 bits each, MSB first
 *   - Checksum: XOR of all data bytes (8-bit)
 *
 * Systems: Apple II, II+, IIe, IIc.
 *
 * Apple II CPU clock: 1,020,484 Hz (≈1.02 MHz).
 *
 * The Apple II Monitor ROM tape routines (WRITE/READ at $FECD/$FEFD)
 * use cycle counting for timing. The encoding is derived from those
 * firmware delay loops.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import {
  halfPeriodTStates,
  encodeFskCycles,
  encodeFskBit,
  measureHalfCycles,
  classifyHalfCycles,
  bitsToBytes,
  findSyncPattern,
} from "./fsk-utils";

const REF_CLOCK = 1020484;
const HEADER_FREQ = 770;
const ZERO_FREQ = 2000;
const ONE_FREQ = 1000;
const SYNC_BYTE = 0x16;

/**
 * Encode raw bytes into Apple II FSK transitions.
 */
export function apple2Encode(data: Uint8Array, clockHz: number): Transition[] {
  const scale = clockHz / REF_CLOCK;
  const headerHalf = halfPeriodTStates(clockHz, HEADER_FREQ);
  const zeroHalf = halfPeriodTStates(clockHz, ZERO_FREQ);
  const oneHalf = halfPeriodTStates(clockHz, ONE_FREQ);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  // Header: ~4 seconds at 770 Hz (approximately 3080 cycles)
  const headerCycles = Math.round(4 * HEADER_FREQ);
  ({ tState, level } = encodeFskCycles(transitions, tState, level, headerHalf, headerCycles));

  // Sync byte: 0x16 (MSB first)
  for (let bit = 7; bit >= 0; bit--) {
    const b = ((SYNC_BYTE >> bit) & 1) === 1;
    ({ tState, level } = encodeFskBit(
      transitions, b, tState, level,
      zeroHalf, oneHalf, 1, 1,
    ));
  }

  // Data bytes (MSB first)
  let checksum = 0;
  for (let i = 0; i < data.length; i++) {
    const byte = data[i];
    checksum ^= byte;
    for (let bit = 7; bit >= 0; bit--) {
      const b = ((byte >> bit) & 1) === 1;
      ({ tState, level } = encodeFskBit(
        transitions, b, tState, level,
        zeroHalf, oneHalf, 1, 1,
      ));
    }
  }

  // Checksum byte
  for (let bit = 7; bit >= 0; bit--) {
    const b = ((checksum >> bit) & 1) === 1;
    ({ tState, level } = encodeFskBit(
      transitions, b, tState, level,
      zeroHalf, oneHalf, 1, 1,
    ));
  }

  // Trailing transition so the final half-cycle is bounded. measureHalfCycles derives
  // durations from consecutive transitions, so the last one has nothing to measure
  // against: without this the closing bit is lost, which cost a whole byte — and since
  // the decoder then strips a checksum, the caller lost the last byte of real data.
  // Real tapes carry a trailing tone here anyway.
  ({ tState, level } = encodeFskCycles(transitions, tState, level, headerHalf, 4));

  return transitions;
}

/**
 * Decode Apple II FSK transitions back to raw bytes.
 */
export function apple2Decode(transitions: Transition[], clockHz: number): Uint8Array {
  if (transitions.length < 4) return new Uint8Array(0);

  const zeroHalf = halfPeriodTStates(clockHz, ZERO_FREQ);
  const oneHalf = halfPeriodTStates(clockHz, ONE_FREQ);
  const threshold = (zeroHalf + oneHalf) / 2;

  // Measure half-cycles
  const durations = measureHalfCycles(transitions);
  const isShort = classifyHalfCycles(durations, threshold);

  // Each bit = 2 half-cycles (1 full cycle). Pair them into bits.
  // Short half-cycles → "0" bit (high frequency = 2000 Hz)
  // Long half-cycles → "1" bit (low frequency = 1000 Hz)
  const bits: boolean[] = [];
  for (let i = 0; i < isShort.length - 1; i += 2) {
    bits.push(!isShort[i]); // long = true = "1", short = false = "0"
  }

  // Find sync byte 0x16 = 00010110
  const syncPattern = [false, false, false, true, false, true, true, false];
  const dataStart = findSyncPattern(bits, syncPattern);
  if (dataStart < 0) return new Uint8Array(0);

  // Assemble remaining bits into bytes (MSB first), excluding checksum
  const allBytes = bitsToBytes(bits, dataStart, "msb");
  if (allBytes.length <= 1) return new Uint8Array(0);

  // Last byte is checksum — return data without it
  return allBytes.slice(0, allBytes.length - 1);
}
