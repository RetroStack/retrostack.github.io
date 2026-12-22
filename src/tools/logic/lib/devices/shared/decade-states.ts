/**
 * Where a decade counter goes from each of its sixteen states.
 *
 * The four flip-flops of a decade counter take any value at a preset, and
 * the six past 9 are states of the part like the other ten: it shows what
 * was loaded, and its sheet's state diagram says how each gets back into 0
 * to 9, within two counts for every part here. The models clamped a preset
 * to 9 or took it modulo 10, and so showed a value nobody had loaded.
 *
 * Each table is one state diagram as printed. Index: the state. Value: the
 * state after one count.
 */

const COUNT_UP = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const COUNT_DOWN = [9, 0, 1, 2, 3, 4, 5, 6, 7, 8];

/** 74LS160A and 162A (Motorola, FAST and LS TTL Data, 5-279), and the 74LS168 counting up (National, 1989, 2-202). */
export const SYNCHRONOUS_DECADE_UP: readonly number[] = [...COUNT_UP, 11, 4, 13, 4, 15, 0];

/** The 74LS168 counting down (National, LS/S/TTL Logic Databook 1989, 2-202). */
export const SYNCHRONOUS_DECADE_DOWN: readonly number[] = [...COUNT_DOWN, 1, 10, 3, 12, 5, 14];

/** 74LS190 and 192 counting up (Motorola, FAST and LS TTL Data, 5-342 and 5-352). */
export const UP_DOWN_DECADE_UP: readonly number[] = [...COUNT_UP, 11, 6, 13, 4, 15, 2];

/** 74LS190 and 192 counting down: every state past 9 to the one below it. */
export const UP_DOWN_DECADE_DOWN: readonly number[] = [...COUNT_DOWN, 9, 10, 11, 12, 13, 14];

/**
 * The divide-by-5 section of the 74LS196 (National, 1989, 2-254): 5, 6 and 7
 * go to 1, 2 and 3. With the divide-by-2 flip-flop clocking it, that is the
 * sheet's BCD diagram: 10 to 11 to 2, 12 to 13 to 4, 14 to 15 to 6.
 */
export const DIVIDE_BY_5: readonly number[] = [1, 2, 3, 4, 0, 1, 2, 3];

/** The two sections of a '176 or '196 as one decade counter: a count toggles the low bit, and its fall clocks the divide-by-5. */
export const BIQUINARY_DECADE: readonly number[] = Array.from({ length: 16 }, (_, state) =>
  state & 1 ? DIVIDE_BY_5[state >> 1]! << 1 : state | 1,
);

/** Where both the low and the high bit are set: the terminal count 9, and the 11, 13 and 15 a carry gate of two inputs also takes for it. */
export const isQ0AndQ3 = (state: number): boolean => (state & 9) === 9;
