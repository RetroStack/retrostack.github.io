import { ChipDecimator, designKaiserLowpass, FractionalResampler, HalfBandDecimator, type QualityTier } from "../dsp";
import { amplitudeToDb, peakLevel } from "../mix";
import { magnitudeSpectrum, peakNear } from "../fft";

const TIERS: QualityTier[] = ["fast", "accurate", "maximum"];

/** Square wave at the chip rate, quantised to clock edges exactly as hardware is. */
function squareWave(length: number, periodSamples: number): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = i % periodSamples < periodSamples / 2 ? 1 : -1;
  }
  return out;
}

function sineWave(length: number, frequency: number, sampleRate: number): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = Math.sin((2 * Math.PI * frequency * i) / sampleRate);
  }
  return out;
}

/**
 * Drive a decimator until it has produced `count` output samples, feeding input
 * in slices of `chunkSize` so chunked and single-pass runs share one code path
 * (and one storage type — comparing a Float32Array against a number[] would
 * fail on float64-to-float32 rounding alone).
 */
function decimate(
  decimator: ChipDecimator,
  input: Float32Array,
  count: number,
  chunkSize = input.length,
): Float32Array {
  const out = new Float32Array(count);
  let written = 0;

  for (let start = 0; start < input.length && written < count; start += chunkSize) {
    const slice = input.subarray(start, start + chunkSize);
    for (let i = 0; i < slice.length && written < count; i++) {
      decimator.push(slice[i]);
      let sample = decimator.read();
      while (sample !== null && written < count) {
        out[written++] = sample;
        sample = decimator.read();
      }
    }
  }
  return out;
}

describe("designKaiserLowpass", () => {
  it("has unity gain at DC, so cascading stages does not change level", () => {
    for (const taps of [15, 31, 63]) {
      const coefficients = designKaiserLowpass(taps, 0.25, 8);
      const sum = coefficients.reduce((total, value) => total + value, 0);
      expect(sum).toBeCloseTo(1, 10);
    }
  });

  it("is symmetric, which is what makes the phase response linear", () => {
    const coefficients = designKaiserLowpass(31, 0.25, 8);
    for (let i = 0; i < 15; i++) {
      expect(coefficients[i]).toBeCloseTo(coefficients[30 - i], 12);
    }
  });

  it("rejects an even tap count, which would have no exact centre", () => {
    expect(() => designKaiserLowpass(16, 0.25, 8)).toThrow(/must be odd/);
  });

  it("attenuates the stopband more as beta rises", () => {
    const stopbandPeak = (beta: number) => {
      const coefficients = designKaiserLowpass(63, 0.25, beta);
      const padded = new Float32Array(1024);
      padded.set(coefficients.slice(0, Math.min(coefficients.length, 1024)));
      const spectrum = magnitudeSpectrum(padded);
      // Bins well above the 0.25 cutoff (bin 256 of 512) are the stopband.
      let peak = 0;
      for (let i = 340; i < spectrum.length; i++) peak = Math.max(peak, spectrum[i]);
      return peak;
    };

    expect(stopbandPeak(9)).toBeLessThan(stopbandPeak(4));
  });
});

