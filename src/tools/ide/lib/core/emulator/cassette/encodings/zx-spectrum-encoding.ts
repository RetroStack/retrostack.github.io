/**
 * ZX Spectrum cassette encoding — pulse-pair width modulation.
 *
 * Unlike FSK-based systems, the Spectrum encodes bits as pairs of
 * equal-length pulses:
 *   "0" bit = 2 pulses of 855 T-states each (at 3.5 MHz reference)
 *   "1" bit = 2 pulses of 1710 T-states each
 *
 * Tape format (standard ROM loader):
 *   - Pilot tone: 2168 T-states/pulse, 8063 pulses (header) or 3223 (data)
 *   - Sync pulse 1: 667 T-states
 *   - Sync pulse 2: 735 T-states
 *   - Data bytes: MSB first, each bit as pulse pair
 *   - 1-second pause between blocks
 *
 * The flag byte (first byte of each block) determines pilot length:
 *   flag < 0x80 → header block (8063 pulses)
 *   flag >= 0x80 → data block (3223 pulses)
 *
 * Systems: ZX Spectrum 48K, 128K, +2, +3, Timex Sinclair 2068.
 * Reference clock: 3,500,000 Hz (Z80A).
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { encodePulse, scaleTStates } from "./fsk-utils";
import { checksumProblem, type CheckedDecode } from "./checked-decode";

/** Standard ROM timing constants (at 3.5 MHz reference) */
const REF_CLOCK = 3500000;
const PILOT_PULSE = 2168;
const SYNC_1 = 667;
const SYNC_2 = 735;
const ZERO_PULSE = 855;
const ONE_PULSE = 1710;
const PILOT_HEADER = 8063;
const PILOT_DATA = 3223;
const PAUSE_MS = 1000;

/**
 * Encode a single Spectrum data block into transitions.
 * @param blockData Full block bytes including flag byte and checksum
 * @param clockHz   Emulator clock rate (scaled from 3.5 MHz reference)
 * @param tState    Starting T-state position
 * @param level     Starting signal level
 */
export function spectrumEncodeBlock(
  blockData: Uint8Array,
  clockHz: number,
  tState: number,
  level: boolean,
): { tState: number; level: boolean; transitions: Transition[] } {
  const scale = (t: number) => scaleTStates(t, REF_CLOCK, clockHz);
  const transitions: Transition[] = [];

  // Pilot tone
  const flagByte = blockData[0] ?? 0;
  const pilotCount = flagByte < 0x80 ? PILOT_HEADER : PILOT_DATA;
  const pilotDuration = scale(PILOT_PULSE);
  for (let i = 0; i < pilotCount; i++) {
    ({ tState, level } = encodePulse(transitions, tState, level, pilotDuration));
  }

  // Sync pulses
  ({ tState, level } = encodePulse(transitions, tState, level, scale(SYNC_1)));
  ({ tState, level } = encodePulse(transitions, tState, level, scale(SYNC_2)));

  // Data bits — MSB first, each bit = 2 equal pulses
  for (let i = 0; i < blockData.length; i++) {
    const byte = blockData[i];
    for (let bit = 7; bit >= 0; bit--) {
      const isOne = ((byte >> bit) & 1) === 1;
      const pulseDuration = scale(isOne ? ONE_PULSE : ZERO_PULSE);
      ({ tState, level } = encodePulse(transitions, tState, level, pulseDuration));
      ({ tState, level } = encodePulse(transitions, tState, level, pulseDuration));
    }
  }

  return { tState, level, transitions };
}

/**
 * Encode raw data as a complete Spectrum tape:
 *   - Header block (flag=0x00, 17-byte header payload, checksum)
 *   - Data block (flag=0xFF, data payload, checksum)
 *
 * For simple loading without header, just wraps data in a single data block.
 */
export function spectrumEncode(data: Uint8Array, clockHz: number): Transition[] {
  const allTransitions: Transition[] = [];
  const tState = 0;
  const level = false;

  // Wrap as a data block: flag(0xFF) + data + checksum
  const block = new Uint8Array(data.length + 2);
  block[0] = 0xff; // data block flag
  block.set(data, 1);
  let checksum = 0;
  for (let i = 0; i < block.length - 1; i++) checksum ^= block[i];
  block[block.length - 1] = checksum;

  const result = spectrumEncodeBlock(block, clockHz, tState, level);
  // A loop, not push(...): a 48K block is ~800k transitions, and spreading that many
  // arguments throws RangeError: Maximum call stack size exceeded.
  for (const transition of result.transitions) allTransitions.push(transition);

  return allTransitions;
}

