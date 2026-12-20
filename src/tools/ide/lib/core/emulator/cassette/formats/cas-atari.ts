/**
 * CAS file format parser — Atari 8-bit (FUJI format).
 *
 * A CAS file is a run of chunks, and nothing else:
 *
 *   [4-byte type][2-byte length][2-byte aux][data...]
 *
 * Numbers are low byte first and the length does not count the eight bytes
 * of the header. The first chunk is FUJI.
 *
 * Chunk types:
 *   "FUJI" — The tape's description, as text. Nothing to play.
 *   "baud" — aux is the baud rate of the data chunks after it (600 before any)
 *   "data" — A standard record: aux is the gap before it in ms, the data its bytes
 *   "fsk " — Signals that are no bytes: aux is the gap before them in ms, the
 *            data 16-bit lengths in tenths of a ms, of 0 and 1 in turn
 *   "pwms" — Turbo settings: the low two bits of aux say which edge a pulse
 *            starts with, bit 2 the bit order, and the data is the sample rate
 *   "pwmc" — Runs of pulses: aux is the silence before them in ms, the data
 *            [1-byte pulse length][2-byte count] for each run
 *   "pwmd" — Turbo data: aux's two bytes are the lengths of a 0 and of a 1
 *   "pwml" — Raw levels: aux is the silence before them in ms, the data
 *            16-bit lengths of each level
 * Turbo lengths are in samples at the rate the last pwms gave.
 *
 * One more is read that the format's description does not have, as this
 * reader always has: "tone", a silence of aux ms.
 *
 * Systems: Atari 400, 800, 600XL, 800XL, 130XE, XEGS.
 * Reference: http://a8cas.sourceforge.net/format-cas.html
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

/** pwms: which edge a pulse starts with (aux bits 0-1), and the bit order (bit 2). */
const PULSE_RISING_FIRST = 0b10;
const PWM_MSB_FIRST = 0b100;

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
  /** The last pwms chunk: what a turbo length is measured in, and how its pulses and bits go. */
  let pwm: { sampleRate: number; risingFirst: boolean; msbFirst: boolean } | null = null;

  function markHalf() { return halfPeriodTStates(clockHz, MARK_FREQ); }
  function spaceHalf() { return halfPeriodTStates(clockHz, SPACE_FREQ); }
  // At least one cycle a bit. The baud rate is the file's, and above a few
  // thousand a bit is less than a cycle of either tone: rounded to none, a
  // bit added nothing to the tape, so the loops over a file's bits ran
  // without anything for the budget to count.
  function markCycles() { return Math.max(1, Math.round(MARK_FREQ / baudRate)); }
  function spaceCycles() { return Math.max(1, Math.round(SPACE_FREQ / baudRate)); }

  /** One tone for a length of time: whole cycles of it, or the time alone when that is less than one. */
  function tone(frequency: number, half: number, seconds: number) {
    const cycles = Math.round(seconds * frequency);
    if (cycles === 0) {
      tState += Math.round(seconds * clockHz);
      return;
    }
    for (let i = 0; i < cycles; i++) {
      assertTransitionCount(transitions.length);
      ({ tState, level } = encodeFskCycles(transitions, tState, level, half, 1));
    }
  }

  /** The settings a turbo chunk is played by, and the line where its first edge leaves from. */
  function turbo(chunkType: string, silenceMs: number) {
    if (!pwm) throw new Error(`This tape has a ${chunkType} chunk before any pwms chunk, so its pulses have no length.`);
    tState += Math.round((silenceMs / 1000) * clockHz);
    level = !pwm.risingFirst;
    return pwm;
  }
  const samples = (count: number, sampleRate: number) => (count / sampleRate) * clockHz;
  /** A pulse: two edges, half its length apart. */
  function pulse(length: number) {
    ({ tState, level } = encodePulse(transitions, tState, level, Math.round(length / 2)));
    ({ tState, level } = encodePulse(transitions, tState, level, Math.round(length / 2)));
  }

  // From the first byte: FUJI is a chunk like the rest. It was taken for a
  // four-byte signature, and reading went on from the middle of its header.
  let offset = 0;

  while (offset + 8 <= data.length) {
    const chunkType = readChunkType(data, offset);
    const chunkLen = readU16(data, offset + 4);
    const aux = readU16(data, offset + 6);
    const chunkData = data.slice(offset + 8, offset + 8 + chunkLen);
    offset += 8 + chunkLen;

    switch (chunkType) {
      case "baud": {
        baudRate = aux;
        if (baudRate === 0) baudRate = 600;
        break;
      }

      case "data": {
        // The gap before the record, in ms: the mark tone, left running.
        tone(MARK_FREQ, markHalf(), aux / 1000);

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

      case "fsk ": {
        // Signals that are no bytes: how long the line is 0, then 1, then 0
        // again, each in tenths of a millisecond.
        tone(MARK_FREQ, markHalf(), aux / 1000);
        for (let i = 0; i + 2 <= chunkData.length; i += 2) {
          const seconds = readU16(chunkData, i) / 10_000;
          if ((i / 2) % 2 === 0) tone(SPACE_FREQ, spaceHalf(), seconds);
          else tone(MARK_FREQ, markHalf(), seconds);
        }
        break;
      }

      case "pwms": {
        const sampleRate = chunkData.length >= 2 ? readU16(chunkData, 0) : 0;
        if (sampleRate === 0) throw new Error("This tape's pwms chunk gives a sample rate of 0.");
        pwm = { sampleRate, risingFirst: (aux & 0b11) === PULSE_RISING_FIRST, msbFirst: (aux & PWM_MSB_FIRST) !== 0 };
        break;
      }

      case "pwmc": {
        // Runs of one pulse: how long it is, and how many of it.
        const { sampleRate } = turbo(chunkType, aux);
        for (let i = 0; i + 3 <= chunkData.length; i += 3) {
          const length = samples(chunkData[i], sampleRate);
          const count = readU16(chunkData, i + 1);
          for (let n = 0; n < count; n++) {
            assertTransitionCount(transitions.length);
            pulse(length);
          }
        }
        break;
      }

      case "pwmd": {
        // A pulse a bit: aux's low byte is how long a 0 is, its high byte a 1.
        const { sampleRate, msbFirst } = turbo(chunkType, 0);
        const zero = samples(aux & 0xff, sampleRate);
        const one = samples(aux >> 8, sampleRate);
        for (let i = 0; i < chunkData.length; i++) {
          assertTransitionCount(transitions.length);
          for (let n = 0; n < 8; n++) {
            const bit = msbFirst ? 7 - n : n;
            pulse((chunkData[i] >> bit) & 1 ? one : zero);
          }
        }
        break;
      }

      case "pwml": {
        // How long the line stays at each level, an edge between them.
        const { sampleRate } = turbo(chunkType, aux);
        for (let i = 0; i + 2 <= chunkData.length; i += 2) {
          assertTransitionCount(transitions.length);
          ({ tState, level } = encodePulse(transitions, tState, level, Math.round(samples(readU16(chunkData, i), sampleRate))));
        }
        break;
      }

      case "tone": {
        // Not one of the format's chunks; kept as this reader has always taken it.
        tState += Math.round((aux / 1000) * clockHz);
        break;
      }

      default:
        // FUJI's description, or a chunk this does not know: nothing to play.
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
