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

/**
 * Decode Spectrum pulse-pair encoded transitions back to raw bytes.
 */
export function spectrumDecode(transitions: Transition[], clockHz: number): Uint8Array {
  if (transitions.length < 4) return new Uint8Array(0);

  const scale = (t: number) => scaleTStates(t, REF_CLOCK, clockHz);
  const zeroPulse = scale(ZERO_PULSE);
  const onePulse = scale(ONE_PULSE);
  const pilotPulse = scale(PILOT_PULSE);
  // Threshold between zero and one pulse lengths
  const dataThreshold = (zeroPulse + onePulse) / 2;
  // Threshold between pilot and sync pulse
  const syncThreshold = (scale(SYNC_1) + pilotPulse) / 2;

  // Measure pulse durations
  const pulses: number[] = [];
  for (let i = 0; i < transitions.length - 1; i++) {
    pulses.push(transitions[i + 1].tState - transitions[i].tState);
  }

  // Find end of pilot tone (transition from pilot-length pulses to sync)
  let i = 0;
  let pilotCount = 0;

  // Skip to pilot tone
  while (i < pulses.length && pulses[i] < syncThreshold) {
    i++; // skip non-pilot pulses
  }
  // Count pilot pulses
  while (i < pulses.length && pulses[i] >= syncThreshold) {
    pilotCount++;
    i++;
  }

  if (pilotCount < 8 || i >= pulses.length - 1) return new Uint8Array(0);

  // The pilot loop stopped on the first pulse shorter than a pilot, which is SYNC_1.
  // Both sync pulses must be skipped; advancing by one left the bit decoder starting on
  // SYNC_2, so every bit pair was offset by one pulse and the whole block decoded as
  // noise.
  i += 2;

  // Decode data bits — every 2 pulses = 1 bit
  const bits: boolean[] = [];
  while (i < pulses.length - 1) {
    // Average the two pulses of this bit
    const avg = (pulses[i] + pulses[i + 1]) / 2;
    bits.push(avg >= dataThreshold);
    i += 2;
  }

  // Assemble bits into bytes (MSB first)
  const byteCount = Math.floor(bits.length / 8);
  const block = new Uint8Array(byteCount);
  for (let j = 0; j < byteCount; j++) {
    let byte = 0;
    for (let k = 0; k < 8; k++) {
      if (bits[j * 8 + k]) byte |= 1 << (7 - k);
    }
    block[j] = byte;
  }

  // A Spectrum block is flag + payload + XOR checksum. Returning the raw block made
  // decode(encode(x)) two bytes longer than x.
  if (block.length < 2) return new Uint8Array(0);
  return block.subarray(1, block.length - 1);
}
