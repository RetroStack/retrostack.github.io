/**
 * MOS 6581/8580 oscillator and waveform generator.
 *
 * Each of the three voices is a 24-bit phase accumulator advanced once per chip
 * cycle by the 16-bit frequency register. The four waveforms are all read off
 * that accumulator:
 *
 * - **Sawtooth** is simply its top 12 bits.
 * - **Triangle** folds the accumulator around its MSB, then takes 12 bits.
 * - **Pulse** compares the top 12 bits against the 12-bit pulse width.
 * - **Noise** is a 23-bit LFSR clocked from accumulator bit 19, with eight of its
 *   bits scattered into the output.
 *
 * **Ring modulation** folds the triangle on this voice's MSB XOR the previous
 * voice's, and **hard sync** resets this voice's accumulator when the
 * previous voice's accumulator wraps. Both are wired between adjacent voices in
 * hardware — voice 0 reads voice 2, voice 1 reads voice 0, voice 2 reads voice 1
 * — which is why using either costs a voice.
 *
 * ## Combined waveforms
 *
 * Selecting more than one waveform does not mix them. The selector outputs share
 * one 12-bit bus, so the lines fight: the result is roughly their bitwise AND,
 * much quieter than either alone and full of gaps.
 *
 * The accurate approach is a table sampled from a physical chip, and the widely
 * used ones come from reSID, which is GPL-2.0 — copying them would relicense
 * this repository. So this models the mechanism instead: take the wire-AND, then
 * let charge bleed between adjacent bus lines before the DAC reads them. Two
 * parameters, both stated below, and tables generated from them at load.
 *
 * That reproduces the character — a large drop in level and a gapped spectrum —
 * but not a real chip's exact sample values. Sampling a physical 6581 under a
 * compatible licence is on the follow-ups ledger.
 */

/** Accumulator width. */
const ACCUMULATOR_MASK = 0xffffff;

/** Bit 23, the accumulator's MSB — the fold point for triangle and sync. */
const ACCUMULATOR_MSB = 0x800000;

/** Waveform outputs are 12 bits wide. */
export const WAVEFORM_MAX = 0xfff;
const WAVEFORM_BITS = 12;

/** Noise LFSR is 23 bits, with taps at 22 and 17. */
const NOISE_MASK = 0x7fffff;

/** Control register bits. */
export const CONTROL_GATE = 0x01;
export const CONTROL_SYNC = 0x02;
export const CONTROL_RING = 0x04;
export const CONTROL_TEST = 0x08;
export const CONTROL_TRIANGLE = 0x10;
export const CONTROL_SAWTOOTH = 0x20;
export const CONTROL_PULSE = 0x40;
export const CONTROL_NOISE = 0x80;

/**
 * How strongly an adjacent bus line pulls on its neighbour, and how many times
 * that exchange is applied. Higher values mean a softer, quieter combination.
 */
const BUS_BLEED = 0.42;
const BUS_BLEED_PASSES = 2;

/**
 * Apply the bus-bleed model to a 12-bit wire-AND result.
 *
 * Each line is nudged toward the average of its neighbours, then the lines are
 * read back as a weighted sum. Lines at the ends of the bus have one neighbour,
 * so they hold their value more strongly — which is why the top bit survives
 * better than the middle ones.
 */
function bleedBus(anded: number): number {
  const lines = new Float64Array(WAVEFORM_BITS);
  for (let bit = 0; bit < WAVEFORM_BITS; bit++) {
    lines[bit] = (anded >> bit) & 1;
  }

  const next = new Float64Array(WAVEFORM_BITS);
  for (let pass = 0; pass < BUS_BLEED_PASSES; pass++) {
    for (let bit = 0; bit < WAVEFORM_BITS; bit++) {
      const low = bit > 0 ? lines[bit - 1] : lines[bit];
      const high = bit < WAVEFORM_BITS - 1 ? lines[bit + 1] : lines[bit];
      next[bit] = lines[bit] + BUS_BLEED * ((low + high) / 2 - lines[bit]);
    }
    lines.set(next);
  }

  let value = 0;
  for (let bit = 0; bit < WAVEFORM_BITS; bit++) {
    value += lines[bit] * (1 << bit);
  }
  return Math.max(0, Math.min(WAVEFORM_MAX, Math.round(value)));
}