describe("HalfBandDecimator", () => {
  it("emits one output for every two inputs", () => {
    const decimator = new HalfBandDecimator(31, 8);
    const outputs: number[] = [];

    for (let i = 0; i < 100; i++) {
      const sample = decimator.push(1);
      if (sample !== null) outputs.push(sample);
    }

    expect(outputs).toHaveLength(50);
  });

  it("passes DC through at unity once settled", () => {
    const decimator = new HalfBandDecimator(31, 8);
    let last = 0;

    for (let i = 0; i < 200; i++) {
      const sample = decimator.push(1);
      if (sample !== null) last = sample;
    }

    expect(last).toBeCloseTo(1, 6);
  });

  it("strongly attenuates content above a quarter of the input rate", () => {
    const decimator = new HalfBandDecimator(63, 9);
    // 0.4 cycles/sample is deep in the stopband of a quarter-rate half-band.
    const input = sineWave(4096, 0.4, 1);
    const outputs: number[] = [];

    for (const sample of input) {
      const out = decimator.push(sample);
      if (out !== null) outputs.push(out);
    }

    const settled = Float32Array.from(outputs.slice(64));
    expect(amplitudeToDb(peakLevel(settled))).toBeLessThan(-40);
  });

  it("carries state across calls, so chunked input matches one pass", () => {
    const input = sineWave(256, 0.1, 1);

    const whole: number[] = [];
    const wholeDecimator = new HalfBandDecimator(31, 8);
    for (const sample of input) {
      const out = wholeDecimator.push(sample);
      if (out !== null) whole.push(out);
    }

    const chunked: number[] = [];
    const chunkedDecimator = new HalfBandDecimator(31, 8);
    for (let start = 0; start < input.length; start += 37) {
      for (const sample of input.subarray(start, start + 37)) {
        const out = chunkedDecimator.push(sample);
        if (out !== null) chunked.push(out);
      }
    }

    expect(chunked).toEqual(whole);
  });

  it("returns to its initial state on reset", () => {
    const decimator = new HalfBandDecimator(15, 6);
    decimator.push(1);
    const first = decimator.push(1);
    decimator.reset();
    decimator.push(1);

    expect(decimator.push(1)).toBeCloseTo(first!, 12);
  });
});

describe("FractionalResampler", () => {
  it("refuses to upsample, which it is not designed for", () => {
    expect(() => new FractionalResampler(1000, 2000, 8, 8)).toThrow(/must not exceed/);
  });

  it("produces roughly inputRate / outputRate fewer samples than it consumes", () => {
    const resampler = new FractionalResampler(4000, 1000, 8, 8);
    let produced = 0;

    for (let i = 0; i < 4000; i++) {
      resampler.push(0.5);
      while (resampler.read() !== null) produced++;
    }

    expect(produced).toBeGreaterThan(950);
    expect(produced).toBeLessThan(1010);
  });

  it("preserves a low-frequency sine's amplitude", () => {
    const resampler = new FractionalResampler(96000, 48000, 16, 8);
    const input = sineWave(8192, 1000, 96000);
    const outputs: number[] = [];

    for (const sample of input) {
      resampler.push(sample);
      let out = resampler.read();
      while (out !== null) {
        outputs.push(out);
        out = resampler.read();
      }
    }

    const settled = Float32Array.from(outputs.slice(64, outputs.length - 64));
    expect(peakLevel(settled)).toBeGreaterThan(0.97);
    expect(peakLevel(settled)).toBeLessThan(1.03);
  });

  it("reports how much input it still needs for a given output count", () => {
    const resampler = new FractionalResampler(4000, 1000, 8, 8);
    const needed = resampler.inputNeededFor(10);

    for (let i = 0; i < needed; i++) resampler.push(1);

    let produced = 0;
    while (resampler.read() !== null) produced++;
    expect(produced).toBeGreaterThanOrEqual(10);
  });

  it("returns to its initial state on reset", () => {
    const resampler = new FractionalResampler(2000, 1000, 8, 8);
    for (let i = 0; i < 100; i++) resampler.push(1);
    resampler.reset();

    expect(resampler.read()).toBeNull();
  });
});

describe("ChipDecimator — construction", () => {
  it("cascades half-band stages until the intermediate rate nears the target", () => {
    const decimator = new ChipDecimator(960000, 48000, "accurate");

    // 960k -> 480k -> 240k -> 120k, stopping before it would fall under 96k.
    expect(decimator.intermediateRate).toBe(120000);
  });

  it("uses no half-band stage when the ratio is already small", () => {
    const decimator = new ChipDecimator(50000, 48000);

    expect(decimator.intermediateRate).toBe(50000);
  });

  it("passes through when input and output rates match", () => {
    const decimator = new ChipDecimator(48000, 48000);

    expect(decimator.intermediateRate).toBe(48000);
  });

  it.each([
    [0, 48000],
    [-1, 48000],
    [NaN, 48000],
    [48000, 0],
    [48000, NaN],
  ])("rejects the invalid rate pair (%p, %p)", (input, output) => {
    expect(() => new ChipDecimator(input, output)).toThrow();
  });

  it("rejects an output rate above the input rate", () => {
    expect(() => new ChipDecimator(48000, 96000)).toThrow(/must not exceed/);
  });
});

