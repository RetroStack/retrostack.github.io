/**
 * CAS file format parser — MSX and Spectravideo SVI-318/328.
 *
 * MSX CAS files contain raw cassette data with in-stream leader patterns.
 * The file signature doubles as the first leader pattern.
 *
 * Header / leader pattern: 1F A6 DE BA CC 13 7D 74 (8 bytes)
 *
 * Tape encoding: MSX KCS variant at 1200 baud
 *   "0" = 1 cycle of 1200 Hz
 *   "1" = 2 cycles of 2400 Hz
 *   Serial: 1 start bit + 8 data bits (LSB first) + 2 stop bits
 *
 * Leader tones (synthesized, not stored in file):
 *   Long header: ~4 seconds of 2400 Hz before first block
 *   Short header: ~2 seconds of 2400 Hz before subsequent blocks
 *
 * Systems: MSX, MSX2, MSX2+, MSX turboR, Spectravideo SVI-318/328.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import {
  halfPeriodTStates,
  encodeFskCycles,
  encodeSerialByte,
} from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";
import { assertTapeBudget, assertTransitionCount } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";

const MSX_CAS_HEADER = [0x1f, 0xa6, 0xde, 0xba, 0xcc, 0x13, 0x7d, 0x74];

const ZERO_FREQ = 1200;
const ONE_FREQ = 2400;
const BAUD_RATE = 1200;
const LONG_HEADER_MS = 4000;
const SHORT_HEADER_MS = 2000;

function casMsxToTransitions(data: Uint8Array, clockHz: number): Transition[] {
  if (data.length < 8) return [];

  const zeroHalf = halfPeriodTStates(clockHz, ZERO_FREQ);
  const oneHalf = halfPeriodTStates(clockHz, ONE_FREQ);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  function generateLeader(durationMs: number) {
    const leaderBits = Math.round((durationMs / 1000) * BAUD_RATE);
    // Eight bytes of file are a marker, and every marker is seconds of leader.
    for (let i = 0; i < leaderBits; i++) {
      assertTransitionCount(transitions.length);
      ({ tState, level } = encodeFskCycles(transitions, tState, level, oneHalf, 2));
    }
  }

  function encodeByte(byte: number) {
    assertTransitionCount(transitions.length);
    ({ tState, level } = encodeSerialByte(
      transitions, byte, tState, level,
      zeroHalf, oneHalf, 1, 2,
      { bitOrder: "lsb", startBits: 1, stopBits: 2, parity: "none" },
    ));
  }

  // Find all leader pattern positions
  const leaderPositions: number[] = [];
  for (let i = 0; i <= data.length - 8; i++) {
    let match = true;
    for (let j = 0; j < 8; j++) {
      if (data[i + j] !== MSX_CAS_HEADER[j]) { match = false; break; }
    }
    if (match) leaderPositions.push(i);
  }

  if (leaderPositions.length === 0) {
    // No leader patterns — treat entire file as raw data with long header
    generateLeader(LONG_HEADER_MS);
    for (let i = 0; i < data.length; i++) encodeByte(data[i]);
    assertTapeBudget(transitions.length, tState, clockHz);
    return transitions;
  }

  // Process each segment
  for (let seg = 0; seg < leaderPositions.length; seg++) {
    const leaderPos = leaderPositions[seg];
    const nextLeaderPos = seg + 1 < leaderPositions.length
      ? leaderPositions[seg + 1]
      : data.length;

    // Generate leader tone
    const isFirst = seg === 0;
    generateLeader(isFirst ? LONG_HEADER_MS : SHORT_HEADER_MS);

    // Encode the leader pattern bytes themselves
    for (let j = 0; j < 8; j++) encodeByte(MSX_CAS_HEADER[j]);

    // Encode data bytes after the leader pattern
    const dataStart = leaderPos + 8;
    for (let i = dataStart; i < nextLeaderPos; i++) {
      encodeByte(data[i]);
    }
    assertTapeBudget(transitions.length, tState, clockHz);
  }

  return transitions;
}

/** Detect MSX CAS by 8-byte signature */
function detectCasMsx(data: Uint8Array): boolean {
  if (data.length < 8) return false;
  for (let i = 0; i < 8; i++) {
    if (data[i] !== MSX_CAS_HEADER[i]) return false;
  }
  return true;
}

export const casMsxFormat: CassetteFormat = {
  id: "cas-msx",
  name: "CAS (MSX / Spectravideo)",
  extensions: [".cas", ".svi"],
  priority: 80, // Has distinctive 8-byte magic
  detect: detectCasMsx,
  toTransitions: casMsxToTransitions,
};