/**
 * The bus model's answer for every 12-bit input, worked out once.
 *
 * A pulse combined with a sawtooth or a triangle asked `bleedBus` afresh on
 * every chip cycle the pulse was high: two arrays and two passes over the
 * twelve lines, about a million times a second for each voice. Its answer
 * depends on nothing but its input.
 */
const BLEED_TABLE = (() => {
  const table = new Uint16Array(WAVEFORM_MAX + 1);
  for (let anded = 0; anded <= WAVEFORM_MAX; anded++) table[anded] = bleedBus(anded);
  return table;
})();

/**
 * Combination table for sawtooth plus triangle, the one pairing where both
 * inputs are full 12-bit waveforms.
 *
 * Indexed by `(saw << 12) | tri` would need 16M entries, so instead the table is
 * built over the accumulator's top 12 bits: for a given saw value the triangle
 * value is determined, which makes one 4096-entry table enough.
 */
const SAW_TRIANGLE_TABLE = (() => {
  const table = new Uint16Array(WAVEFORM_MAX + 1);
  for (let top = 0; top <= WAVEFORM_MAX; top++) {
    const saw = top;
    // Triangle from the same accumulator position, without ring modulation.
    const folded = top >= 0x800 ? (top ^ 0xfff) : top;
    const triangle = (folded << 1) & WAVEFORM_MAX;
    table[top] = BLEED_TABLE[saw & triangle];
  }
  return table;
})();

export interface SidOscillatorState {
  accumulator: number;
  noiseLfsr: number;
  control: number;
}

/**
 * One SID voice's oscillator.
 *
 * Holds no envelope or filter state — those are separate stages — so this can be
 * tested against register values alone.
 */
export class SidOscillator {
  accumulator = 0;
  private previousAccumulator = 0;
  noiseLfsr = 0x7ffff8;
  frequency = 0;
  pulseWidth = 0;
  control = 0;

  reset(): void {
    this.accumulator = 0;
    this.previousAccumulator = 0;
    // A zero LFSR would lock up; the hardware powers on with a non-zero pattern.
    this.noiseLfsr = 0x7ffff8;
    this.frequency = 0;
    this.pulseWidth = 0;
    this.control = 0;
  }

  get testBitSet(): boolean {
    return (this.control & CONTROL_TEST) !== 0;
  }

  /** True when this voice's accumulator wrapped on the last clock. */
  get wrapped(): boolean {
    return (this.previousAccumulator & ACCUMULATOR_MSB) === 0 && (this.accumulator & ACCUMULATOR_MSB) !== 0;
  }

  /**
   * Advance the phase accumulator by one chip cycle.
   *
   * `syncSourceWrapped` comes from the previous voice; with SYNC set, its wrap
   * restarts this oscillator, which is what produces the harsh metallic timbre
   * hard sync is used for.
   */
  clock(syncSourceWrapped: boolean): void {
    this.previousAccumulator = this.accumulator;

    if (this.testBitSet) {
      // TEST holds the oscillator at zero and reloads the noise register, which
      // is how a driver silences and re-seeds a voice.
      this.accumulator = 0;
      this.noiseLfsr = 0x7ffff8;
      return;
    }

    this.accumulator = (this.accumulator + this.frequency) & ACCUMULATOR_MASK;

    if ((this.control & CONTROL_SYNC) !== 0 && syncSourceWrapped) {
      this.accumulator = 0;
    }

    // The noise register shifts on the rising edge of accumulator bit 19.
    const bit19Before = (this.previousAccumulator >> 19) & 1;
    const bit19After = (this.accumulator >> 19) & 1;
    if (bit19Before === 0 && bit19After === 1) {
      const feedback = ((this.noiseLfsr >> 22) ^ (this.noiseLfsr >> 17)) & 1;
      this.noiseLfsr = ((this.noiseLfsr << 1) | feedback) & NOISE_MASK;
    }
  }

