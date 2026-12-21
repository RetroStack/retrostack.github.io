/**
 * Kansas City Standard (KCS) — the foundational cassette tape encoding.
 *
 * Published November 1975 by Byte magazine. Uses FSK (Frequency-Shift Keying):
 *   "0" bit = N cycles at low frequency (e.g. 1200 Hz)
 *   "1" bit = M cycles at high frequency (e.g. 2400 Hz)
 *
 * Systems: KIM-1, Altair 8800, IMSAI 8080, Processor Technology SOL-20,
 *          and many S-100 bus computers.
 *
 * Standard KCS: 300 baud, 1200/2400 Hz, LSB first,
 *   1 start bit + 8 data bits + optional parity + 2 stop bits.
 *
 * This module provides a parameterized KCS encoder/decoder that is reused
 * by CUTS, BBC Micro, Acorn Atom, MSX, BASICODE, Dragon/CoCo, and others.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import {
  halfPeriodTStates,
  encodeFskCycles,
  encodeSerialByte,
  encodeLeader,
  measureHalfCycles,
  decodeFskSerialBytes,
} from "./fsk-utils";

export interface KcsParams {
  /** Baud rate (e.g. 300, 1200, 1500, 2400) */
  baudRate: number;
  /** Frequency representing "0" bits in Hz (e.g. 1200) */
  zeroFreqHz: number;
  /** Frequency representing "1" bits in Hz (e.g. 2400) */
  oneFreqHz: number;
  /** Number of full cycles of zeroFreqHz per "0" bit (e.g. 4 at 300 baud) */
  zeroCyclesPerBit: number;
  /** Number of full cycles of oneFreqHz per "1" bit (e.g. 8 at 300 baud) */
  oneCyclesPerBit: number;
  /** Bit order: 'lsb' (most KCS systems) or 'msb' (Dragon/CoCo) */
  bitOrder: "msb" | "lsb";
  /** Number of start bits per byte (typically 1) */
  startBits: number;
  /** Number of stop bits per byte (typically 2 for KCS, 1 for some variants) */
  stopBits: number;
  /** Parity mode */
  parity: "none" | "even" | "odd";
  /** Leader tone duration in milliseconds (e.g. 5000 for 5 seconds) */
  leaderDurationMs: number;
  /** Leader tone bit value — true = "1" tone (most systems), false = "0" tone */
  leaderBitValue?: boolean;
  /** How long the "1" tone after the data is, where the format says; a few bits of it otherwise. */
  trailerDurationMs?: number;
}

/** Standard Kansas City Standard parameters (300 baud) */
export const KCS_STANDARD: KcsParams = {
  baudRate: 300,
  zeroFreqHz: 1200,
  oneFreqHz: 2400,
  zeroCyclesPerBit: 4,
  oneCyclesPerBit: 8,
  bitOrder: "lsb",
  startBits: 1,
  stopBits: 2,
  parity: "none",
  leaderDurationMs: 5000,
  leaderBitValue: true,
};

/**
 * Encode raw bytes into KCS-format FSK transitions.
 *
 * Output: leader → framed data bytes → short trailer
 */
export function kcsEncode(
  data: Uint8Array,
  clockHz: number,
  params: KcsParams = KCS_STANDARD,
): Transition[] {
  const zeroHalf = halfPeriodTStates(clockHz, params.zeroFreqHz);
  const oneHalf = halfPeriodTStates(clockHz, params.oneFreqHz);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  // Leader: continuous tone (mark / "1" by default)
  const leaderBit = params.leaderBitValue !== false;
  const leaderHalf = leaderBit ? oneHalf : zeroHalf;
  const leaderCycles = leaderBit ? params.oneCyclesPerBit : params.zeroCyclesPerBit;
  const leaderBitsCount = Math.round(
    (params.leaderDurationMs / 1000) * params.baudRate,
  );
  ({ tState, level } = encodeLeader(
    transitions, tState, level, leaderHalf, leaderCycles, leaderBitsCount,
  ));

  // Data bytes with serial framing
  for (let i = 0; i < data.length; i++) {
    ({ tState, level } = encodeSerialByte(
      transitions, data[i], tState, level,
      zeroHalf, oneHalf,
      params.zeroCyclesPerBit, params.oneCyclesPerBit,
      {
        bitOrder: params.bitOrder,
        startBits: params.startBits,
        stopBits: params.stopBits,
        parity: params.parity,
      },
    ));
  }

  // Trailer: a few "1" bits to ensure clean end, or as long a tone as the format asks for
  const trailerBits = params.trailerDurationMs ? Math.round((params.trailerDurationMs / 1000) * params.baudRate) : 4;
  ({ tState, level } = encodeLeader(
    transitions, tState, level, oneHalf, params.oneCyclesPerBit, trailerBits,
  ));

  return transitions;
}

/**
 * Decode KCS-format FSK transitions back to raw bytes.
 */
export function kcsDecode(
  transitions: Transition[],
  clockHz: number,
  params: KcsParams = KCS_STANDARD,
): Uint8Array {
  if (transitions.length < 2) return new Uint8Array(0);

  const zeroHalf = halfPeriodTStates(clockHz, params.zeroFreqHz);
  const oneHalf = halfPeriodTStates(clockHz, params.oneFreqHz);
  const threshold = (zeroHalf + oneHalf) / 2;

  const durations = measureHalfCycles(transitions);

  return decodeFskSerialBytes(
    durations, threshold,
    params.zeroCyclesPerBit, params.oneCyclesPerBit,
    {
      bitOrder: params.bitOrder,
      startBits: params.startBits,
      stopBits: params.stopBits,
      parity: params.parity,
    },
  );
}
