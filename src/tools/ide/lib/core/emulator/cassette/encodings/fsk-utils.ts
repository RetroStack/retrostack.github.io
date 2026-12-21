/**
 * Shared FSK (Frequency-Shift Keying) utilities for cassette tape encodings.
 *
 * Many retro systems use variations of FSK modulation where bits are
 * encoded as different-frequency tone bursts. This module provides
 * reusable building blocks for encoding and decoding FSK signals.
 *
 * Used by: KCS, CUTS, BBC Micro, Acorn Atom, MSX, BASICODE, Dragon/CoCo,
 *          Atari 8-bit, TI-99/4, COSMAC VIP/ELF, and others.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

// ─── Encoding helpers ──────────────────────────────────────────────

/** Compute T-state half-period from clock rate and frequency */
export function halfPeriodTStates(clockHz: number, frequencyHz: number): number {
  return Math.round(clockHz / (2 * frequencyHz));
}

/**
 * Generate N full cycles of a square wave at the given half-period.
 * Each cycle = 2 transitions (one toggle up, one toggle down).
 * Returns updated tState and level.
 */
export function encodeFskCycles(
  transitions: Transition[],
  tState: number,
  level: boolean,
  halfPeriod: number,
  nCycles: number,
): { tState: number; level: boolean } {
  for (let i = 0; i < nCycles * 2; i++) {
    level = !level;
    tState += halfPeriod;
    transitions.push({ tState, level });
  }
  return { tState, level };
}

/**
 * Encode a single bit as FSK tone bursts.
 *   "0" = zeroCycles full cycles at zeroHalfPeriod
 *   "1" = oneCycles  full cycles at oneHalfPeriod
 */
export function encodeFskBit(
  transitions: Transition[],
  bit: boolean,
  tState: number,
  level: boolean,
  zeroHalfPeriod: number,
  oneHalfPeriod: number,
  zeroCycles: number,
  oneCycles: number,
): { tState: number; level: boolean } {
  if (bit) {
    return encodeFskCycles(transitions, tState, level, oneHalfPeriod, oneCycles);
  } else {
    return encodeFskCycles(transitions, tState, level, zeroHalfPeriod, zeroCycles);
  }
}

/** Parity calculation */
export function parityBit(byte: number, mode: "even" | "odd"): boolean {
  let count = 0;
  for (let i = 0; i < 8; i++) {
    if ((byte >> i) & 1) count++;
  }
  return mode === "even" ? (count & 1) === 1 : (count & 1) === 0;
}

/**
 * Encode a byte as a serial frame with configurable framing:
 *   [start bits] [data bits] [parity bit?] [stop bits]
 *
 * @param bitOrder  'lsb' = LSB first (KCS, BBC, Atari), 'msb' = MSB first (TRS-80, Apple)
 * @param startBits Number of start bits (value 0/false)
 * @param stopBits  Number of stop bits (value 1/true)
 * @param parity    'none', 'even', or 'odd'
 */
export function encodeSerialByte(
  transitions: Transition[],
  byte: number,
  tState: number,
  level: boolean,
  zeroHalfPeriod: number,
  oneHalfPeriod: number,
  zeroCycles: number,
  oneCycles: number,
  options: {
    bitOrder: "msb" | "lsb";
    startBits: number;
    stopBits: number;
    parity: "none" | "even" | "odd";
    /** How many bits of the byte are sent, from the low one up: 8 unless given. Parity is of those. */
    dataBits?: number;
  },
): { tState: number; level: boolean } {
  const dataBits = options.dataBits ?? 8;
  // Start bits (always 0)
  for (let i = 0; i < options.startBits; i++) {
    ({ tState, level } = encodeFskBit(
      transitions, false, tState, level,
      zeroHalfPeriod, oneHalfPeriod, zeroCycles, oneCycles,
    ));
  }

  // Data bits
  if (options.bitOrder === "lsb") {
    for (let bit = 0; bit < dataBits; bit++) {
      const b = ((byte >> bit) & 1) === 1;
      ({ tState, level } = encodeFskBit(
        transitions, b, tState, level,
        zeroHalfPeriod, oneHalfPeriod, zeroCycles, oneCycles,
      ));
    }
  } else {
    for (let bit = dataBits - 1; bit >= 0; bit--) {
      const b = ((byte >> bit) & 1) === 1;
      ({ tState, level } = encodeFskBit(
        transitions, b, tState, level,
        zeroHalfPeriod, oneHalfPeriod, zeroCycles, oneCycles,
      ));
    }
  }

  // Parity bit
  if (options.parity !== "none") {
    const p = parityBit(byte & ((1 << dataBits) - 1), options.parity);
    ({ tState, level } = encodeFskBit(
      transitions, p, tState, level,
      zeroHalfPeriod, oneHalfPeriod, zeroCycles, oneCycles,
    ));
  }

  // Stop bits (always 1)
  for (let i = 0; i < options.stopBits; i++) {
    ({ tState, level } = encodeFskBit(
      transitions, true, tState, level,
      zeroHalfPeriod, oneHalfPeriod, zeroCycles, oneCycles,
    ));
  }

  return { tState, level };
}