/** A pilot is thousands of pulses; this many of its length together are one and not data. */
const PILOT_RUN = 16;

/**
 * Every block on a tape, as its bytes are on it: the flag, the block's own
 * bytes, and the checksum.
 *
 * A tape is blocks, each with its own pilot tone and two sync pulses, and
 * what SAVE writes is two of them: a header and the program. The first pilot
 * used to be found and every pulse after it taken for data, in pairs: a
 * header came out, then a bit for the pause, some two hundred FFs for the
 * second pilot, and the program one pulse out of step.
 */
export function spectrumDecodeBlocks(transitions: Transition[], clockHz: number): Uint8Array[] {
  const scale = (t: number) => scaleTStates(t, REF_CLOCK, clockHz);
  const dataThreshold = (scale(ZERO_PULSE) + scale(ONE_PULSE)) / 2;
  // A pilot's pulse is longer than a one's and shorter than any pause.
  const pilotMin = (scale(ONE_PULSE) + scale(PILOT_PULSE)) / 2;
  const pauseMin = scale(PILOT_PULSE) * 2;
  const isPilot = (pulse: number) => pulse >= pilotMin && pulse < pauseMin;

  // Measure pulse durations
  const pulses: number[] = [];
  for (let i = 0; i < transitions.length - 1; i++) {
    pulses.push(transitions[i + 1].tState - transitions[i].tState);
  }
  /** How many pulses from `from` on are a pilot's, up to `most`. */
  const pilotRun = (from: number, most: number) => {
    let run = 0;
    while (run < most && from + run < pulses.length && isPilot(pulses[from + run])) run++;
    return run;
  };

  const blocks: Uint8Array[] = [];
  let i = 0;
  while (i < pulses.length) {
    // To the next pilot tone, and through it.
    if (pilotRun(i, 8) < 8) {
      i++;
      continue;
    }
    while (i < pulses.length && isPilot(pulses[i])) i++;
    // The pilot ends on the first pulse shorter than its own, which is SYNC_1;
    // both sync pulses are stepped over, or every bit is a pulse out.
    i += 2;

    // The block's bits, two pulses each, as far as a pause or the next pilot.
    const bits: boolean[] = [];
    while (i + 1 < pulses.length) {
      if (pulses[i] >= pauseMin || pulses[i + 1] >= pauseMin) break;
      if (isPilot(pulses[i]) && pilotRun(i, PILOT_RUN) === PILOT_RUN) break;
      bits.push((pulses[i] + pulses[i + 1]) / 2 >= dataThreshold);
      i += 2;
    }

    // Assemble bits into bytes (MSB first)
    const block = new Uint8Array(Math.floor(bits.length / 8));
    for (let j = 0; j < block.length; j++) {
      let byte = 0;
      for (let k = 0; k < 8; k++) {
        if (bits[j * 8 + k]) byte |= 1 << (7 - k);
      }
      block[j] = byte;
    }
    if (block.length > 0) blocks.push(block);
  }
  return blocks;
}

/**
 * Decode Spectrum pulse-pair encoded transitions back to raw bytes: what the
 * tape's data blocks hold, one after another, without their flags and
 * checksums. A tape with no data block gives what its other blocks hold.
 */
export function spectrumDecode(transitions: Transition[], clockHz: number): Uint8Array {
  return spectrumDecodeChecked(transitions, clockHz).bytes;
}

/**
 * The same bytes, and what each block's checksum says of it. The checksum
 * was taken off every block and never looked at.
 */
export function spectrumDecodeChecked(transitions: Transition[], clockHz: number): CheckedDecode {
  // A Spectrum block is flag + payload + XOR checksum.
  const blocks = spectrumDecodeBlocks(transitions, clockHz).filter((block) => block.length >= 2);
  const data = blocks.filter((block) => block[0] >= 0x80);
  const payloads = (data.length > 0 ? data : blocks).map((block) => block.subarray(1, block.length - 1));

  const bytes = new Uint8Array(payloads.reduce((total, payload) => total + payload.length, 0));
  let at = 0;
  for (const payload of payloads) {
    bytes.set(payload, at);
    at += payload.length;
  }
  // The checksum is the XOR of the flag and everything after it, header blocks' too.
  const problems = blocks.flatMap((block, index) =>
    checksumProblem(`Block ${index + 1} of ${blocks.length}`, "the block's", block[block.length - 1], block.subarray(0, block.length - 1).reduce((xor, byte) => xor ^ byte, 0)),
  );
  return { bytes, problems };
}
