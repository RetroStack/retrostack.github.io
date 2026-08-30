/**
 * Seeded pseudo-random number generator.
 *
 * The defragmentation simulation has to be reproducible: given a seed, the
 * cluster map and the whole event sequence must come out identical every
 * time, or none of it can be asserted in a test. `Math.random` is therefore
 * not usable anywhere in this subsystem.
 *
 * mulberry32 is the choice because it is a single 32-bit word of state, has
 * no seeding ceremony, and passes gjrand for the sequence lengths involved
 * here (tens of thousands of draws, not billions).
 *
 * @module core/screensaver/lib/rng
 */

/** One generator. Mutated in place by every draw. */
export interface RngState {
  /** The 32-bit state word. */
  s: number;
}

/**
 * Create a generator from a seed.
 *
 * Any integer works; the state is coerced to 32 bits on the first draw.
 */
export function createRng(seed: number): RngState {
  return { s: seed | 0 };
}

/**
 * The next value in [0, 1).
 *
 * This is the only place the algorithm lives - every other draw below is
 * expressed in terms of it.
 */
export function nextFloat(rng: RngState): number {
  rng.s = (rng.s + 0x6d2b79f5) | 0;
  let t = Math.imul(rng.s ^ (rng.s >>> 15), 1 | rng.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** The next integer in [0, maxExclusive). Returns 0 for a non-positive bound. */
export function nextInt(rng: RngState, maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  return Math.floor(nextFloat(rng) * maxExclusive);
}

/** The next integer in [lo, hi], inclusive at both ends. */
export function nextRange(rng: RngState, lo: number, hi: number): number {
  if (hi <= lo) return lo;
  return lo + nextInt(rng, hi - lo + 1);
}

/**
 * A generator whose stream is independent of its parent's.
 *
 * The audio layer jitters its click timing, and it must be able to do so
 * without consuming draws from the simulation's generator - otherwise
 * muting the sound would change the cluster map, and the determinism
 * guarantee above would quietly be a lie.
 */
export function forkRng(rng: RngState, salt: number): RngState {
  return createRng((rng.s ^ Math.imul(salt, 0x9e3779b1)) | 0);
}
