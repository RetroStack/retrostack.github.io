/**
 * Atari 8-bit cassette encoding.
 *
 * Uses FSK with the Atari SIO (Serial I/O) bus frequencies:
 *   Mark  (1) = 5327 Hz
 *   Space (0) = 3995 Hz
 *
 * Standard baud rate: 600 baud.
 * Serial framing: 1 start bit (space) + 8 data bits (LSB first) + 1 stop bit (mark).
 *
 * Data is organized in records:
 *   - Inter-record gap (mark tone, 0.25s typical)
 *   - Record bytes (variable length, typically 128 + 2-byte header)
 *
 * Systems: Atari 400, 800, 600XL, 800XL, 130XE, XEGS.
 *
 * Reference clocks:
 *   NTSC: 1,789,773 Hz
 *   PAL:  1,773,447 Hz
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import {
  halfPeriodTStates,
  encodeFskCycles,
  encodeSerialByte,
  measureHalfCycles,
  decodeFskSerialBytes,
} from "./fsk-utils";

/** Atari SIO standard cassette parameters */
const MARK_FREQ = 5327;   // Hz — represents "1" / mark
const SPACE_FREQ = 3995;  // Hz — represents "0" / space
const BAUD_RATE = 600;

/**
 * Encode raw bytes into Atari FSK transitions.
 *
 * Generates: leader mark tone → serial-framed data bytes → trailing mark
 */
export function atariEncode(data: Uint8Array, clockHz: number): Transition[] {
  const markHalf = halfPeriodTStates(clockHz, MARK_FREQ);
  const spaceHalf = halfPeriodTStates(clockHz, SPACE_FREQ);

  // Cycles per bit: at 600 baud, each bit duration = 1/600 s
  // Mark: 5327 Hz → 5327/600 ≈ 8.88 → 9 cycles per bit
  // Space: 3995 Hz → 3995/600 ≈ 6.66 → 7 cycles per bit
  const markCycles = Math.round(MARK_FREQ / BAUD_RATE);
  const spaceCycles = Math.round(SPACE_FREQ / BAUD_RATE);

  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  // Leader: ~3 seconds of mark tone
  const leaderBits = Math.round(3 * BAUD_RATE);
  for (let i = 0; i < leaderBits; i++) {
    ({ tState, level } = encodeFskCycles(transitions, tState, level, markHalf, markCycles));
  }

  // Data bytes with serial framing
  // Note: Atari uses space=0 (low freq), mark=1 (high freq)
  // So zeroHalfPeriod = spaceHalf, oneHalfPeriod = markHalf
  for (let i = 0; i < data.length; i++) {
    ({ tState, level } = encodeSerialByte(
      transitions, data[i], tState, level,
      spaceHalf, markHalf,
      spaceCycles, markCycles,
      {
        bitOrder: "lsb",
        startBits: 1,
        stopBits: 1,
        parity: "none",
      },
    ));
  }

  // Trailing mark tone (~0.25 seconds)
  const trailerBits = Math.round(0.25 * BAUD_RATE);
  for (let i = 0; i < trailerBits; i++) {
    ({ tState, level } = encodeFskCycles(transitions, tState, level, markHalf, markCycles));
  }

  return transitions;
}

/**
 * Decode Atari FSK transitions back to raw bytes.
 */
export function atariDecode(transitions: Transition[], clockHz: number): Uint8Array {
  if (transitions.length < 2) return new Uint8Array(0);

  const markHalf = halfPeriodTStates(clockHz, MARK_FREQ);
  const spaceHalf = halfPeriodTStates(clockHz, SPACE_FREQ);
  const threshold = (spaceHalf + markHalf) / 2;

  const markCycles = Math.round(MARK_FREQ / BAUD_RATE);
  const spaceCycles = Math.round(SPACE_FREQ / BAUD_RATE);

  const durations = measureHalfCycles(transitions);

  return decodeFskSerialBytes(
    durations, threshold,
    spaceCycles, markCycles,
    {
      bitOrder: "lsb",
      startBits: 1,
      stopBits: 1,
      parity: "none",
    },
  );
}
