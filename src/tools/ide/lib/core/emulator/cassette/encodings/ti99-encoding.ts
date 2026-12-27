/**
 * TI-99/4 and TI-99/4A cassette encoding, as this converter writes it.
 *
 * FSK at the machine's two tones:
 *   "1" bit = 8 cycles at 1379 Hz
 *   "0" bit = 4 cycles at 689.5 Hz
 * Either is 5.8 ms: about 172 bits a second, and a lead-in of some 36 seconds.
 *
 * That is not the machine's own timing, and a TI-99 will not load this tape.
 * Its format is described as two cycles of 1379 Hz for a 1 and one of 690 Hz
 * for a 0, about 700 bits a second, with a header that counts the records
 * and a lead-in and a mark before each one (Wikipedia's list of cassette
 * formats, after Nouspikel's TI Tech Pages, which could not be read to check
 * it or to settle the bit order, the mark and the checksum). None of that is
 * written here. This comment used to say "about 700 bit/s" and "8 half-cycles
 * (1) or 4 half-cycles (0)", which the constants below never were.
 *
 * Tape layout, as written:
 *   - Lead-in: 768 bytes of 0x00
 *   - Sync byte: 0xFF (all-one bits)
 *   - Data in 64-byte blocks, each block stored TWICE for error correction
 *   - Each block has: 64 data bytes + 1 checksum byte (their sum)
 *
 * Serial framing: none — raw bit stream, MSB first.
 *
 * Systems: TI-99/4, TI-99/4A.
 * TI-99/4A CPU clock: 3,000,000 Hz (TMS9900 at 3 MHz).
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import {
  halfPeriodTStates,
  encodeFskBit,
  measureHalfCycles,
  classifyHalfCycles,
  bitsFromRuns,
  bitsToBytes,
} from "./fsk-utils";
import { counted, type CheckedDecode } from "./checked-decode";

const ONE_FREQ = 1379;    // Hz
const ZERO_FREQ = 689.5;  // Hz (half of one frequency)
const ONE_CYCLES = 8;     // cycles per "1" bit
const ZERO_CYCLES = 4;    // cycles per "0" bit
const LEAD_IN_BYTES = 768;

/**
 * Encode raw bytes into TI-99/4 FSK transitions.
 *
 * Data is split into 64-byte blocks, each stored twice with checksum.
 */
export function ti99Encode(data: Uint8Array, clockHz: number): Transition[] {
  const oneHalf = halfPeriodTStates(clockHz, ONE_FREQ);
  const zeroHalf = halfPeriodTStates(clockHz, ZERO_FREQ);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  function encodeByte(byte: number) {
    for (let bit = 7; bit >= 0; bit--) {
      const b = ((byte >> bit) & 1) === 1;
      ({ tState, level } = encodeFskBit(
        transitions, b, tState, level,
        zeroHalf, oneHalf, ZERO_CYCLES, ONE_CYCLES,
      ));
    }
  }

  // Lead-in: 768 bytes of 0x00
  for (let i = 0; i < LEAD_IN_BYTES; i++) {
    encodeByte(0x00);
  }

  // Sync byte: 0xFF
  encodeByte(0xff);

  // Data blocks (64 bytes each, stored twice)
  const blockSize = 64;
  for (let offset = 0; offset < data.length; offset += blockSize) {
    const blockEnd = Math.min(offset + blockSize, data.length);
    const blockLen = blockEnd - offset;

    // Build block with padding and checksum
    const block = new Uint8Array(blockSize);
    for (let i = 0; i < blockLen; i++) block[i] = data[offset + i];
    // Pad remainder with zeros

    let checksum = 0;
    for (let i = 0; i < blockSize; i++) checksum = (checksum + block[i]) & 0xff;

    // Write block twice for error correction
    for (let copy = 0; copy < 2; copy++) {
      for (let i = 0; i < blockSize; i++) {
        encodeByte(block[i]);
      }
      encodeByte(checksum);
    }
  }

  return transitions;
}

/**
 * Decode TI-99/4 FSK transitions back to raw bytes.
 */
export function ti99Decode(transitions: Transition[], clockHz: number): Uint8Array {
  return ti99Read(transitions, clockHz, firstCopies);
}

/**
 * The same bytes where the tape is sound. Each record is on the tape twice,
 * with a checksum each time, and only the first copy was ever read: a record
 * whose first copy fails its checksum is now taken from its second.
 */