describe("ChipDecimator — fidelity", () => {
  // Rates chosen so the maths lands on exact FFT bins: at 48 kHz with a 4096-point
  // transform each bin is 11.71875 Hz, so 750 Hz is bin 64 exactly, and 750 Hz at
  // a 960 kHz chip rate is a whole 1280-sample period.
  const CHIP_RATE = 960000;
  const OUTPUT_RATE = 48000;
  const FUNDAMENTAL_HZ = 750;
  const PERIOD_SAMPLES = CHIP_RATE / FUNDAMENTAL_HZ;
  const FFT_LENGTH = 4096;
  const FUNDAMENTAL_BIN = 64;

  function renderSquareSpectrum(quality: QualityTier): Float64Array {
    const decimator = new ChipDecimator(CHIP_RATE, OUTPUT_RATE, quality);
    const needed = decimator.inputNeededFor(FFT_LENGTH * 2);
    const input = squareWave(needed, PERIOD_SAMPLES);
    const output = decimate(decimator, input, FFT_LENGTH * 2);
    // Skip the filter's start-up transient before measuring.
    return magnitudeSpectrum(output.subarray(FFT_LENGTH, FFT_LENGTH * 2));
  }

  it.each(TIERS)("[%s] reproduces a square wave's odd harmonics at 1/n", (quality) => {
    const spectrum = renderSquareSpectrum(quality);
    const fundamental = peakNear(spectrum, FUNDAMENTAL_BIN, 3);

    // A unit square wave's fundamental is 4/pi.
    expect(fundamental).toBeGreaterThan(1.2);
    expect(fundamental).toBeLessThan(1.35);

    for (const harmonic of [3, 5, 7, 9]) {
      const measured = peakNear(spectrum, FUNDAMENTAL_BIN * harmonic, 3);
      expect(measured).toBeCloseTo(fundamental / harmonic, 1);
    }
  });

  it.each(TIERS)("[%s] suppresses even harmonics, which a square wave does not contain", (quality) => {
    const spectrum = renderSquareSpectrum(quality);
    const fundamental = peakNear(spectrum, FUNDAMENTAL_BIN, 3);

    for (const harmonic of [2, 4, 6, 8]) {
      const measured = peakNear(spectrum, FUNDAMENTAL_BIN * harmonic, 3);
      expect(amplitudeToDb(measured / fundamental)).toBeLessThan(-60);
    }
  });

  it.each(TIERS)("[%s] keeps all non-harmonic energy below the -60 dB aliasing floor", (quality) => {
    const spectrum = renderSquareSpectrum(quality);
    const fundamental = peakNear(spectrum, FUNDAMENTAL_BIN, 3);
    const floor = fundamental * 10 ** (-60 / 20);

    const isNearHarmonic = (bin: number) => {
      for (let harmonic = 1; harmonic * FUNDAMENTAL_BIN < spectrum.length; harmonic += 2) {
        if (Math.abs(bin - harmonic * FUNDAMENTAL_BIN) <= 4) return true;
      }
      return false;
    };

    const offenders: number[] = [];
    // Skip the lowest bins: the DC/window skirt is not aliasing.
    for (let bin = 8; bin < spectrum.length; bin++) {
      if (isNearHarmonic(bin)) continue;
      if (spectrum[bin] > floor) offenders.push(bin);
    }

    expect(offenders).toEqual([]);
  });

  it("passes an audible sine through at close to unity gain", () => {
    const decimator = new ChipDecimator(CHIP_RATE, OUTPUT_RATE, "accurate");
    const needed = decimator.inputNeededFor(8192);
    const input = sineWave(needed, 1000, CHIP_RATE);
    const output = decimate(decimator, input, 8192);

    const settled = output.subarray(1024);
    expect(peakLevel(settled)).toBeGreaterThan(0.97);
    expect(peakLevel(settled)).toBeLessThan(1.03);
  });

  it("removes content above the output Nyquist instead of folding it down", () => {
    const decimator = new ChipDecimator(CHIP_RATE, OUTPUT_RATE, "accurate");
    const needed = decimator.inputNeededFor(8192);
    // 40 kHz is above the 24 kHz output Nyquist; naive decimation would fold it
    // to 8 kHz as an audible whistle.
    const input = sineWave(needed, 40000, CHIP_RATE);
    const output = decimate(decimator, input, 8192);

    const settled = output.subarray(2048);
    expect(amplitudeToDb(peakLevel(settled))).toBeLessThan(-60);
  });
});

