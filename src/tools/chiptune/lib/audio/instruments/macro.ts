/**
 * Tracker-style macro tables.
 *
 * A macro is one value per engine tick — volume, arpeggio offset, pitch bend,
 * pulse width — with optional loop and release points. This is how chip music
 * has always shaped a note: not a smooth ADSR curve but a short list of numbers
 * stepped through at the video frame rate.
 *
 * Playback follows three phases:
 *
 * - **Attack**: step through from index 0.
 * - **Sustain**: on reaching the end (or the release point), either repeat from
 *   `loopStart` or hold the last value.
 * - **Release**: once the note is gated off, jump to `releaseStart` and step on
 *   from there, holding the final value at the end.
 *
 * A macro with no release point ignores note-off entirely and keeps sustaining,
 * which is what a looping arpeggio wants.
 */

import type { Macro } from "@/tools/chiptune/lib/types";

/** An empty macro — no steps, so it contributes nothing. */
export const EMPTY_MACRO: Macro = { steps: [], loopStart: null, releaseStart: null };

/** Build a macro from a step list, with optional loop and release indices. */
export function macro(steps: number[], loopStart: number | null = null, releaseStart: number | null = null): Macro {
  return { steps, loopStart, releaseStart };
}

/** A macro that holds one value forever. */
export function constantMacro(value: number): Macro {
  return { steps: [value], loopStart: 0, releaseStart: null };
}

/**
 * Linear ramp between two values over `ticks` steps, holding the end.
 *
 * Useful for the decay shapes most percussion presets are built from.
 */
export function rampMacro(from: number, to: number, ticks: number): Macro {
  const steps: number[] = [];
  for (let tick = 0; tick < Math.max(1, ticks); tick++) {
    const position = ticks <= 1 ? 1 : tick / (ticks - 1);
    steps.push(Math.round(from + (to - from) * position));
  }
  return { steps, loopStart: null, releaseStart: null };
}

/**
 * Value of a macro at a point in a note's life.
 *
 * `tick` counts engine ticks since the note started. `releaseTick` counts ticks
 * since it was gated off, or is `null` while the note is still held.
 */
export function macroValueAt(macroTable: Macro, tick: number, releaseTick: number | null): number {
  const { steps, loopStart, releaseStart } = macroTable;
  if (steps.length === 0) return 0;

  if (releaseTick !== null && releaseStart !== null && releaseStart < steps.length) {
    const index = Math.min(releaseStart + releaseTick, steps.length - 1);
    return steps[Math.max(0, index)];
  }

  // While held, the table runs only as far as the release point, if there is one.
  const sustainEnd = releaseStart !== null && releaseStart > 0 ? releaseStart : steps.length;

  if (tick < sustainEnd) return steps[tick];

  if (loopStart !== null && loopStart >= 0 && loopStart < sustainEnd) {
    const loopLength = sustainEnd - loopStart;
    return steps[loopStart + ((tick - sustainEnd) % loopLength)];
  }

  return steps[sustainEnd - 1];
}

/** Whether a macro has any effect at all. */
export function isMacroActive(macroTable: Macro | null | undefined): boolean {
  return macroTable !== null && macroTable !== undefined && macroTable.steps.length > 0;
}
