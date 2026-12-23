/**
 * Decimation filters for chip audio.
 *
 * The sound chips run at their real clock rate — roughly 985 kHz for a SID,
 * 222 kHz for an AY's internal divider — and their square waves only change on a
 * clock edge, exactly as the hardware does. Getting from there to 44.1 or 48 kHz
 * is the single biggest factor in whether chip emulation sounds right: sampling a
 * square wave without band-limiting folds every harmonic above Nyquist back down
 * as inharmonic aliasing. That is the metallic, faintly detuned "cheap emulator"
 * sound, and it is worst exactly where chip music lives — high leads and fast
 * arpeggios.
 *
 * Two stages, because one sharp filter at a 20:1 ratio is far more expensive than
 * two cheaper ones for the same stopband:
 *
 *   chip rate ──▶ half-band cascade (2:1 each) ──▶ windowed-sinc fractional ──▶ output rate
 *
 * Half-band filters have every other coefficient at zero, so a 2:1 step costs
 * about a quarter of its tap count in multiplies. The fractional stage then
 * handles the leftover non-integer ratio.
 *
 * There is deliberately no BLEP (band-limited step) correction here. BLEP exists
 * to band-limit waveforms generated *at* the output rate; generating at chip rate
 * and decimating is both more accurate — the hardware really does quantise its
 * edges to the clock — and simpler.
 */

/**
 * Filter quality. Trades stopband depth and transition width against cost.
 *
 * Export always renders at `maximum` regardless of the playback setting: files
 * are the canonical rendition and are not produced in real time.
 */
export type QualityTier = "fast" | "accurate" | "maximum";

interface TierSpec {
  /** Half-band tap count. Must be odd. */
  halfBandTaps: number;
  /** Taps either side of centre in the fractional stage. */
  fractionalHalfWidth: number;
  /** Kaiser window beta. Higher is a deeper stopband and a wider transition. */
  beta: number;
}

const TIER_SPECS: Record<QualityTier, TierSpec> = {
  fast: { halfBandTaps: 15, fractionalHalfWidth: 8, beta: 6 },
  accurate: { halfBandTaps: 31, fractionalHalfWidth: 16, beta: 8 },
  maximum: { halfBandTaps: 63, fractionalHalfWidth: 32, beta: 9 },
};

/** Sub-phase resolution of the fractional stage's kernel table. */
const PHASE_COUNT = 512;

/**
 * Zeroth-order modified Bessel function of the first kind.
 *
 * Only needed to build Kaiser windows. The series converges quickly for the
 * beta range used here, so a fixed iteration cap is safe.
 */
function besselI0(x: number): number {
  let sum = 1;
  let term = 1;
  const halfX = x / 2;
  for (let i = 1; i < 50; i++) {
    term *= (halfX / i) * (halfX / i);
    sum += term;
    if (term < sum * 1e-16) break;
  }
  return sum;
}

/** Normalised sinc, `sin(pi x) / (pi x)`, with the removable singularity filled in. */
function sinc(x: number): number {
  if (x === 0) return 1;
  const piX = Math.PI * x;
  return Math.sin(piX) / piX;
}

/**
 * Kaiser-windowed lowpass FIR.
 *
 * `cutoff` is in cycles per sample, so 0.25 is a quarter of the sample rate.
 * `taps` must be odd so the filter has an exact centre and linear phase.
 */
export function designKaiserLowpass(taps: number, cutoff: number, beta: number): Float64Array {
  if (taps % 2 === 0) {
    throw new Error(`designKaiserLowpass: tap count must be odd, got ${taps}`);
  }

  const coefficients = new Float64Array(taps);
  const center = (taps - 1) / 2;
  const normaliser = besselI0(beta);

  let sum = 0;
  for (let i = 0; i < taps; i++) {
    const offset = i - center;
    const ratio = offset / center;
    const window = besselI0(beta * Math.sqrt(Math.max(0, 1 - ratio * ratio))) / normaliser;
    const value = 2 * cutoff * sinc(2 * cutoff * offset) * window;
    coefficients[i] = value;
    sum += value;
  }

  // Normalise to unity DC gain so cascading stages does not change level.
  for (let i = 0; i < taps; i++) {
    coefficients[i] /= sum;
  }
  return coefficients;
}

