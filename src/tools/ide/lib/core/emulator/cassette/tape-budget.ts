/**
 * How much signal a tape image may describe.
 *
 * A tape image describes a signal, and some of its blocks describe far more
 * of it than they take to write: five bytes of TZX are a tone of 65,535
 * pulses, and four bytes of UEF are a silence of any length. The parsers
 * build the signal as they read, on the page's thread or the emulator's, so
 * what a file may ask for is counted here.
 *
 * Both limits sit well above any real tape. A C90 holds 45 minutes a side,
 * and a side of the fastest loader is a few million signal changes.
 */

/** The most signal changes a tape may decode to. */
export const MAX_TAPE_TRANSITIONS = 20_000_000;
/** The longest a tape may run, in seconds. */
export const MAX_TAPE_SECONDS = 4 * 60 * 60;

/** Refuse a tape that would run longer than any does. For a writer, before it makes room for the audio. */
export function assertTapeDuration(seconds: number): void {
  if (seconds > MAX_TAPE_SECONDS) {
    throw new Error(`The tape is longer than ${MAX_TAPE_SECONDS / 3600} hours, which no tape is`);
  }
}

/**
 * Refuse a tape that has grown past either limit. For a parser, after each
 * block: one block can only add so much, so a tape is stopped a block late at
 * the most.
 */
export function assertTapeBudget(transitionCount: number, tState: number, clockHz: number): void {
  if (transitionCount > MAX_TAPE_TRANSITIONS) {
    throw new Error(`The tape decodes to more than ${MAX_TAPE_TRANSITIONS.toLocaleString("en-US")} signal changes, which no tape holds`);
  }
  assertTapeDuration(tState / clockHz);
}
