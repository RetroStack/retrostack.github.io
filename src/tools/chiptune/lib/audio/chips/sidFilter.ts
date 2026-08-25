/**
 * MOS 6581/8580 multimode filter.
 *
 * One filter per chip, shared by whichever voices route into it — which is why
 * cutoff, resonance and mode live on the track rather than on an instrument.
 *
 * A Chamberlin state-variable topology gives lowpass, bandpass and highpass
 * simultaneously, which is what the hardware offers and what the mode bits of
 * `$D418` select between. Running it at the chip clock keeps the tuning
 * coefficient tiny and the filter unconditionally stable across the whole
 * cutoff-by-resonance grid.
 *
 * ## Cutoff curves
 *
 * The 6581's cutoff response is famously nonlinear and varied enough between
 * physical chips that two C64s could sound noticeably different. There is no one
 * correct curve, so this offers a choice of character rather than pretending
 * otherwise. All three are **fitted approximations**, not measurements: a power
 * curve for the 6581's slow start and late climb, and a straight line for the
 * 8580, which was redesigned to be close to linear.
 *
 * ## Input saturation
 *
 * The 6581's filter input stage distorts as it is driven, and that grit is a
 * real part of how a resonant SID bass sounds. Modelled with the mix bus's soft
 * limiter on the filter input path.
 */

import type { SidFilterCharacter, SidFilterConfig } from "@/tools/chiptune/lib/types";
import { softLimit } from "@/core/lib/audio/mix";

/** The cutoff register is 11 bits. */
export const FILTER_CUTOFF_MAX = 2047;

/** The resonance register is 4 bits. */
export const FILTER_RESONANCE_MAX = 15;

interface CutoffCurve {
  minHz: number;
  maxHz: number;
  /** 1 is a straight line; higher values delay the climb. */
  exponent: number;
}

/**
 * Fitted curves per character.
 *
 * The 6581 shapes start low and stay there for much of the register's travel,
 * which is the behaviour people mean when they call the filter "murky"; the
 * bright variant opens sooner and reaches higher.
 */
const CUTOFF_CURVES: Record<SidFilterCharacter, CutoffCurve> = {
  "6581-average": { minHz: 220, maxHz: 9000, exponent: 2.4 },
  "6581-bright": { minHz: 280, maxHz: 13000, exponent: 1.8 },
  "8580-linear": { minHz: 30, maxHz: 12500, exponent: 1 },
};

/** Cutoff frequency in Hz for an 11-bit register value. */
export function cutoffToHz(cutoff: number, character: SidFilterCharacter): number {
  const curve = CUTOFF_CURVES[character];
  const clamped = Math.max(0, Math.min(FILTER_CUTOFF_MAX, cutoff));
  const normalised = clamped / FILTER_CUTOFF_MAX;
  return curve.minHz + (curve.maxHz - curve.minHz) * normalised ** curve.exponent;
}

/**
 * Q for a 4-bit resonance value.
 *
 * Starts just below critical damping so an unresonant filter does not colour the
 * signal, and rises to a pronounced peak at the top of the range.
 */
export function resonanceToQ(resonance: number): number {
  const clamped = Math.max(0, Math.min(FILTER_RESONANCE_MAX, resonance));
  return 0.707 + (clamped / FILTER_RESONANCE_MAX) * 7.3;
}

export class SidFilter {
  private lowpass = 0;
  private bandpass = 0;
  private tuning = 0;
  private damping = 1;
  private cutoff = -1;
  private resonance = -1;

  constructor(
    private readonly sampleRate: number,
    private character: SidFilterCharacter,
  ) {
    this.updateCoefficients(0, 0);
  }

  reset(): void {
    this.lowpass = 0;
    this.bandpass = 0;
    this.cutoff = -1;
    this.resonance = -1;
    this.updateCoefficients(0, 0);
  }

  setCharacter(character: SidFilterCharacter): void {
    if (character === this.character) return;
    this.character = character;
    // Force a recompute: the same register value now means a different frequency.
    const cutoff = this.cutoff;
    const resonance = this.resonance;
    this.cutoff = -1;
    this.updateCoefficients(cutoff, resonance);
  }

  /** Recompute only when the registers actually changed; this runs per sample. */
  private updateCoefficients(cutoff: number, resonance: number): void {
    if (cutoff === this.cutoff && resonance === this.resonance) return;
    this.cutoff = cutoff;
    this.resonance = resonance;

    const hz = cutoffToHz(cutoff, this.character);
    // Chamberlin tuning coefficient. Capped well below the stability limit; at
    // chip rate the real value is a few hundredths, so the cap never binds in
    // normal use and only guards a pathologically low sample rate.
    this.tuning = Math.min(1, 2 * Math.sin((Math.PI * hz) / this.sampleRate));
    this.damping = 1 / resonanceToQ(resonance);
  }

  /**
   * Filter one sample, returning the mix of the enabled modes.
   *
   * With no mode enabled the filter outputs silence, which is what the hardware
   * does — routing a voice into a filter with every mode bit clear removes it.
   */
  process(input: number, config: SidFilterConfig): number {
    this.updateCoefficients(config.cutoff, config.resonance);

    // The 6581's input stage grits up as it is driven; that is part of the sound.
    const driven = softLimit(input);

    const highpass = driven - this.lowpass - this.damping * this.bandpass;
    this.bandpass += this.tuning * highpass;
    this.lowpass += this.tuning * this.bandpass;

    let output = 0;
    if (config.lowpass) output += this.lowpass;
    if (config.bandpass) output += this.bandpass;
    if (config.highpass) output += highpass;
    return output;
  }
}