/**
 * Encode a leader/pilot tone: a continuous run of identical bits.
 * Used for clock synchronization at the start of tape data.
 */
export function encodeLeader(
  transitions: Transition[],
  tState: number,
  level: boolean,
  halfPeriod: number,
  cyclesPerBit: number,
  totalBits: number,
): { tState: number; level: boolean } {
  for (let i = 0; i < totalBits; i++) {
    ({ tState, level } = encodeFskCycles(transitions, tState, level, halfPeriod, cyclesPerBit));
  }
  return { tState, level };
}

// ─── Decoding helpers ──────────────────────────────────────────────

/**
 * Measure half-cycle durations from transitions.
 * Returns array of durations in T-states between consecutive transitions.
 */
export function measureHalfCycles(transitions: Transition[]): number[] {
  const durations: number[] = [];
  for (let i = 0; i < transitions.length - 1; i++) {
    durations.push(transitions[i + 1].tState - transitions[i].tState);
  }
  return durations;
}

/**
 * Classify half-cycle durations as short (true) or long (false)
 * using a threshold midpoint.
 */
export function classifyHalfCycles(
  durations: number[],
  threshold: number,
): boolean[] {
  return durations.map((d) => d < threshold);
}

/**
 * Assemble bits into bytes.
 * @param bits     Array of booleans (true = 1, false = 0)
 * @param start    Start index in the bits array
 * @param bitOrder 'msb' or 'lsb'
 * @returns Uint8Array of assembled bytes
 */
export function bitsToBytes(
  bits: boolean[],
  start: number,
  bitOrder: "msb" | "lsb",
): Uint8Array {
  const byteCount = Math.floor((bits.length - start) / 8);
  const result = new Uint8Array(byteCount);
  for (let j = 0; j < byteCount; j++) {
    let byte = 0;
    for (let k = 0; k < 8; k++) {
      if (bits[start + j * 8 + k]) {
        if (bitOrder === "msb") {
          byte |= 1 << (7 - k);
        } else {
          byte |= 1 << k;
        }
      }
    }
    result[j] = byte;
  }
  return result;
}

/**
 * Find a sync pattern in a bit stream.
 * @returns Index of the first bit AFTER the matched pattern, or -1 if not found.
 */
export function findSyncPattern(
  bits: boolean[],
  pattern: boolean[],
): number {
  for (let j = 0; j <= bits.length - pattern.length; j++) {
    let match = true;
    for (let k = 0; k < pattern.length; k++) {
      if (bits[j + k] !== pattern[k]) {
        match = false;
        break;
      }
    }
    if (match) return j + pattern.length;
  }
  return -1;
}

/**
 * How many times the length that parts the two tones a half cycle is, to be
 * silence. The low tone's own is never twice it.
 */
const SILENCE_FACTOR = 3;

/**
 * The bits of an FSK tape, from its half cycles: a short one is the high
 * tone, which is a 1.
 *
 * A run of one tone is as many bits as it is long, to the nearest whole bit,
 * so the count starts afresh at every change of tone. Half cycles used to be
 * taken in fixed groups from the first one on. A leader that is not a whole
 * number of groups, which is any real one, put every group after it across
 * two bits: a UEF's data was read after a carrier of two cycles and not
 * after one of three.
 *
 * A null is a silence, which is no bit and ends the run before it.
 */
export function bitsFromRuns(isShort: (boolean | null)[], halfCyclesPerOne: number, halfCyclesPerZero: number): boolean[] {
  const bits: boolean[] = [];
  for (let start = 0; start < isShort.length; ) {
    const tone = isShort[start];
    let end = start + 1;
    while (end < isShort.length && isShort[end] === tone) end++;
    if (tone !== null) {
      const count = Math.round((end - start) / (tone ? halfCyclesPerOne : halfCyclesPerZero));
      for (let n = 0; n < count; n++) bits.push(tone);
    }
    start = end;
  }
  return bits;
}

/**
 * Decode serial-framed FSK data from half-cycle durations.
 *
 * This handles the common case of:
 *   - Classifying half-cycles as short/long
 *   - Grouping them into bits (based on cycles-per-bit ratios)
 *   - Stripping start/stop framing and checking the parity bit, when there is one
 *   - Assembling into bytes
 *
 * @param durations Raw half-cycle durations from measureHalfCycles()
 * @param shortThreshold Duration below which a half-cycle is "short" (high freq)
 * @param zeroCycles How many full cycles represent a "0" bit
 * @param oneCycles  How many full cycles represent a "1" bit
 * @param options    Framing options for deserialization
 */
