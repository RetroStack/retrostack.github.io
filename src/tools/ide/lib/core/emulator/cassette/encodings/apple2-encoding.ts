/**
 * Apple II cassette encoding, as the Monitor ROM writes and reads it (WRITE
 * at $FECD, READ at $FEFD, HEADR at $FCC9).
 *
 *   "0" bit = 1 cycle at ~2000 Hz (two half cycles of ~250 µs)
 *   "1" bit = 1 cycle at ~1000 Hz (two half cycles of ~500 µs)
 *
 * Tape format:
 *   - Header: a tone of ~770 Hz (half cycles of ~650 µs). WRITE makes about
 *     ten seconds of it; four are written here, which is past the 3.6 READ
 *     waits out before it looks for the sync bit.
 *   - Sync bit: one half cycle of ~200 µs and one of ~250 µs
 *   - Data bytes: 8 bits each, MSB first
 *   - Checksum: FFH exclusive-ored with every data byte
 *
 * There is no sync byte. READ loads 16H before it calls HEADR, and that is
 * the count of its wait: a byte of 16H written after the header, as it was
 * here, put a real machine seven bits out for the whole tape.
 *
 * Systems: Apple II, II+, IIe, IIc.
 *
 * Apple II CPU clock: 1,020,484 Hz (≈1.02 MHz).
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import {
  halfPeriodTStates,
  encodeFskCycles,
  encodeFskBit,
  measureHalfCycles,
  bitsToBytes,
} from "./fsk-utils";
import { checksumProblem, type CheckedDecode } from "./checked-decode";

const HEADER_FREQ = 770;
const ZERO_FREQ = 2000;
const ONE_FREQ = 1000;
/** The first half cycle of the sync bit: 200 µs, half a cycle of this. */
const SYNC_FREQ = 2500;
/** What the checksum starts from: HEADR leaves it in A. */
const CHECKSUM_SEED = 0xff;
/** How many of the header's half cycles in a row are a header: a run of 1s in the data is two for each. */
const HEADER_RUN = 64;

/**
 * Encode raw bytes into Apple II FSK transitions.
 */
export function apple2Encode(data: Uint8Array, clockHz: number): Transition[] {
  const headerHalf = halfPeriodTStates(clockHz, HEADER_FREQ);
  const zeroHalf = halfPeriodTStates(clockHz, ZERO_FREQ);
  const oneHalf = halfPeriodTStates(clockHz, ONE_FREQ);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  // Header: ~4 seconds at 770 Hz (approximately 3080 cycles)
  const headerCycles = Math.round(4 * HEADER_FREQ);
  ({ tState, level } = encodeFskCycles(transitions, tState, level, headerHalf, headerCycles));

  // Sync bit: one short half cycle, and one of a 0's.
  for (const half of [halfPeriodTStates(clockHz, SYNC_FREQ), zeroHalf]) {
    level = !level;
    tState += half;
    transitions.push({ tState, level });
  }

  // Data bytes (MSB first)
  let checksum = CHECKSUM_SEED;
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
  return apple2DecodeChecked(transitions, clockHz).bytes;
}

/**
 * A record as it is on the tape, its checksum last: the bytes before it, and
 * what the checksum says of them. It used to be dropped unread.
 */
export function apple2Record(onTape: Uint8Array): CheckedDecode {
  if (onTape.length <= 1) return { bytes: new Uint8Array(0), problems: [] };
  const bytes = onTape.slice(0, onTape.length - 1);
  const made = bytes.reduce((xor, byte) => xor ^ byte, CHECKSUM_SEED);
  return { bytes, problems: checksumProblem("The record", "its", onTape[onTape.length - 1], made) };
}

/** The same bytes, and what the record's checksum says of them. */
export function apple2DecodeChecked(transitions: Transition[], clockHz: number): CheckedDecode {
  const none: CheckedDecode = { bytes: new Uint8Array(0), problems: [] };
  if (transitions.length < 4) return none;

  const zeroHalf = halfPeriodTStates(clockHz, ZERO_FREQ);
  const oneHalf = halfPeriodTStates(clockHz, ONE_FREQ);
  const threshold = (zeroHalf + oneHalf) / 2;

  // Measure half-cycles
  const durations = measureHalfCycles(transitions);

  // The sync bit is the first short half cycle after the header: a half
  // cycle of the header's tone is longer than a 1's, and there are thousands
  // of them. The eight bits of 16H used to be looked for, which are in no
  // tape a machine wrote and can be anywhere in one's data.
  const headerThreshold = (oneHalf + halfPeriodTStates(clockHz, HEADER_FREQ)) / 2;
  let run = 0;
  let sync = -1;
  for (let i = 0; i < durations.length; i++) {
    if (durations[i] > headerThreshold) run++;
    else if (run >= HEADER_RUN && durations[i] < threshold) {
      sync = i;
      break;
    } else run = 0;
  }
  if (sync < 0) return none;

  // Each bit = 2 half-cycles (1 full cycle), after the sync bit's two.
  // Short half-cycles → "0" bit (high frequency = 2000 Hz)
  // Long half-cycles → "1" bit (low frequency = 1000 Hz)
  const bits: boolean[] = [];
  for (let i = sync + 2; i < durations.length - 1; i += 2) {
    bits.push(durations[i] + durations[i + 1] > threshold * 2);
  }

  // Assemble the bits into bytes (MSB first). The last is the checksum.
  return apple2Record(bitsToBytes(bits, 0, "msb"));
}
