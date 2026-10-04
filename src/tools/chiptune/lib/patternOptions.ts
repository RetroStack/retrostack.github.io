/**
 * The choices the pattern toolbar offers.
 *
 * One list for the toolbar and the agent's tools, so an agent can only pick
 * what the toolbar can.
 *
 * @module tools/chiptune/lib/patternOptions
 */

/** Note lengths offered, in rows: fractions of a beat up to multiples of a bar. */
export const NOTE_LENGTH_STEPS = [1, 2, 4, 8, 16, 32] as const;

/** Pattern lengths worth offering, in rows: one to eight bars at the usual subdivision. */
export const PATTERN_LENGTHS = [4, 8, 16, 32, 48, 64, 96, 128] as const;