/**
 * 2:1 decimating half-band FIR.
 *
 * Consumes two input samples per output sample. State carries across calls, so
 * rendering in chunks produces the same result as one long pass.
 */
export class HalfBandDecimator {
  private readonly coefficients: Float64Array;
  private readonly history: Float64Array;
  private historyIndex = 0;
  private phase = 0;

  constructor(taps: number, beta: number) {
    this.coefficients = designKaiserLowpass(taps, 0.25, beta);
    this.history = new Float64Array(taps);
  }

  /**
   * Feed one input sample. Returns the output sample on every second call and
   * `null` otherwise.
   */
  push(sample: number): number | null {
    const taps = this.coefficients.length;
    this.history[this.historyIndex] = sample;
    this.historyIndex = (this.historyIndex + 1) % taps;

    this.phase ^= 1;
    if (this.phase === 1) return null;

    let accumulator = 0;
    let index = this.historyIndex;
    for (let i = taps - 1; i >= 0; i--) {
      accumulator += this.coefficients[i] * this.history[index];
      index = (index + 1) % taps;
    }
    return accumulator;
  }

  reset(): void {
    this.history.fill(0);
    this.historyIndex = 0;
    this.phase = 0;
  }
}

/**
 * Arbitrary-ratio decimating resampler using a windowed-sinc kernel.
 *
 * The kernel is precomputed at {@link PHASE_COUNT} sub-phases and interpolated
 * between them, so an output at any fractional input position costs one
 * convolution and no transcendental calls.
 *
 * When decimating, the kernel cutoff moves down to the *output* Nyquist rather
 * than the input's — otherwise the stage would alias everything it was supposed
 * to remove.
 */
export class FractionalResampler {
  private readonly kernel: Float64Array;
  private readonly halfWidth: number;
  private readonly step: number;
  private readonly history: Float64Array;
  private readonly historyLength: number;
  private writeIndex = 0;
  private available = 0;
  private position = 0;

  constructor(inputRate: number, outputRate: number, halfWidth: number, beta: number) {
    if (outputRate > inputRate) {
      throw new Error("FractionalResampler: output rate must not exceed input rate");
    }

    this.halfWidth = halfWidth;
    this.step = inputRate / outputRate;
    this.historyLength = halfWidth * 2 + 2;
    this.history = new Float64Array(this.historyLength);

    // Cutoff at the output Nyquist, expressed in input-rate cycles per sample.
    const cutoff = 0.5 / this.step;
    const normaliser = besselI0(beta);
    const taps = halfWidth * 2;
    this.kernel = new Float64Array(PHASE_COUNT * taps);

    for (let phase = 0; phase < PHASE_COUNT; phase++) {
      const fraction = phase / PHASE_COUNT;
      let sum = 0;
      for (let tap = 0; tap < taps; tap++) {
        // Distance from the interpolation point to this tap's sample.
        const offset = tap - halfWidth + 1 - fraction;
        const ratio = offset / halfWidth;
        const window = besselI0(beta * Math.sqrt(Math.max(0, 1 - ratio * ratio))) / normaliser;
        const value = 2 * cutoff * sinc(2 * cutoff * offset) * window;
        this.kernel[phase * taps + tap] = value;
        sum += value;
      }
      // Normalise each phase independently: an un-normalised kernel makes the
      // output amplitude wobble at the phase-cycle rate, which is audible.
      for (let tap = 0; tap < taps; tap++) {
        this.kernel[phase * taps + tap] /= sum;
      }
    }
  }

  /** Input samples that must still be pushed before `count` more outputs exist. */
  inputNeededFor(count: number): number {
    const required = this.position + count * this.step + this.halfWidth + 1;
    return Math.max(0, Math.ceil(required - this.available));
  }

  push(sample: number): void {
    this.history[this.writeIndex] = sample;
    this.writeIndex = (this.writeIndex + 1) % this.historyLength;
    this.available++;
  }

