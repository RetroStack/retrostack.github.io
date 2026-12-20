/**
 * CAS file format parser — MSX and Spectravideo SVI-318/328.
 *
 * MSX CAS files contain raw cassette data with in-stream leader patterns.
 * The file signature doubles as the first leader pattern.
 *
 * Header / leader pattern: 1F A6 DE BA CC 13 7D 74 (8 bytes). It stands for
 * the silence and the tone before a block, and is not itself on the tape.
 *
 * Tape encoding: MSX KCS variant at 1200 baud
 *   "0" = 1 cycle of 1200 Hz
 *   "1" = 2 cycles of 2400 Hz
 *   Serial: 1 start bit + 8 data bits (LSB first) + 2 stop bits
 *
 * Leader tones (synthesized, not stored in file), as openMSX's CasImage
 * places them:
 *   Long: 2 seconds of silence, then ~4 seconds of 2400 Hz, before a file's
 *     header block (ten D3, D0 or EA bytes and a name) and before a block
 *     that belongs to no file
 *   Short: 1 second of silence, then ~2 seconds of 2400 Hz, before the
 *     block or blocks that are the file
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
const LONG_SILENCE_MS = 2000;
const SHORT_SILENCE_MS = 1000;

/** What a file's header block opens with, ten times over: a tokenised program, a binary, or text. */
const BASIC_FILE = 0xd3;
const BINARY_FILE = 0xd0;
const ASCII_FILE = 0xea;
/** The byte that ends a text file, somewhere in its last block. */
const END_OF_TEXT = 0x1a;

function casMsxToTransitions(data: Uint8Array, clockHz: number): Transition[] {
  if (data.length < 8) return [];

  const zeroHalf = halfPeriodTStates(clockHz, ZERO_FREQ);
  const oneHalf = halfPeriodTStates(clockHz, ONE_FREQ);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  function generateLeader(durationMs: number, silenceMs = 0) {
    tState += Math.round((silenceMs / 1000) * clockHz);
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

  // What the blocks still to come are part of: the one block after a program's
  // or a binary's header, or every block of a text file up to its end mark.
  let fileBlocks: "none" | "one" | "text" = "none";

  // Process each segment
  for (let seg = 0; seg < leaderPositions.length; seg++) {
    const dataStart = leaderPositions[seg] + 8;
    const dataEnd = seg + 1 < leaderPositions.length ? leaderPositions[seg + 1] : data.length;

    // The marker stands for the silence and the tone. Its eight bytes were
    // put on the tape as well, ahead of the block's own.
    const kind = dataEnd - dataStart >= 10 ? data[dataStart] : -1;
    const opensFile =
      (kind === BASIC_FILE || kind === BINARY_FILE || kind === ASCII_FILE) &&
      data.subarray(dataStart, dataStart + 10).every((byte) => byte === kind);
    if (opensFile || fileBlocks === "none") {
      // A file's header block, or a block that is part of no file. Only the
      // tape's first block had the long tone; every file's header has it.
      generateLeader(LONG_HEADER_MS, LONG_SILENCE_MS);
      fileBlocks = !opensFile ? "none" : kind === ASCII_FILE ? "text" : "one";
    } else {
      generateLeader(SHORT_HEADER_MS, SHORT_SILENCE_MS);
      const ended = fileBlocks === "one" || data.subarray(dataStart, dataEnd).includes(END_OF_TEXT);
      if (ended) fileBlocks = "none";
    }

    for (let i = dataStart; i < dataEnd; i++) {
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
