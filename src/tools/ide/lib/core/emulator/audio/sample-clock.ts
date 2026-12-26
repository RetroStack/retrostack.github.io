/**
 * The emulator's sound is made in the worker, a frame at a time, at one rate
 * for every machine. The page plays it at that rate; the browser converts.
 */
export const EMULATOR_AUDIO_RATE = 44100;

/**
 * How many samples a stretch of the machine's clock is worth.
 *
 * A frame is seldom a whole number of samples, so what is left of one is
 * carried into the next: over any run of frames the samples handed over are
 * exactly the time that passed.
 */
export class SampleClock {
  /** Ticks short of the next sample, scaled by the sample rate: always less than `clockHz`. */
  private remainder = 0;

  constructor(
    private readonly clockHz: number,
    private readonly sampleRate = EMULATOR_AUDIO_RATE,
  ) {}

  /** Start again from a sample's edge, as a sound that begins after a silence does. */
  restart(): void {
    this.remainder = 0;
  }

  /** How many samples fall in the next `ticks` of the machine's clock. */
  count(ticks: number): number {
    const total = this.remainder + ticks * this.sampleRate;
    const count = Math.floor(total / this.clockHz);
    this.remainder = total - count * this.clockHz;
    return count;
  }

  /**
   * The samples that fall in the next `ticks` of the machine's clock: for
   * each, how many ticks into the stretch it begins. The first begins where
   * the last stretch's unfinished sample left off.
   */
  advance(ticks: number): Float64Array {
    const start = this.remainder;
    const count = this.count(ticks);
    const at = new Float64Array(count);
    // Sample n ends when (n + 1) * clockHz has built up, and begins a sample earlier: before this stretch, for the first of them.
    for (let n = 0; n < count; n++) at[n] = Math.max(0, (n * this.clockHz - start) / this.sampleRate);
    return at;
  }
}
