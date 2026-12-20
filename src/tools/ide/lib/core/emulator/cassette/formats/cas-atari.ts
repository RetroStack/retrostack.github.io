/**
 * CAS file format parser — Atari 8-bit (FUJI format).
 *
 * The Atari CAS format uses a chunk-based structure starting with
 * a "FUJI" magic header. Each chunk describes baud rate changes,
 * data blocks, PWM turbo parameters, and tone gaps.
 *
 * Header: "FUJI" (4 bytes)
 * Chunk: [4-byte type][2-byte length][1-byte aux1][1-byte aux2][data...]
 *
 * Chunk types:
 *   "baud" — Set baud rate (aux1+aux2 = 16-bit baud rate)
 *   "data" — Standard FSK data block
 *   "fsk " — Raw FSK modulated data
 *   "pwms" — Set PWM short pulse duration
 *   "pwml" — Set PWM long pulse duration
 *   "pwmc" — Set PWM sync pulse duration
 *   "pwmd" — PWM-encoded data block
 *   "tone" — Silence/tone gap (aux1+aux2 = duration in ms)
 *
 * Systems: Atari 400, 800, 600XL, 800XL, 130XE, XEGS.
 * Reference: https://atari8.co.uk/data-storage/cas-files/
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import {
  halfPeriodTStates,
  encodeFskCycles,
  encodeSerialByte,
  encodePulse,
} from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";
import { assertTapeBudget, assertTransitionCount } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";

const FUJI_SIGNATURE = [0x46, 0x55, 0x4a, 0x49]; // "FUJI"

/** Atari SIO standard frequencies */
const MARK_FREQ = 5327;
const SPACE_FREQ = 3995;

function readU16(data: Uint8Array, offset: number): number {
  return data[offset] | (data[offset + 1] << 8);
}

function readChunkType(data: Uint8Array, offset: number): string {
  return String.fromCharCode(data[offset], data[offset + 1], data[offset + 2], data[offset + 3]);
}

function casAtariToTransitions(data: Uint8Array, clockHz: number): Transition[] {
  if (data.length < 8) return [];

  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  // State
  let baudRate = 600;
  let pwmsUs = 0; // PWM short pulse microseconds
  let pwmlUs = 0; // PWM long pulse microseconds

  function markHalf() { return halfPeriodTStates(clockHz, MARK_FREQ); }
  function spaceHalf() { return halfPeriodTStates(clockHz, SPACE_FREQ); }
  // At least one cycle a bit. The baud rate is the file's, and above a few
  // thousand a bit is less than a cycle of either tone: rounded to none, a
  // bit added nothing to the tape, so the loops over a file's bits ran
  // without anything for the budget to count.
  function markCycles() { return Math.max(1, Math.round(MARK_FREQ / baudRate)); }
  function spaceCycles() { return Math.max(1, Math.round(SPACE_FREQ / baudRate)); }

  let offset = 4; // Skip "FUJI" header

  while (offset + 8 <= data.length) {
    const chunkType = readChunkType(data, offset);
    const chunkLen = readU16(data, offset + 4);
    const aux1 = data[offset + 6];
    const aux2 = data[offset + 7];
    const chunkData = data.slice(offset + 8, offset + 8 + chunkLen);
    offset += 8 + chunkLen;

    switch (chunkType) {
      case "baud": {
        baudRate = aux1 | (aux2 << 8);
        if (baudRate === 0) baudRate = 600;
        break;
      }

      case "data": {
        // Inter-record gap: mark tone
        const gapMs = aux1 > 0 ? aux1 * 10 : 250; // aux1 in 10ms units, default 250ms
        const gapBits = Math.round((gapMs / 1000) * baudRate);
        for (let i = 0; i < gapBits; i++) {
          assertTransitionCount(transitions.length);
          ({ tState, level } = encodeFskCycles(
            transitions, tState, level, markHalf(), markCycles(),
          ));
        }

        // Encode data bytes as serial frames. The baud rate is the file's: at
        // one baud a byte is a hundred thousand changes, so the count is
        // looked at before every one.
        for (let i = 0; i < chunkData.length; i++) {
          assertTransitionCount(transitions.length);
          ({ tState, level } = encodeSerialByte(
            transitions, chunkData[i], tState, level,
            spaceHalf(), markHalf(),
            spaceCycles(), markCycles(),
            { bitOrder: "lsb", startBits: 1, stopBits: 1, parity: "none" },
          ));
        }
        break;
      }

      case "fsk\x20":
      case "fsk ": {
        // Raw FSK data — same encoding as "data" but potentially different meaning
        for (let i = 0; i < chunkData.length; i++) {
          assertTransitionCount(transitions.length);
          ({ tState, level } = encodeSerialByte(
            transitions, chunkData[i], tState, level,
            spaceHalf(), markHalf(),
            spaceCycles(), markCycles(),
            { bitOrder: "lsb", startBits: 1, stopBits: 1, parity: "none" },
          ));
        }
        break;
      }

      case "pwms": {
        pwmsUs = aux1 | (aux2 << 8);
        break;
      }

      case "pwml": {
        pwmlUs = aux1 | (aux2 << 8);
        break;
      }

      case "pwmc": {
        // Sync pulse duration — generate a sync pulse
        const syncUs = aux1 | (aux2 << 8);
        if (syncUs > 0) {
          const syncTStates = Math.round((syncUs / 1_000_000) * clockHz);
          ({ tState, level } = encodePulse(transitions, tState, level, syncTStates));
        }
        break;
      }

      case "pwmd": {
        // PWM-encoded data: each bit is a short or long pulse
        if (pwmsUs === 0 || pwmlUs === 0) break;
        const shortT = Math.round((pwmsUs / 1_000_000) * clockHz);
        const longT = Math.round((pwmlUs / 1_000_000) * clockHz);

        for (let i = 0; i < chunkData.length; i++) {
          assertTransitionCount(transitions.length);
          const byte = chunkData[i];
          for (let bit = 7; bit >= 0; bit--) {
            const isOne = ((byte >> bit) & 1) === 1;
            ({ tState, level } = encodePulse(
              transitions, tState, level, isOne ? longT : shortT,
            ));
          }
        }
        break;
      }

      case "tone": {
        // Gap/tone: aux1+aux2 = duration in milliseconds
        const toneMs = aux1 | (aux2 << 8);
        if (toneMs > 0) {
          tState += Math.round((toneMs / 1000) * clockHz);
        }
        break;
      }

      default:
        // Unknown chunk — skip (already advanced offset)
        break;
    }
    assertTapeBudget(transitions.length, tState, clockHz);
  }

  return transitions;
}

/** Detect Atari CAS by "FUJI" magic */
function detectCasAtari(data: Uint8Array): boolean {
  if (data.length < 8) return false;
  for (let i = 0; i < 4; i++) {
    if (data[i] !== FUJI_SIGNATURE[i]) return false;
  }
  return true;
}

export const casAtariFormat: CassetteFormat = {
  id: "cas-atari",
  name: "CAS (Atari 8-bit / FUJI)",
  extensions: [".cas"],
  priority: 85, // High — has distinctive "FUJI" magic bytes
  detect: detectCasAtari,
  toTransitions: casAtariToTransitions,
};
