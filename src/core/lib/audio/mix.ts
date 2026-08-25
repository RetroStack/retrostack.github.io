/**
 * Mix-bus primitives shared by every audio path: panning, DC removal, soft
 * limiting and level metering.
 *
 * Sound chips are mono — the AY's "stereo" modes and a SID's output are both a
 * single signal per voice — so stereo happens here, at the mix bus, not inside
 * the chips.
 *
 * Everything operates in-place on `Float32Array` where it can. These run once
 * per sample over multi-minute renders, so they avoid allocation and stay
 * branch-light.
 */

/** Default DC blocker corner. Low enough to be inaudible, high enough to settle fast. */
export const DEFAULT_DC_BLOCK_HZ = 20;

/** Level above which the soft limiter starts compressing. Below this it is transparent. */
export const SOFT_LIMIT_THRESHOLD = 0.8;

/**
 * Constant-power pan gains for a mono source.
 *
 * `pan` runs -1 (hard left) to 0 (centre) to +1 (hard right). Constant power
 * rather than linear, so a source swept across the field keeps a steady
 * loudness instead of dipping in the middle; centre sits at ~0.707 per side.
 */
export function panGains(pan: number): [number, number] {
  const clamped = pan < -1 ? -1 : pan > 1 ? 1 : pan;
  const angle = ((clamped + 1) * Math.PI) / 4;
  return [Math.cos(angle), Math.sin(angle)];
}

/**
 * One-pole DC blocker: `y[n] = x[n] - x[n-1] + R * y[n-1]`.
 *
 * Real machines have an output capacitor, and several chip behaviours — the
 * SID's volume-register offset above all — produce a large DC step that would
 * otherwise eat headroom and thump on every note. Stateful, so one instance
 * per channel, carried across render chunks.
 */
export class DcBlocker {
  private readonly coefficient: number;
  private lastInput = 0;
  private lastOutput = 0;

  constructor(sampleRate: number, cutoffHz: number = DEFAULT_DC_BLOCK_HZ) {
    this.coefficient = 1 - (2 * Math.PI * cutoffHz) / sampleRate;
  }

  process(sample: number): number {
    const output = sample - this.lastInput + this.coefficient * this.lastOutput;
    this.lastInput = sample;
    this.lastOutput = output;
    return output;
  }

  processBuffer(buffer: Float32Array): void {
    for (let i = 0; i < buffer.length; i++) {
      buffer[i] = this.process(buffer[i]);
    }
  }

  reset(): void {
    this.lastInput = 0;
    this.lastOutput = 0;
  }
}

/**
 * Soft-clip a single sample.
 *
 * Transparent below `SOFT_LIMIT_THRESHOLD`, then compresses smoothly and
 * approaches ±1 asymptotically. Three voices summing to more than unity is
 * normal on these chips, and hard clipping there sounds like a fault rather
 * than like loudness.
 */
export function softLimit(sample: number): number {
  const magnitude = Math.abs(sample);
  if (magnitude <= SOFT_LIMIT_THRESHOLD) return sample;

  const headroom = 1 - SOFT_LIMIT_THRESHOLD;
  const excess = (magnitude - SOFT_LIMIT_THRESHOLD) / headroom;
  const limited = SOFT_LIMIT_THRESHOLD + headroom * Math.tanh(excess);
  return sample < 0 ? -limited : limited;
}

/** Apply {@link softLimit} across a buffer in place. */
export function applySoftLimiter(buffer: Float32Array): void {
  for (let i = 0; i < buffer.length; i++) {
    buffer[i] = softLimit(buffer[i]);
  }
}

/** Hard clamp to [-1, 1] in place, for paths that must not exceed full scale. */
export function clampBuffer(buffer: Float32Array): void {
  for (let i = 0; i < buffer.length; i++) {
    const value = buffer[i];
    buffer[i] = value > 1 ? 1 : value < -1 ? -1 : value;
  }
}

/**
 * Add a mono source into a stereo pair with per-side gains.
 *
 * `destLeft`/`destRight` are accumulators — this adds rather than assigns, so
 * tracks can be summed one at a time without an intermediate buffer.
 */
export function mixMonoInto(
  destLeft: Float32Array,
  destRight: Float32Array,
  source: Float32Array,
  gainLeft: number,
  gainRight: number,
): void {
  const length = Math.min(source.length, destLeft.length, destRight.length);
  for (let i = 0; i < length; i++) {
    const sample = source[i];
    destLeft[i] += sample * gainLeft;
    destRight[i] += sample * gainRight;
  }
}

/** Peak absolute value, for level meters and clip detection. */
export function peakLevel(buffer: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < buffer.length; i++) {
    const magnitude = Math.abs(buffer[i]);
    if (magnitude > peak) peak = magnitude;
  }
  return peak;
}

/** Root-mean-square level, for the meters' average reading. */
export function rmsLevel(buffer: Float32Array): number {
  if (buffer.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) {
    sum += buffer[i] * buffer[i];
  }
  return Math.sqrt(sum / buffer.length);
}

/** Linear amplitude to decibels, floored so silence returns a finite number. */
export function amplitudeToDb(amplitude: number, floorDb = -100): number {
  if (amplitude <= 0) return floorDb;
  const db = 20 * Math.log10(amplitude);
  return db < floorDb ? floorDb : db;
}
