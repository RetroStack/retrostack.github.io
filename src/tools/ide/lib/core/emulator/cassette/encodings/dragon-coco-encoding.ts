/**
 * Dragon 32/64 and Tandy Color Computer (CoCo) cassette encoding.
 *
 * As MAME's coco_cas and its cassette modulation write a tape:
 *   "0" = 1 cycle of 1200 Hz
 *   "1" = 1 cycle of 2400 Hz
 * which is about 1500 bits a second for bytes that have as many of one as
 * of the other.
 *
 * A byte is its eight bits, the lowest first, with no start or stop bit.
 *
 * Systems: Dragon 32, Dragon 64, Tandy Color Computer (CoCo 1/2/3).
 *
 * These systems use the MC6847 VDG and share a common tape format.
 * Data is organized in blocks:
 *   - Leader: 128 bytes of 0x55 (alternating bits)
 *   - Sync byte: 0x3C
 *   - Block type: 0x00 = filename, 0x01 = data, 0xFF = EOF
 *   - Block length (1 byte)
 *   - Block data
 *   - Checksum
 *
 * The leader and the sync byte are written here, and the bytes given after
 * them as they are: a block's type, length and checksum are the caller's.
 * This used to be the Kansas City encoding under another name: two cycles to
 * a 1, a start and a stop bit round every byte, the highest bit first, and
 * five seconds of the 1's tone for a leader.
 *
 * Dragon CPU clock: 894,886 Hz (PAL) / 894,886 Hz.
 * CoCo CPU clock: 894,886 Hz (NTSC).
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { bitsFromRuns, classifyHalfCycles, encodeFskBit, halfPeriodTStates, measureHalfCycles } from "./fsk-utils";

const ZERO_FREQ = 1200;
const ONE_FREQ = 2400;
const LEADER_BYTE = 0x55;
const LEADER_BYTES = 128;
const SYNC_BYTE = 0x3c;

export function dragonCocoEncode(data: Uint8Array, clockHz: number): Transition[] {
  const zeroHalf = halfPeriodTStates(clockHz, ZERO_FREQ);
  const oneHalf = halfPeriodTStates(clockHz, ONE_FREQ);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;
  const bit = (one: boolean) => {
    ({ tState, level } = encodeFskBit(transitions, one, tState, level, zeroHalf, oneHalf, 1, 1));
  };
  const byte = (value: number) => {
    for (let n = 0; n < 8; n++) bit(((value >> n) & 1) === 1);
  };

  for (let i = 0; i < LEADER_BYTES; i++) byte(LEADER_BYTE);
  byte(SYNC_BYTE);
  for (const value of data) byte(value);
  // One cycle more, so that the last bit's second half cycle has an end to be measured to. It is no byte.
  bit(true);

  return transitions;
}

export function dragonCocoDecode(transitions: Transition[], clockHz: number): Uint8Array {
  if (transitions.length < 2) return new Uint8Array(0);

  const threshold = (halfPeriodTStates(clockHz, ZERO_FREQ) + halfPeriodTStates(clockHz, ONE_FREQ)) / 2;
  const bits = bitsFromRuns(classifyHalfCycles(measureHalfCycles(transitions), threshold), 2, 2);

  // The sync byte, at whatever bit it falls: a tape does not begin at the
  // edge of a byte. The leader's alternating bits are never it.
  let window = 0;
  let start = -1;
  for (let i = 0; i < bits.length; i++) {
    window = (window >> 1) | (bits[i] ? 0x80 : 0);
    if (i >= 7 && window === SYNC_BYTE) {
      start = i + 1;
      break;
    }
  }
  if (start < 0) return new Uint8Array(0);

  const bytes: number[] = [];
  for (let i = start; i + 8 <= bits.length; i += 8) {
    let value = 0;
    for (let n = 0; n < 8; n++) if (bits[i + n]) value |= 1 << n;
    bytes.push(value);
  }
  return new Uint8Array(bytes);
}