export function ti99DecodeChecked(transitions: Transition[], clockHz: number): CheckedDecode {
  return ti99Read(transitions, clockHz, ti99Records);
}

const BLOCK = 64;
/** A record and its checksum, and that again. */
const PAIR = (BLOCK + 1) * 2;

/** Every record's first copy, as it is: what the decoder always gave. */
function firstCopies(afterSync: Uint8Array): Uint8Array {
  const data: number[] = [];
  for (let offset = 0; offset + PAIR <= afterSync.length; offset += PAIR) {
    for (let j = 0; j < BLOCK; j++) data.push(afterSync[offset + j]);
  }
  return new Uint8Array(data);
}

/**
 * The records of a tape, from the bytes after its sync byte: each from its
 * first copy where that passes its checksum, from its second where only that
 * does, and from its first where neither does.
 */
export function ti99Records(afterSync: Uint8Array): CheckedDecode {
  const data: number[] = [];
  const mended: number[] = [];
  const lost: number[] = [];
  const differ: number[] = [];
  const sound = (at: number) => afterSync.subarray(at, at + BLOCK).reduce((sum, byte) => (sum + byte) & 0xff, 0) === afterSync[at + BLOCK];
  for (let offset = 0, record = 1; offset + PAIR <= afterSync.length; offset += PAIR, record++) {
    const second = offset + BLOCK + 1;
    const [firstSound, secondSound] = [sound(offset), sound(second)];
    const from = !firstSound && secondSound ? second : offset;
    if (!firstSound) (secondSound ? mended : lost).push(record);
    else if (secondSound && afterSync.subarray(offset, offset + BLOCK).some((byte, j) => byte !== afterSync[second + j])) differ.push(record);
    for (let j = 0; j < BLOCK; j++) data.push(afterSync[from + j]);
  }
  const problems: string[] = [];
  if (mended.length > 0) problems.push(`${counted(mended.length, "record")} ${mended.length === 1 ? "was damaged in its first copy and was taken from its second" : "were damaged in their first copy and were taken from their second"} (the first is record ${mended[0]}).`);
  if (lost.length > 0) problems.push(`${counted(lost.length, "record")} ${lost.length === 1 ? "is" : "are"} damaged in both copies (the first is record ${lost[0]}): ${lost.length === 1 ? "its" : "their"} bytes are as the first copy has them.`);
  if (differ.length > 0) problems.push(`${counted(differ.length, "record")} ${differ.length === 1 ? "has" : "have"} two copies that pass their checksums and differ (the first is record ${differ[0]}): the first copy is given.`);
  return { bytes: new Uint8Array(data), problems };
}

function ti99Read<T extends Uint8Array | CheckedDecode>(transitions: Transition[], clockHz: number, records: (afterSync: Uint8Array) => T): T {
  if (transitions.length < 2) return records(new Uint8Array(0));

  const oneHalf = halfPeriodTStates(clockHz, ONE_FREQ);
  const zeroHalf = halfPeriodTStates(clockHz, ZERO_FREQ);
  const threshold = (zeroHalf + oneHalf) / 2;

  const durations = measureHalfCycles(transitions);
  const isShort = classifyHalfCycles(durations, threshold);

  // Group half-cycles into bits
  // Short (high freq) = "1": ONE_CYCLES*2 = 16 half-cycles
  // Long (low freq) = "0": ZERO_CYCLES*2 = 8 half-cycles
  const bits = bitsFromRuns(isShort, ONE_CYCLES * 2, ZERO_CYCLES * 2);

  // Find sync byte 0xFF (8 consecutive "1" bits after leader of "0" bits)
  let syncIdx = -1;
  let zeroRun = 0;
  for (let j = 0; j < bits.length - 7; j++) {
    if (!bits[j]) {
      zeroRun++;
    } else {
      if (zeroRun >= 32) { // At least 4 leader bytes worth of zeros
        // Check for 8 consecutive ones
        let allOnes = true;
        for (let k = 0; k < 8; k++) {
          if (!bits[j + k]) { allOnes = false; break; }
        }
        if (allOnes) {
          syncIdx = j + 8;
          break;
        }
      }
      zeroRun = 0;
    }
  }

  if (syncIdx < 0) return records(new Uint8Array(0));

  // Assemble bytes after sync (MSB first): the records, each with its checksum, each twice.
  return records(bitsToBytes(bits, syncIdx, "msb"));
}
