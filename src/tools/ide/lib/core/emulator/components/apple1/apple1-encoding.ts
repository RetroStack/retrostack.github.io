/**
 * Apple 1 ACI (Apple Cassette Interface) tape encoding and decoding.
 *
 * The format is whatever the card's ROM writes: it makes every phase with a
 * delay loop and then toggles the output. The phase lengths below were taken
 * from the ROM itself, run in this emulator at the Apple I's 1.022727 MHz
 * with every toggle recorded:
 *
 *   - a header of 64 × 256 phases of 592 cycles (about 860 Hz, 9.5 seconds);
 *   - a start bit: a short phase of 180 cycles, then one of 238;
 *   - the bytes, most significant bit first, each bit as two equal phases:
 *     473 cycles each for a 1 (about 1 kHz), 238 each for a 0 (about 2 kHz).
 *
 * The ROM's first phase of a byte runs a little short (461, 226; 477 for the
 * very first) for the work it does between bytes, which is why a bit is read
 * by the length of its whole cycle, as the ROM reads it.
 *
 * A 1 is the long cycle. This had it the other way round, and a decoder that
 * looked for a header of short cycles: it could not read its own tapes, and a
 * real Apple I read them with every bit inverted.
 */

import { assertTransitionCount } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

/** The Apple I's clock, which the phase lengths are counted in. */
const REFERENCE_CLOCK_HZ = 1022727;
const HEADER_PHASES = 64 * 256;
/** A decoder wants this many header phases before it believes a short one is the start bit. */
const HEADER_PHASES_NEEDED = 16;

/** Phase lengths in cycles of `clockHz`. */
function timings(clockHz: number) {
  const scale = clockHz / REFERENCE_CLOCK_HZ;
  return {
    header: Math.round(592 * scale),
    start: Math.round(180 * scale),
    zero: Math.round(238 * scale),
    one: Math.round(473 * scale),
  };
}

/** Encode raw data bytes as the transitions the ACI's ROM writes for them. */
export function apple1Encode(data: Uint8Array, clockHz: number): Transition[] {
  const t = timings(clockHz);
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  function phase(length: number) {
    level = !level;
    tState += length;
    transitions.push({ tState, level });
  }

  for (let i = 0; i < HEADER_PHASES; i++) phase(t.header);

  phase(t.start);
  phase(t.zero);

  for (const byte of data) {
    // Any file no tape format claims is played through here, and may be megabytes.
    assertTransitionCount(transitions.length);
    for (let bit = 7; bit >= 0; bit--) {
      const length = (byte >> bit) & 1 ? t.one : t.zero;
      phase(length);
      phase(length);
    }
  }

  return transitions;
}

/** Decode the transitions of an ACI tape back to its data bytes. */
export function apple1Decode(transitions: Transition[], clockHz: number): Uint8Array {
  const t = timings(clockHz);
  const phases: number[] = [];
  for (let i = 1; i < transitions.length; i++) phases.push(transitions[i].tState - transitions[i - 1].tState);

  // The start bit: the first short phase after a run of header ones. The phase
  // after it is its second half; the data begins with the one after that.
  const shortPhase = (t.zero + t.one) / 2;
  let headerRun = 0;
  let dataStart = -1;
  for (let i = 0; i < phases.length; i++) {
    if (phases[i] >= shortPhase) headerRun++;
    else if (headerRun >= HEADER_PHASES_NEEDED) {
      dataStart = i + 2;
      break;
    } else headerRun = 0;
  }
  if (dataStart < 0) return new Uint8Array(0);

  // A bit is a whole cycle, long for a 1. A byte the tape ends inside is dropped.
  const longCycle = t.zero + t.one;
  const result = new Uint8Array(Math.max(0, Math.floor((phases.length - dataStart) / 16)));
  for (let i = 0; i < result.length; i++) {
    let byte = 0;
    for (let bit = 0; bit < 8; bit++) {
      const at = dataStart + (i * 8 + bit) * 2;
      byte = (byte << 1) | (phases[at] + phases[at + 1] > longCycle ? 1 : 0);
    }
    result[i] = byte;
  }
  return result;
}
