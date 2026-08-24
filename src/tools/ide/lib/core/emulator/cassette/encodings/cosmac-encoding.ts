/**
 * RCA COSMAC VIP / ELF cassette encoding.
 *
 * Uses FSK with unusual (for the era) frequency assignments:
 *   "0" bit = 1 cycle at 2000 Hz (high frequency = space)
 *   "1" bit = 1 cycle at 800 Hz  (low frequency = mark)
 *
 * Serial framing per byte: 1 mark bit + 8 data bits + odd parity bit.
 * A 4-second header of mark tone (800 Hz) precedes data.
 *
 * Data rate: ~250 bit/s (limited by the slow 800 Hz mark frequency).
 *
 * Systems: RCA COSMAC VIP, COSMAC ELF, ELF II.
 * CPU clock: 1,760,000 Hz (typical for 1802 at 3.58 MHz crystal / 2).
 *
 * Note: The COSMAC 1802 uses a unique architecture and is not Z80-compatible,
 * but this encoding is included for cross-platform tape file support.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import {
  halfPeriodTStates,
  encodeFskBit,
  encodeFskCycles,
  parityBit,
  measureHalfCycles,
  classifyHalfCycles,
} from "./fsk-utils";

const MARK_FREQ = 800;    // Hz — "1" bit
const SPACE_FREQ = 2000;  // Hz — "0" bit
const HEADER_DURATION_S = 4;

/**
 * Encode raw bytes into COSMAC FSK transitions.
 */
export function cosmacEncode(data: Uint8Array, clockHz: number): Transition[] {
  const markHalf = halfPeriodTStates(clockHz, MARK_FREQ);
  const spaceHalf = halfPeriodTStates(clockHz, SPACE_FREQ);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  // Header: 4 seconds of mark tone (800 Hz)
  const headerCycles = Math.round(HEADER_DURATION_S * MARK_FREQ);
  ({ tState, level } = encodeFskCycles(transitions, tState, level, markHalf, headerCycles));

  // Data bytes
  for (let i = 0; i < data.length; i++) {
    const byte = data[i];

    // Start mark bit (1)
    ({ tState, level } = encodeFskBit(
      transitions, true, tState, level,
      spaceHalf, markHalf, 1, 1,
    ));

    // 8 data bits, MSB first
    for (let bit = 7; bit >= 0; bit--) {
      const b = ((byte >> bit) & 1) === 1;
      ({ tState, level } = encodeFskBit(
        transitions, b, tState, level,
        spaceHalf, markHalf, 1, 1,
      ));
    }

    // Odd parity bit
    const parity = parityBit(byte, "odd");
    ({ tState, level } = encodeFskBit(
      transitions, parity, tState, level,
      spaceHalf, markHalf, 1, 1,
    ));
  }

  // Short trailer
  ({ tState, level } = encodeFskCycles(transitions, tState, level, markHalf, 10));

  return transitions;
}

/**
 * Decode COSMAC FSK transitions back to raw bytes.
 */
export function cosmacDecode(transitions: Transition[], clockHz: number): Uint8Array {
  if (transitions.length < 4) return new Uint8Array(0);

  const markHalf = halfPeriodTStates(clockHz, MARK_FREQ);
  const spaceHalf = halfPeriodTStates(clockHz, SPACE_FREQ);
  const threshold = (markHalf + spaceHalf) / 2;

  // Measure and classify half-cycles
  const durations: number[] = [];
  for (let i = 0; i < transitions.length - 1; i++) {
    durations.push(transitions[i + 1].tState - transitions[i].tState);
  }
  const isShort = classifyHalfCycles(durations, threshold);

  // Pair half-cycles into bits (each bit = 2 half-cycles = 1 full cycle)
  // Short = "0" (2000 Hz), Long = "1" (800 Hz)
  const bits: boolean[] = [];
  for (let i = 0; i < isShort.length - 1; i += 2) {
    bits.push(!isShort[i]); // long = true = "1" (mark)
  }

  // Find end of header (transition from run of 1s to data)
  // Header is continuous "1" bits. Data starts with mark bit (1) + data bits.
  // Look for first "0" bit after a long run of "1"s
  let headerEnd = -1;
  let onesRun = 0;
  for (let j = 0; j < bits.length; j++) {
    if (bits[j]) {
      onesRun++;
    } else {
      if (onesRun > 50) { // Header should be hundreds of "1" bits
        headerEnd = j;
        break;
      }
      onesRun = 0;
    }
  }

  if (headerEnd < 0) return new Uint8Array(0);

  // Back up to the start mark bit before the first data byte
  // The last "1" before the first "0" is the start mark bit
  const dataStart = headerEnd - 1; // the mark bit is part of byte framing

  // Decode bytes: 1 mark bit + 8 data bits + 1 parity bit = 10 bits per byte
  const bytes: number[] = [];
  let i = dataStart;
  while (i + 10 <= bits.length) {
    // Skip mark bit (should be "1")
    if (!bits[i]) break; // no more valid framing
    i++;

    // 8 data bits, MSB first
    let byte = 0;
    for (let k = 0; k < 8; k++) {
      if (bits[i + k]) byte |= 1 << (7 - k);
    }
    i += 8;

    // Skip parity bit
    i++;

    bytes.push(byte);
  }

  return new Uint8Array(bytes);
}