describe("ChipDecimator — chunk invariance", () => {
  it("produces identical output whether driven in one pass or many chunks", () => {
    const CHIP_RATE = 960000;
    const OUTPUT_RATE = 48000;
    const decimator = new ChipDecimator(CHIP_RATE, OUTPUT_RATE, "accurate");
    const needed = decimator.inputNeededFor(2000);
    const input = squareWave(needed, 1280);

    const whole = decimate(decimator, input, 2000);

    // An awkward chunk size on purpose: 997 is prime, so chunk boundaries land
    // mid-phase in both the half-band cascade and the fractional stage.
    const chunked = decimate(new ChipDecimator(CHIP_RATE, OUTPUT_RATE, "accurate"), input, 2000, 997);

    expect(Array.from(chunked)).toEqual(Array.from(whole));
  });

  it("resets to a repeatable initial state", () => {
    const decimator = new ChipDecimator(192000, 48000, "fast");
    const input = squareWave(decimator.inputNeededFor(500), 256);

    const first = decimate(decimator, input, 500);
    decimator.reset();
    const second = decimate(decimator, input, 500);

    expect(Array.from(second)).toEqual(Array.from(first));
  });
});

describe("ChipDecimator — processBlock", () => {
  it("reports how many output samples it wrote", () => {
    const decimator = new ChipDecimator(192000, 48000, "fast");
    const input = squareWave(4000, 256);
    const output = new Float32Array(2000);

    const written = decimator.processBlock(input, output);

    expect(written).toBeGreaterThan(900);
    expect(written).toBeLessThanOrEqual(1000);
  });

  it("never writes past the end of the output buffer", () => {
    const decimator = new ChipDecimator(192000, 48000, "fast");
    const input = squareWave(40000, 256);
    const output = new Float32Array(10);

    expect(decimator.processBlock(input, output)).toBe(10);
  });

  /*
   * It pushed the whole block and then read. The last stage keeps only the
   * few samples its filter spans, so by the time anything was read all but
   * the block's tail had been overwritten: a block of any real size came out
   * as near-silence with a blip at the end. The cases above counted samples
   * and never looked at one.
   */
  it("passes a steady level through, where a block came out as near-silence", () => {
    const decimator = new ChipDecimator(192000, 48000, "fast");
    const output = new Float32Array(2000);

    const written = decimator.processBlock(new Float32Array(4000).fill(1), output);

    // Once the filters have filled, a constant in is the same constant out.
    const settled = Array.from(output.subarray(100, written));
    expect(settled.length).toBeGreaterThan(800);
    expect(Math.min(...settled)).toBeGreaterThan(0.99);
    expect(Math.max(...settled)).toBeLessThan(1.01);
  });

  it("gives what pushing and reading a sample at a time gives", () => {
    const input = squareWave(4000, 256);
    const block = new Float32Array(2000);
    const written = new ChipDecimator(192000, 48000, "fast").processBlock(input, block);

    const stepped = new ChipDecimator(192000, 48000, "fast");
    const expected: number[] = [];
    for (const sample of input) {
      stepped.push(sample);
      for (let out = stepped.read(); out !== null; out = stepped.read()) expected.push(Math.fround(out));
    }

    expect(Array.from(block.subarray(0, written))).toEqual(expected);
  });
});