  /** Top 12 bits of the accumulator — the sawtooth, and the pulse comparator input. */
  private get top12(): number {
    return (this.accumulator >> 12) & WAVEFORM_MAX;
  }

  sawtooth(): number {
    return this.top12;
  }

  /**
   * Triangle, folded around the MSB.
   *
   * With ring modulation the fold is on this voice's MSB XOR the *previous
   * voice's*: the triangle turns over each time the other voice's top bit
   * changes, which is what makes a plain triangle a clangorous bell. With the
   * other voice at rest it is the plain triangle. (The source's bit alone, in
   * place of this voice's, never folds at all: a sawtooth an octave up.)
   */
  triangle(ringSourceMsb: number): number {
    const ring = (this.control & CONTROL_RING) !== 0 ? ringSourceMsb : 0;
    const msb = (this.accumulator ^ ring) & ACCUMULATOR_MSB;
    const folded = msb !== 0 ? this.accumulator ^ ACCUMULATOR_MASK : this.accumulator;
    return (folded >> 11) & WAVEFORM_MAX;
  }

  /** Pulse: full scale while the accumulator's top 12 bits are at or above the width. */
  pulse(): number {
    // A width of zero leaves the comparator permanently true, so the voice sits
    // at DC — which is exactly what the hardware does.
    return this.top12 >= this.pulseWidth ? WAVEFORM_MAX : 0;
  }

  /** Eight LFSR bits scattered into the output word. */
  noise(): number {
    const lfsr = this.noiseLfsr;
    return (
      ((lfsr >> 11) & 0x800) |
      ((lfsr >> 10) & 0x400) |
      ((lfsr >> 7) & 0x200) |
      ((lfsr >> 5) & 0x100) |
      ((lfsr >> 4) & 0x080) |
      ((lfsr >> 1) & 0x040) |
      ((lfsr << 1) & 0x020) |
      ((lfsr << 2) & 0x010)
    );
  }

  /**
   * The waveform the selected control bits produce, 0..4095.
   *
   * With no waveform selected the output is silent. With more than one, the
   * lines share a bus and fight; see the combined-waveform note at the top.
   */
  output(ringSourceMsb: number): number {
    const control = this.control;
    const useTriangle = (control & CONTROL_TRIANGLE) !== 0;
    const useSawtooth = (control & CONTROL_SAWTOOTH) !== 0;
    const usePulse = (control & CONTROL_PULSE) !== 0;
    const useNoise = (control & CONTROL_NOISE) !== 0;

    const selected = (useTriangle ? 1 : 0) + (useSawtooth ? 1 : 0) + (usePulse ? 1 : 0) + (useNoise ? 1 : 0);
    if (selected === 0) return 0;

    if (selected === 1) {
      if (useTriangle) return this.triangle(ringSourceMsb);
      if (useSawtooth) return this.sawtooth();
      if (usePulse) return this.pulse();
      return this.noise();
    }

    // Noise combined with anything collapses the LFSR on real hardware and
    // silences the voice until TEST reloads it. Silence is the honest model.
    if (useNoise) return 0;

    // Pulse gates whatever else is selected: its line is either all ones, which
    // leaves the others untouched, or all zeros, which pulls the bus flat.
    if (usePulse && this.pulse() === 0) return 0;

    if (useTriangle && useSawtooth) {
      return SAW_TRIANGLE_TABLE[this.top12];
    }
    if (useSawtooth) return BLEED_TABLE[this.sawtooth()];
    return BLEED_TABLE[this.triangle(ringSourceMsb)];
  }
}

/** Voice that supplies ring modulation and sync to voice `index`. */
export function ringSourceIndex(index: number, voiceCount = 3): number {
  return (index + voiceCount - 1) % voiceCount;
}
