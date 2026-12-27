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
import { encodeCycle, parityBit } from "./fsk-utils";
import { counted, type CheckedDecode } from "./checked-decode";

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

/** A byte as it was read off the tape, and whether its parity bit agrees with it. */
export interface C64Frame {
  byte: number;
  parityOk: boolean;
}

type Pulse = "S" | "M" | "L";

/**
 * Classify all pulses. A pulse runs from one falling edge to the next, as
 * the datasette's read line is measured; the first one starts with the tape.
 */
function pulsesOf(transitions: Transition[], clockHz: number): Pulse[] {
  const S = usToTStates(SHORT_US, clockHz);
  const M = usToTStates(MEDIUM_US, clockHz);
  const L = usToTStates(LONG_US, clockHz);
  // Thresholds between S/M and M/L
  const smThreshold = (S + M) / 2;
  const mlThreshold = (M + L) / 2;

  const pulses: Pulse[] = [];
  let lastFall = 0;
  for (const edge of transitions) {
    if (edge.level) continue;
    const dur = edge.tState - lastFall;
    lastFall = edge.tState;
    if (dur < smThreshold) pulses.push("S");
    else if (dur < mlThreshold) pulses.push("M");
    else pulses.push("L");
  }
  return pulses;
}

/** One copy of the data, from `from` to its end marker: its bytes with their parity, and where the next copy would start. */
function readCopy(pulses: Pulse[], from: number): { frames: C64Frame[]; next: number } {
  const frames: C64Frame[] = [];
  let i = from;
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
        // M + S is a 1; S + M is a 0, and the bit stays 0.
        if (pulses[i] === "M" && pulses[i + 1] === "S") byte |= 1 << bit;
        i += 2;
      }
      // The parity bit, odd, which used to be stepped over unread.
      const parity = pulses[i] === "M" && pulses[i + 1] === "S";
      i += 2;
      frames.push({ byte, parityOk: parity === parityBit(byte, "odd") });
      continue;
    }

    // End marker: L + S. This copy stops here.
    if (p1 === "L" && p2 === "S") {
      i += 2;
      break;
    }

    i++;
  }
  // Skip the 9 sync bytes if present
  return { frames: frames.length > SYNC_BYTES ? frames.slice(SYNC_BYTES) : frames, next: i };
}

/** The countdown before each copy of the data. */
const SYNC_BYTES = 9;

/**
 * Decode Commodore pulse-width transitions back to raw bytes: the first copy
 * of the data, as it was read.
 */
export function c64Decode(transitions: Transition[], clockHz: number): Uint8Array {
  if (transitions.length < 4) return new Uint8Array(0);
  return Uint8Array.from(readCopy(pulsesOf(transitions, clockHz), 0).frames, (frame) => frame.byte);
}

/**
 * The same bytes where the tape is sound. The data is on the tape twice, each
 * byte with a parity bit: the parity was never read, and the decoder stopped
 * before the second copy. A byte that fails its parity in the first copy is
 * now taken from the second.
 */
export function c64DecodeChecked(transitions: Transition[], clockHz: number): CheckedDecode {
  if (transitions.length < 4) return { bytes: new Uint8Array(0), problems: [] };
  const pulses = pulsesOf(transitions, clockHz);
  const first = readCopy(pulses, 0);
  const second = readCopy(pulses, first.next);
  return c64Copies(first.frames, second.frames.length > 0 ? second.frames : null);
}

/** The data from its two copies, the second null where the tape has only one. */
export function c64Copies(first: C64Frame[], second: C64Frame[] | null): CheckedDecode {
  const bytes = Uint8Array.from(first, (frame) => frame.byte);
  const mended: number[] = [];
  const lost: number[] = [];
  const alone: number[] = [];
  const differ: number[] = [];
  first.forEach((frame, at) => {
    const other = second?.[at];
    if (frame.parityOk) {
      if (other?.parityOk && other.byte !== frame.byte) differ.push(at);
    } else if (other?.parityOk) {
      bytes[at] = other.byte;
      mended.push(at);
    } else (other ? lost : alone).push(at);
  });

  const one = (list: number[]) => list.length === 1;
  const at = (list: number[]) => `(the first at offset ${list[0]})`;
  const problems: string[] = [];
  if (mended.length > 0) problems.push(`${counted(mended.length, "byte")} failed ${one(mended) ? "its" : "their"} parity check in the first copy and ${one(mended) ? "was" : "were"} taken from the second ${at(mended)}.`);
  if (lost.length > 0) problems.push(`${counted(lost.length, "byte")} ${one(lost) ? "fails its" : "fail their"} parity check in both copies ${at(lost)}.`);
  if (alone.length > 0) problems.push(`${counted(alone.length, "byte")} ${one(alone) ? "fails its" : "fail their"} parity check, and the tape has no second copy to take ${one(alone) ? "it" : "them"} from ${at(alone)}.`);
  if (differ.length > 0) problems.push(`The two copies differ at ${counted(differ.length, "byte")} that ${one(differ) ? "passes its" : "pass their"} parity check in both ${at(differ)}.`);
  if (second && second.length !== first.length) problems.push(`The two copies are of different lengths: ${counted(first.length, "byte")} and ${second.length.toLocaleString("en-US")}.`);
  return { bytes, problems };
}