export function decodeFskSerialFrames(
  durations: number[],
  shortThreshold: number,
  zeroCycles: number,
  oneCycles: number,
  options: {
    bitOrder: "msb" | "lsb";
    startBits: number;
    stopBits: number;
    parity: "none" | "even" | "odd";
  },
): { bytes: Uint8Array; parityErrors: number } {
  // Classify half-cycles. One far longer than the low tone's is the silence
  // between two blocks of a tape, and is no bit of either.
  const isShort = durations.map((duration) => (duration > shortThreshold * SILENCE_FACTOR ? null : duration < shortThreshold));

  // Group half-cycles into bits:
  //   "0" bit = zeroCycles full cycles = zeroCycles*2 consecutive long (false) half-cycles
  //   "1" bit = oneCycles  full cycles = oneCycles*2  consecutive short (true) half-cycles
  const bits = bitsFromRuns(isShort, oneCycles * 2, zeroCycles * 2);

  // Strip framing and assemble bytes.
  //
  // This used to chop the bit stream into fixed frames starting at bit 0, which decoded
  // the multi-thousand-bit leader tone as data and left every frame boundary arbitrary.
  // Async serial framing is self-synchronising: the line idles at mark ("1"), each byte
  // opens with a space ("0") start bit, and closes with mark stop bits. So: hunt for a
  // start bit, read one frame, then hunt again — which also tolerates inter-byte gaps.
  const parityBits = options.parity !== "none" ? 1 : 0;
  const frameBits = options.startBits + 8 + parityBits + options.stopBits;
  const bytes: number[] = [];
  let parityErrors = 0;

  let pos = 0;
  while (pos + frameBits <= bits.length) {
    // Skip idle mark until a start bit (space) appears.
    if (bits[pos]) {
      pos++;
      continue;
    }

    // Candidate frame: every start bit must be a space, every stop bit a mark. A frame
    // that fails this is a false sync inside the leader, so advance by one and retry
    // rather than consuming it.
    let framed = true;
    for (let s = 0; s < options.startBits; s++) {
      if (bits[pos + s]) { framed = false; break; }
    }
    if (framed) {
      const stopStart = pos + options.startBits + 8 + parityBits;
      for (let s = 0; s < options.stopBits; s++) {
        if (!bits[stopStart + s]) { framed = false; break; }
      }
    }
    if (!framed) {
      pos++;
      continue;
    }

    const dataStart = pos + options.startBits;
    let byte = 0;
    for (let k = 0; k < 8; k++) {
      if (bits[dataStart + k]) {
        byte |= options.bitOrder === "msb" ? 1 << (7 - k) : 1 << k;
      }
    }
    // The parity bit used to be skipped unread, so a tape read with the wrong setting, or
    // a damaged frame, decoded as clean data. The byte is kept; the caller gets the count.
    if (options.parity !== "none" && bits[dataStart + 8] !== parityBit(byte, options.parity)) {
      parityErrors++;
    }
    bytes.push(byte);
    pos += frameBits;
  }

  return { bytes: new Uint8Array(bytes), parityErrors };
}

/** The frames' bytes alone, for the encodings that declare no parity. */
export function decodeFskSerialBytes(
  ...args: Parameters<typeof decodeFskSerialFrames>
): Uint8Array {
  return decodeFskSerialFrames(...args).bytes;
}

// ─── Pulse-based helpers (non-FSK, used by ZX Spectrum / Commodore) ─

/**
 * Generate a single pulse (one transition) after the given duration.
 * Returns updated tState and toggled level.
 */
export function encodePulse(
  transitions: Transition[],
  tState: number,
  level: boolean,
  duration: number,
): { tState: number; level: boolean } {
  level = !level;
  tState += duration;
  transitions.push({ tState, level });
  return { tState, level };
}

/**
 * Generate one whole cycle of the given duration: an edge half way through
 * it and another at its end, which leaves the level where it was. A
 * Commodore pulse is one of these, measured from one fall of the line to
 * the next.
 */
export function encodeCycle(
  transitions: Transition[],
  tState: number,
  level: boolean,
  duration: number,
): { tState: number; level: boolean } {
  transitions.push({ tState: tState + Math.round(duration / 2), level: !level });
  transitions.push({ tState: tState + duration, level });
  return { tState: tState + duration, level };
}

/**
 * Encode a silence/gap of the given duration in T-states.
 * Advances tState without generating any transitions.
 */
export function encodeGap(tState: number, durationTStates: number): number {
  return tState + durationTStates;
}

/**
 * Scale T-states from one clock rate to another.
 * Used when a format (e.g. TZX) specifies timing at a reference clock
 * that differs from the emulated machine's clock.
 */
export function scaleTStates(
  tStates: number,
  sourceClockHz: number,
  targetClockHz: number,
): number {
  if (sourceClockHz === targetClockHz) return tStates;
  return Math.round(tStates * (targetClockHz / sourceClockHz));
}
