/**
 * Apple 1 ACI (Apple Cassette Interface) FSK encoding/decoding.
 *
 * The ACI uses frequency-shift keying:
 *   "0" bit = 1 cycle at ~1 kHz (two long half-periods)
 *   "1" bit = 1 cycle at ~2 kHz (two short half-periods)
 *
 * Tape format (write):
 *   - 10-second header of asymmetric ~1 kHz cycles
 *   - Short start-bit phase (marks beginning of data)
 *   - Data bytes, 8 bits each MSB first, with a start bit before each byte
 *
 * Timing derived from the ACI firmware delay loops at 1.022727 MHz:
 *   - Short half-period (2 kHz phase): ~(44) × 5 = 220 cycles
 *   - Long half-period  (1 kHz phase): ~(44+47) × 5 = 455 cycles
 *   - Header first phase: ~(66+47) × 5 = 565 cycles
 *   - Header second phase: ~(44+47) × 5 = 455 cycles
 *   - Start bit first phase: ~(30+47) × 5 = 385 cycles (shorter than header)
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

/** Half-period durations in T-states for Apple 1 ACI */
function timings(clockHz: number) {
  // Scale from 1.022727 MHz reference
  const scale = clockHz / 1022727;
  return {
    headerLong: Math.round(565 * scale),   // first phase of header cycle
    headerShort: Math.round(455 * scale),  // second phase of header cycle
    startBit: Math.round(385 * scale),     // first phase of start bit
    halfZero: Math.round(455 * scale),     // half-period for "0" bit (~1 kHz)
    halfOne: Math.round(220 * scale),      // half-period for "1" bit (~2 kHz)
  };
}

/** Encode raw data bytes into ACI-format FSK transitions */
export function apple1Encode(data: Uint8Array, clockHz: number): Transition[] {
  const t = timings(clockHz);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  function flip(delay: number) {
    level = !level;
    tState += delay;
    transitions.push({ tState, level });
  }

  // Header: 64 × 256 = 16384 asymmetric cycles at ~1 kHz (~10 seconds)
  const headerCycles = 64 * 256;
  for (let i = 0; i < headerCycles; i++) {
    flip(t.headerLong);
    flip(t.headerShort);
  }

  // Start bit: short first phase + normal second phase
  flip(t.startBit);
  flip(t.halfZero);

  // Data bytes, MSB first
  for (let i = 0; i < data.length; i++) {
    const byte = data[i];
    for (let bit = 7; bit >= 0; bit--) {
      const isOne = ((byte >> bit) & 1) === 1;
      if (isOne) {
        // "1" = 2 kHz: two short half-periods
        flip(t.halfOne);
        flip(t.halfOne);
      } else {
        // "0" = 1 kHz: two long half-periods
        flip(t.halfZero);
        flip(t.halfZero);
      }
    }
  }

  return transitions;
}

/** Decode ACI-format FSK transitions back to raw data bytes */
export function apple1Decode(transitions: Transition[], clockHz: number): Uint8Array {
  if (transitions.length < 4) return new Uint8Array(0);

  const t = timings(clockHz);
  // Threshold between short (2kHz) and long (1kHz) half-periods
  const threshold = (t.halfZero + t.halfOne) / 2;

  // Measure half-cycle durations and classify as short or long
  const halfCycles: boolean[] = []; // true = short (1 bit), false = long (0 bit)
  for (let i = 0; i < transitions.length - 1; i++) {
    const duration = transitions[i + 1].tState - transitions[i].tState;
    halfCycles.push(duration < threshold);
  }

  // Each bit = 2 half-cycles of same type. Pair them up into bits.
  const bits: boolean[] = [];
  let i = 0;
  while (i < halfCycles.length - 1) {
    // Both halves should be the same type; use the first to classify
    bits.push(halfCycles[i]); // true = "1", false = "0"
    i += 2;
  }

  // Find the transition from header (all-1 bits) to start bit (a 0-like pattern)
  // The header produces "1" bits. The start bit is shorter than header but
  // longer than a "1" data bit — it shows up as a pattern break.
  // Look for the first "0" bit after a run of "1" bits.
  let dataStart = -1;
  let onesRun = 0;
  for (let j = 0; j < bits.length; j++) {
    if (bits[j]) {
      onesRun++;
    } else {
      if (onesRun > 20) {
        // Found the end of the header — this "0" is the start bit
        dataStart = j + 1; // data starts after start bit
        break;
      }
      onesRun = 0;
    }
  }

  if (dataStart < 0) return new Uint8Array(0);

  // Assemble remaining bits into bytes (MSB first)
  const byteCount = Math.floor((bits.length - dataStart) / 8);
  const result = new Uint8Array(byteCount);
  for (let j = 0; j < byteCount; j++) {
    let byte = 0;
    for (let k = 0; k < 8; k++) {
      if (bits[dataStart + j * 8 + k]) {
        byte |= 1 << (7 - k);
      }
    }
    result[j] = byte;
  }

  return result;
}
