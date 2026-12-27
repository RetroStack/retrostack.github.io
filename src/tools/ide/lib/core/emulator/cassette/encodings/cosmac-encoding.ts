/**
 * RCA COSMAC VIP / ELF cassette encoding.
 *
 * Uses FSK with unusual (for the era) frequency assignments:
 *   "0" bit = 1 cycle at 2000 Hz (high frequency = space)
 *   "1" bit = 1 cycle at 800 Hz  (low frequency = mark)
 *
 * Serial framing per byte: 1 start bit, which is a 1, + 8 data bits + odd
 * parity bit. Four seconds of 0s (2000 Hz) precede the data, as the VIP's
 * manual has it (Appendix A): the first 1 there is, is the first byte's
 * start bit. The leader here used to be the 1's tone, and a start bit that
 * is a 1 cannot be told from it: a tape whose first byte was 80H or more
 * was read a bit late.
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
import { parityProblem, type CheckedDecode } from "./checked-decode";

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

  // Header: 4 seconds of 0s (2000 Hz)
  const headerCycles = Math.round(HEADER_DURATION_S * SPACE_FREQ);
  ({ tState, level } = encodeFskCycles(transitions, tState, level, spaceHalf, headerCycles));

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

  // Short trailer, of 0s: a 1 after the last byte would be a start bit.
  ({ tState, level } = encodeFskCycles(transitions, tState, level, spaceHalf, 10));

  return transitions;
}

/**
 * Decode COSMAC FSK transitions back to raw bytes.
 */
export function cosmacDecode(transitions: Transition[], clockHz: number): Uint8Array {
  return cosmacDecodeChecked(transitions, clockHz).bytes;
}

/** The same bytes, and how many of them fail the parity bit each is sent with. It was stepped over unread. */
export function cosmacDecodeChecked(transitions: Transition[], clockHz: number): CheckedDecode {
  const none: CheckedDecode = { bytes: new Uint8Array(0), problems: [] };
  if (transitions.length < 4) return none;

  const markHalf = halfPeriodTStates(clockHz, MARK_FREQ);
  const spaceHalf = halfPeriodTStates(clockHz, SPACE_FREQ);
  const threshold = (markHalf + spaceHalf) / 2;

  // Measure and classify half-cycles
  const isShort = classifyHalfCycles(measureHalfCycles(transitions), threshold);

  // Pair half-cycles into bits (each bit = 2 half-cycles = 1 full cycle)
  // Short = "0" (2000 Hz), Long = "1" (800 Hz)
  const bits: boolean[] = [];
  for (let i = 0; i < isShort.length - 1; i += 2) {
    bits.push(!isShort[i]); // long = true = "1" (mark)
  }

  // Find the end of the header: the first bit that is not the header's, after
  // a run of them too long to be data. A header of 0s ends at the first
  // byte's start bit. One of 1s is a tape this encoder wrote before: its
  // start bit is taken to be the last 1 before the first 0, which is right
  // for a first byte under 80H and was all that could be said of it.
  let dataStart = -1;
  let run = 1;
  for (let j = 1; j < bits.length; j++) {
    if (bits[j] === bits[j - 1]) {
      run++;
    } else if (run > 50) {
      dataStart = bits[j] ? j : j - 1;
      break;
    } else {
      run = 1;
    }
  }

  if (dataStart < 0) return none;

  // Decode bytes: 1 mark bit + 8 data bits + 1 parity bit = 10 bits per byte
  const bytes: number[] = [];
  const failed: number[] = [];
  let i = dataStart;
  while (i + 10 <= bits.length) {
    // Skip the start bit (should be "1")
    if (!bits[i]) break; // no more valid framing
    i++;

    // 8 data bits, MSB first
    let byte = 0;
    for (let k = 0; k < 8; k++) {
      if (bits[i + k]) byte |= 1 << (7 - k);
    }
    i += 8;

    // The parity bit: odd, as the encoder writes it.
    if (bits[i] !== parityBit(byte, "odd")) failed.push(bytes.length);
    i++;

    bytes.push(byte);
  }

  return { bytes: new Uint8Array(bytes), problems: parityProblem(failed, bytes.length) };
}
