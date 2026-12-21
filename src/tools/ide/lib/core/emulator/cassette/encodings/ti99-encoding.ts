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
  if (transitions.length < 2) return new Uint8Array(0);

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

  if (syncIdx < 0) return new Uint8Array(0);

  // Assemble bytes after sync (MSB first)
  const allBytes = bitsToBytes(bits, syncIdx, "msb");

  // Extract data from doubled blocks: take first copy of each 65-byte block
  const blockSize = 64;
  const blockWithChecksum = blockSize + 1;
  const doubledBlock = blockWithChecksum * 2;
  const dataBytes: number[] = [];

  for (let offset = 0; offset + doubledBlock <= allBytes.length; offset += doubledBlock) {
    for (let j = 0; j < blockSize; j++) {
      dataBytes.push(allBytes[offset + j]);
    }
  }

  return new Uint8Array(dataBytes);
}
