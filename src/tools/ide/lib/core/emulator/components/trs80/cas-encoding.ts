/**
 * CAS ↔ FSK transition conversion for TRS-80 cassette interface.
 *
 * FSK timing, as `halfPeriods` works it out. Every bit lasts one bit period,
 * which at 1.78 MHz and 500 baud is 3560 T-states:
 *   "0" bit = 1 cycle at the baud rate (500 Hz): 2 transitions, 1780 T-states apart
 *   "1" bit = 2 cycles at twice the baud rate (1000 Hz): 4 transitions, 890 apart
 *
 * Tape format: 0x00 leader → 0xA5 sync byte → data bytes (MSB first)
 *
 * A .cas file is the tape's bytes from the leader on: the Level II ROM writes
 * 255 zero bytes and the sync byte before the data, and that is what other
 * emulators write and expect. The deck's recordings are written that way
 * (`transitionsToCasFile`). A file with no leader, which is how recordings
 * were written here before, is still read, and given one.
 *
 * The tape converter works on the data alone: `transitionsToCas` returns the
 * bytes after the sync byte, as every other encoding's decoder does.
 */

import { assertTransitionCount } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
// Re-export the shared Transition type
export type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

/** T-state half-periods for FSK encoding */
function halfPeriods(clockHz: number, baudRate: number) {
  // One bit period in T-states
  const bitPeriod = clockHz / baudRate;
  // "0" bit = 1 cycle at baud rate → half period = bitPeriod / 2
  const zero = Math.round(bitPeriod / 2);
  // "1" bit = 2 cycles at 2× baud rate → half period = bitPeriod / 4
  const one = Math.round(bitPeriod / 4);
  return { zero, one };
}

/** Encode a single bit into transitions, returning updated tState and level */
function encodeBit(
  transitions: Transition[],
  bit: boolean,
  tState: number,
  level: boolean,
  halfZero: number,
  halfOne: number,
): { tState: number; level: boolean } {
  if (bit) {
    // "1" bit: 2 full cycles (4 transitions)
    for (let i = 0; i < 4; i++) {
      level = !level;
      tState += halfOne;
      transitions.push({ tState, level });
    }
  } else {
    // "0" bit: 1 full cycle (2 transitions)
    for (let i = 0; i < 2; i++) {
      level = !level;
      tState += halfZero;
      transitions.push({ tState, level });
    }
  }
  return { tState, level };
}

const SYNC = 0xa5;
/** The zero bytes the Level II ROM writes before the sync byte. */
const LEADER_BYTES = 255;

/** Whether the bytes open with a leader and the sync byte, as a .cas file does. */
export function hasOwnLeader(data: Uint8Array): boolean {
  let zeros = 0;
  while (zeros < data.length && data[zeros] === 0x00) zeros++;
  return zeros > 0 && data[zeros] === SYNC;
}

/** Encode .CAS bytes → FSK transition timeline */
export function casToTransitions(
  data: Uint8Array,
  clockHz: number,
  baudRate: number,
): Transition[] {
  const { zero: halfZero, one: halfOne } = halfPeriods(clockHz, baudRate);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  // A file that brings its own leader is played as it is. With a second
  // leader in front, the ROM syncs on the first sync byte and then reads the
  // file's leader as the program.
  if (!hasOwnLeader(data)) {
    // Leader: 256 × 0x00 bytes (all zero bits)
    for (let i = 0; i < 256; i++) {
      for (let bit = 7; bit >= 0; bit--) {
        ({ tState, level } = encodeBit(transitions, false, tState, level, halfZero, halfOne));
      }
    }

    // Sync byte: 0xA5
    for (let bit = 7; bit >= 0; bit--) {
      const b = ((SYNC >> bit) & 1) === 1;
      ({ tState, level } = encodeBit(transitions, b, tState, level, halfZero, halfOne));
    }
  }

  // Data bytes, MSB first
  for (let i = 0; i < data.length; i++) {
    // Any file no tape format claims is played through here, and may be megabytes.
    assertTransitionCount(transitions.length);
    const byte = data[i];
    for (let bit = 7; bit >= 0; bit--) {
      const b = ((byte >> bit) & 1) === 1;
      ({ tState, level } = encodeBit(transitions, b, tState, level, halfZero, halfOne));
    }
  }

  return transitions;
}

/** Decode captured FSK transitions → the data bytes after the sync byte */
export function transitionsToCas(
  transitions: Transition[],
  clockHz: number,
  baudRate: number,
): Uint8Array {
  if (transitions.length < 2) return new Uint8Array(0);

  const bitPeriod = clockHz / baudRate;
  // Half-period for "0" = bitPeriod/2, for "1" = bitPeriod/4
  // Threshold at midpoint between the two
  const threshold = (bitPeriod / 2 + bitPeriod / 4) / 2;

  // Measure cycles (rising-edge to rising-edge or falling-to-falling)
  // We look at pairs of same-direction transitions
  const bits: boolean[] = [];
  let i = 0;

  while (i < transitions.length - 1) {
    // Measure half-cycle
    const halfCycle = transitions[i + 1].tState - transitions[i].tState;

    if (halfCycle < threshold) {
      // Short half-cycle → "1" bit (need to consume 4 transitions = 2 full cycles)
      // But we've only looked at one half-cycle, skip the next one too
      bits.push(true);
      i += 4; // skip the 4 transitions for this "1" bit
    } else {
      // Long half-cycle → "0" bit (2 transitions)
      bits.push(false);
      i += 2;
    }
  }

  // Find sync byte 0xA5 = 10100101
  const syncPattern = [true, false, true, false, false, true, false, true];
  let syncIndex = -1;

  for (let j = 0; j <= bits.length - 8; j++) {
    let match = true;
    for (let k = 0; k < 8; k++) {
      if (bits[j + k] !== syncPattern[k]) {
        match = false;
        break;
      }
    }
    if (match) {
      syncIndex = j + 8; // data starts after sync byte
      break;
    }
  }

  if (syncIndex < 0) return new Uint8Array(0);

  // Assemble remaining bits into bytes
  const dataStart = syncIndex;
  const byteCount = Math.floor((bits.length - dataStart) / 8);
  const result = new Uint8Array(byteCount);

  for (let j = 0; j < byteCount; j++) {
    let byte = 0;
    for (let k = 0; k < 8; k++) {
      if (bits[dataStart + j * 8 + k]) {
        byte |= 1 << (7 - k);
      }
    }
    result[j] = byte;
  }

  return result;
}

/**
 * A recording as a .cas file: the leader and the sync byte, then the data.
 * However much of the leader the recording caught, the file gets the whole
 * of it. Empty when nothing was recorded after a sync byte.
 */
export function transitionsToCasFile(
  transitions: Transition[],
  clockHz: number,
  baudRate: number,
): Uint8Array {
  const data = transitionsToCas(transitions, clockHz, baudRate);
  return data.length === 0 ? data : casFile(data);
}

/** A tape's data as a .cas file: the whole leader and the sync byte before it. */
export function casFile(data: Uint8Array): Uint8Array {
  const file = new Uint8Array(LEADER_BYTES + 1 + data.length);
  file[LEADER_BYTES] = SYNC;
  file.set(data, LEADER_BYTES + 1);
  return file;
}
