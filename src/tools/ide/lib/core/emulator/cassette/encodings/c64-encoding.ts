/**
 * Commodore 64 / VIC-20 / C16 / Plus/4 cassette encoding.
 *
 * Uses a triple pulse-width modulation scheme (NOT frequency-shift keying).
 * A pulse is one whole cycle, high for half of it and low for the other, and
 * the datasette measures it from one falling edge to the next:
 *   Short  pulse: 352 µs (2840 Hz; TAP value ~0x30)
 *   Medium pulse: 512 µs (1953 Hz; TAP value ~0x42)
 *   Long   pulse: 672 µs (1488 Hz; TAP value ~0x56)
 *
 * Bit encoding:
 *   "0" = Short + Medium pulse pair
 *   "1" = Medium + Short pulse pair
 *   New data marker = Long + Medium
 *   End of data marker = Long + Short
 *
 * Each byte: LSB first, preceded by a new-data marker, 8 data bit-pairs,
 * followed by a parity bit. Data is stored twice for error correction.
 *
 * Systems: Commodore PET, VIC-20, C64, C128, C16, Plus/4.
 *
 * Reference clocks:
 *   C64 PAL:  985,248 Hz
 *   C64 NTSC: 1,022,727 Hz
 *   VIC-20 PAL: 1,108,405 Hz
 *   VIC-20 NTSC: 1,022,727 Hz
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { encodeCycle } from "./fsk-utils";

/**
 * Pulse durations in microseconds (platform-independent reference): whole
 * cycles. These were the half-cycles, 176, 256 and 336, each written as a
 * single edge: a tape twice too fast for a datasette.
 */
const SHORT_US = 352;
const MEDIUM_US = 512;
const LONG_US = 672;

/** Convert microseconds to T-states at the given clock rate */
function usToTStates(us: number, clockHz: number): number {
  return Math.round((us / 1_000_000) * clockHz);
}

/**
 * Encode raw bytes into Commodore pulse-width modulated transitions.
 *
 * Format: leader → each byte (new-data marker + 8 bits + parity) → end marker
 * Data is written twice for redundancy.
 */
export function c64Encode(data: Uint8Array, clockHz: number): Transition[] {
  const S = usToTStates(SHORT_US, clockHz);
  const M = usToTStates(MEDIUM_US, clockHz);
  const L = usToTStates(LONG_US, clockHz);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  function pulse(duration: number) {
    ({ tState, level } = encodeCycle(transitions, tState, level, duration));
  }

  function encodeBitPair(bit: boolean) {
    if (bit) {
      pulse(M); pulse(S); // "1" = medium + short
    } else {
      pulse(S); pulse(M); // "0" = short + medium
    }
  }

  function encodeNewDataMarker() {
    pulse(L); pulse(M); // long + medium
  }

  function encodeEndMarker() {
    pulse(L); pulse(S); // long + short
  }

  // Leader: ~10000 short pulses (~3.5 seconds)
  const leaderPulses = Math.round(3500000 / SHORT_US);
  for (let i = 0; i < leaderPulses; i++) {
    pulse(S);
  }

  // Sync pattern: 9 bytes of countdown (0x89, 0x88, ... 0x81)
  // followed by marker bytes
  const syncBytes = [0x89, 0x88, 0x87, 0x86, 0x85, 0x84, 0x83, 0x82, 0x81];

  // Encode data twice (redundancy copies)
  for (let copy = 0; copy < 2; copy++) {
    // Sync bytes
    for (const syncByte of syncBytes) {
      encodeNewDataMarker();
      let parity = 1; // odd parity
      for (let bit = 0; bit < 8; bit++) {
        const b = ((syncByte >> bit) & 1) === 1;
        encodeBitPair(b);
        if (b) parity ^= 1;
      }
      encodeBitPair(parity === 1);
    }

    // Data bytes
    for (let i = 0; i < data.length; i++) {
      encodeNewDataMarker();
      let parity = 1; // odd parity
      for (let bit = 0; bit < 8; bit++) {
        const b = ((data[i] >> bit) & 1) === 1;
        encodeBitPair(b);
        if (b) parity ^= 1;
      }
      encodeBitPair(parity === 1);
    }

    // End of data marker
    encodeEndMarker();

    // Inter-copy gap: short leader between redundancy copies
    if (copy === 0) {
      for (let i = 0; i < 100; i++) pulse(S);
    }
  }

  return transitions;
}

/**
 * Decode Commodore pulse-width transitions back to raw bytes.
 *
 * Classifies pulses as S/M/L, finds bit pairs, strips framing.
 */
export function c64Decode(transitions: Transition[], clockHz: number): Uint8Array {
  if (transitions.length < 4) return new Uint8Array(0);

  const S = usToTStates(SHORT_US, clockHz);
  const M = usToTStates(MEDIUM_US, clockHz);
  const L = usToTStates(LONG_US, clockHz);

  // Thresholds between S/M and M/L
  const smThreshold = (S + M) / 2;
  const mlThreshold = (M + L) / 2;

  // Classify all pulses. A pulse runs from one falling edge to the next, as
  // the datasette's read line is measured; the first one starts with the tape.
  type PulseType = "S" | "M" | "L";
  const pulses: PulseType[] = [];
  let lastFall = 0;
  for (const edge of transitions) {
    if (edge.level) continue;
    const dur = edge.tState - lastFall;
    lastFall = edge.tState;
    if (dur < smThreshold) pulses.push("S");
    else if (dur < mlThreshold) pulses.push("M");
    else pulses.push("L");
  }

  // Find bit pairs and decode bytes
  const bytes: number[] = [];
  let i = 0;

  while (i < pulses.length - 1) {
    const p1 = pulses[i];
    const p2 = pulses[i + 1];

    // New data marker: L + M
    if (p1 === "L" && p2 === "M") {
      i += 2;
      // Read 8 data bits + 1 parity bit = 9 bit-pairs = 18 pulses
      if (i + 18 > pulses.length) break;

      let byte = 0;
      for (let bit = 0; bit < 8; bit++) {
        const b1 = pulses[i];
        const b2 = pulses[i + 1];
        if (b1 === "M" && b2 === "S") {
          byte |= 1 << bit; // "1"
        }
        // else S + M = "0", byte bit stays 0
        i += 2;
      }
      i += 2; // skip parity bit-pair
      bytes.push(byte);
      continue;
    }

    // End marker: L + S — stop decoding this copy
    if (p1 === "L" && p2 === "S") {
      break;
    }

    i++;
  }

  // Skip the 9 sync bytes if present
  const syncLen = 9;
  if (bytes.length > syncLen) {
    return new Uint8Array(bytes.slice(syncLen));
  }
  return new Uint8Array(bytes);
}