  /**
   * Emit the next output sample if enough input has arrived, otherwise `null`.
   *
   * Advances the fractional read position by one output step on success.
   */
  read(): number | null {
    const taps = this.halfWidth * 2;
    const needed = this.position + this.halfWidth + 1;
    if (needed >= this.available) return null;

    const base = Math.floor(this.position);
    const fraction = this.position - base;
    const phase = Math.min(PHASE_COUNT - 1, Math.floor(fraction * PHASE_COUNT));
    const kernelOffset = phase * taps;

    // Oldest sample still in the ring, in absolute input-sample terms.
    const oldest = this.available - this.historyLength;
    let accumulator = 0;
    for (let tap = 0; tap < taps; tap++) {
      const absolute = base + tap - this.halfWidth + 1;
      if (absolute < oldest || absolute >= this.available) continue;
      const slot = (this.writeIndex + this.historyLength - (this.available - absolute)) % this.historyLength;
      accumulator += this.kernel[kernelOffset + tap] * this.history[slot];
    }

    this.position += this.step;

    // Keep the position from growing without bound over a long render.
    if (this.position > this.historyLength * 4) {
      const shift = Math.floor(this.position) - this.halfWidth - 1;
      this.position -= shift;
      this.available -= shift;
    }

    return accumulator;
  }

  reset(): void {
    this.history.fill(0);
    this.writeIndex = 0;
    this.available = 0;
    this.position = 0;
  }
}

/**
 * Full chip-rate to output-rate decimator: a half-band cascade followed by the
 * fractional stage.
 *
 * The cascade runs while the intermediate rate would stay at or above twice the
 * output rate, leaving the fractional stage a gentle ratio to handle.
 */
export class ChipDecimator {
  private readonly halfBands: HalfBandDecimator[] = [];
  private readonly fractional: FractionalResampler;
  readonly inputRate: number;
  readonly outputRate: number;
  readonly intermediateRate: number;

  constructor(inputRate: number, outputRate: number, quality: QualityTier = "accurate") {
    if (!Number.isFinite(inputRate) || inputRate <= 0) {
      throw new Error(`ChipDecimator: invalid input rate ${inputRate}`);
    }
    if (!Number.isFinite(outputRate) || outputRate <= 0) {
      throw new Error(`ChipDecimator: invalid output rate ${outputRate}`);
    }
    if (outputRate > inputRate) {
      throw new Error("ChipDecimator: output rate must not exceed input rate");
    }

    const spec = TIER_SPECS[quality];
    this.inputRate = inputRate;
    this.outputRate = outputRate;

    let rate = inputRate;
    while (rate / 2 >= outputRate * 2) {
      this.halfBands.push(new HalfBandDecimator(spec.halfBandTaps, spec.beta));
      rate /= 2;
    }
    this.intermediateRate = rate;
    this.fractional = new FractionalResampler(rate, outputRate, spec.fractionalHalfWidth, spec.beta);
  }

  /** Input samples at the chip rate needed to produce `count` more outputs. */
  inputNeededFor(count: number): number {
    return this.fractional.inputNeededFor(count) * 2 ** this.halfBands.length;
  }

  /** Feed one chip-rate sample through the cascade into the fractional stage. */
  push(sample: number): void {
    let value: number | null = sample;
    for (const stage of this.halfBands) {
      value = stage.push(value);
      if (value === null) return;
    }
    this.fractional.push(value);
  }

  /** Next output sample, or `null` if more input is needed. */
  read(): number | null {
    return this.fractional.read();
  }

  /**
   * Convenience block form: push `input`, reading out as it goes, up to
   * `output.length` samples. Returns how many were written.
   *
   * Read after every push, not once after the whole block: the last stage
   * keeps only the few samples its filter spans, so a block pushed whole had
   * overwritten all but its tail before anything was read, and came out as
   * near-silence.
   */
  processBlock(input: Float32Array, output: Float32Array): number {
    let written = 0;
    for (let i = 0; i < input.length; i++) {
      this.push(input[i]);
      while (written < output.length) {
        const sample = this.fractional.read();
        if (sample === null) break;
        output[written++] = sample;
      }
    }
    return written;
  }

  reset(): void {
    for (const stage of this.halfBands) stage.reset();
    this.fractional.reset();
  }
}
