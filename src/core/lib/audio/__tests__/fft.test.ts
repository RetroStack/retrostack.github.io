import { binForFrequency, fftInPlace, hannWindow, magnitudeSpectrum, peakNear } from "../fft";

describe("fftInPlace", () => {
  it("transforms a DC signal into energy at bin zero only", () => {
    const real = new Float64Array(8).fill(1);
    const imag = new Float64Array(8);

    fftInPlace(real, imag);

    expect(real[0]).toBeCloseTo(8, 10);
    for (let k = 1; k < 8; k++) {
      expect(Math.hypot(real[k], imag[k])).toBeCloseTo(0, 10);
    }
  });

  it("puts a single-bin sinusoid in exactly that bin", () => {
    const n = 64;
    const real = new Float64Array(n);
    const imag = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      real[i] = Math.cos((2 * Math.PI * 5 * i) / n);
    }

    fftInPlace(real, imag);

    // Real cosine splits between bin 5 and its mirror at n - 5.
    expect(Math.hypot(real[5], imag[5])).toBeCloseTo(n / 2, 8);
    expect(Math.hypot(real[59], imag[59])).toBeCloseTo(n / 2, 8);
    expect(Math.hypot(real[6], imag[6])).toBeCloseTo(0, 8);
  });

  it("is linear", () => {
    const n = 16;
    const makeSignal = (frequency: number) => {
      const out = new Float64Array(n);
      for (let i = 0; i < n; i++) out[i] = Math.sin((2 * Math.PI * frequency * i) / n);
      return out;
    };

    const a = makeSignal(2);
    const b = makeSignal(3);
    const combined = Float64Array.from(a.map((value, i) => value + b[i]));

    const combinedImag = new Float64Array(n);
    fftInPlace(combined, combinedImag);

    const aImag = new Float64Array(n);
    fftInPlace(a, aImag);
    const bImag = new Float64Array(n);
    fftInPlace(b, bImag);

    for (let k = 0; k < n; k++) {
      expect(combined[k]).toBeCloseTo(a[k] + b[k], 8);
      expect(combinedImag[k]).toBeCloseTo(aImag[k] + bImag[k], 8);
    }
  });

  it("returns immediately for a single sample", () => {
    const real = Float64Array.from([3]);
    const imag = new Float64Array(1);

    fftInPlace(real, imag);

    expect(real[0]).toBe(3);
  });

  it("rejects non-power-of-two lengths", () => {
    expect(() => fftInPlace(new Float64Array(6), new Float64Array(6))).toThrow(/power of two/);
  });

  it("rejects mismatched real and imaginary lengths", () => {
    expect(() => fftInPlace(new Float64Array(8), new Float64Array(4))).toThrow(/same length/);
  });
});

describe("hannWindow", () => {
  it("starts and ends at zero and peaks at one in the middle", () => {
    const window = hannWindow(65);

    expect(window[0]).toBeCloseTo(0, 10);
    expect(window[64]).toBeCloseTo(0, 10);
    expect(window[32]).toBeCloseTo(1, 10);
  });

  it("is symmetric", () => {
    const window = hannWindow(64);
    for (let i = 0; i < 32; i++) {
      expect(window[i]).toBeCloseTo(window[63 - i], 10);
    }
  });
});

describe("magnitudeSpectrum", () => {
  it("reads a full-scale sine at unity in its own bin", () => {
    const n = 1024;
    const sampleRate = 48000;
    const frequency = (sampleRate * 64) / n; // exactly on bin 64
    const samples = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      samples[i] = Math.sin((2 * Math.PI * frequency * i) / sampleRate);
    }

    const spectrum = magnitudeSpectrum(samples);

    expect(peakNear(spectrum, 64)).toBeCloseTo(1, 1);
  });

  it("scales linearly with amplitude", () => {
    const n = 512;
    const build = (amplitude: number) => {
      const samples = new Float32Array(n);
      for (let i = 0; i < n; i++) samples[i] = amplitude * Math.sin((2 * Math.PI * 32 * i) / n);
      return magnitudeSpectrum(samples);
    };

    expect(peakNear(build(0.5), 32)).toBeCloseTo(peakNear(build(1), 32) / 2, 2);
  });

  it("returns half as many bins as input samples", () => {
    expect(magnitudeSpectrum(new Float32Array(256))).toHaveLength(128);
  });
});

describe("binForFrequency and peakNear", () => {
  it("maps a frequency to its nearest bin", () => {
    expect(binForFrequency(1000, 4096, 48000)).toBe(85);
    expect(binForFrequency(0, 4096, 48000)).toBe(0);
  });

  it("finds the peak within the tolerance window", () => {
    const spectrum = Float64Array.from([0, 0.1, 0.9, 0.2, 0]);

    expect(peakNear(spectrum, 2, 0)).toBeCloseTo(0.9, 10);
    expect(peakNear(spectrum, 0, 2)).toBeCloseTo(0.9, 10);
  });

  it("clamps the search window to the spectrum bounds", () => {
    const spectrum = Float64Array.from([0.5, 0.1]);

    expect(peakNear(spectrum, 0, 10)).toBeCloseTo(0.5, 10);
    expect(peakNear(spectrum, 1, 10)).toBeCloseTo(0.5, 10);
  });
});
