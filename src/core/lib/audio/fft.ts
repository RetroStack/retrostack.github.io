/**
 * Radix-2 FFT and spectrum helpers.
 *
 * Test support. The chip emulators' fidelity tests use it to measure where
 * energy actually lands: a square wave must show odd harmonics at 1/n and
 * nothing else above the aliasing floor. No shipped code imports it; the
 * studio's scope reads its spectrum from an AnalyserNode.
 *
 * Deliberately small: in-place iterative radix-2, power-of-two lengths only.
 * Nothing here needs to handle arbitrary sizes.
 */

/** Raised-cosine window. Cuts spectral leakage so harmonic peaks are measurable. */
export function hannWindow(length: number): Float64Array {
  const window = new Float64Array(length);
  for (let i = 0; i < length; i++) {
    window[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (length - 1)));
  }
  return window;
}

function isPowerOfTwo(value: number): boolean {
  return value > 0 && (value & (value - 1)) === 0;
}

/**
 * In-place iterative radix-2 FFT.
 *
 * `real` and `imag` must be the same power-of-two length and are overwritten
 * with the transform.
 */
export function fftInPlace(real: Float64Array, imag: Float64Array): void {
  const n = real.length;
  if (n !== imag.length) {
    throw new Error("fftInPlace: real and imaginary parts must be the same length");
  }
  if (!isPowerOfTwo(n)) {
    throw new Error(`fftInPlace: length must be a power of two, got ${n}`);
  }
  if (n === 1) return;

  // Bit-reversal permutation.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];
    }
  }

  for (let length = 2; length <= n; length <<= 1) {
    const angle = (-2 * Math.PI) / length;
    const stepReal = Math.cos(angle);
    const stepImag = Math.sin(angle);

    for (let start = 0; start < n; start += length) {
      let wReal = 1;
      let wImag = 0;

      for (let offset = 0; offset < length / 2; offset++) {
        const a = start + offset;
        const b = a + length / 2;

        const tReal = real[b] * wReal - imag[b] * wImag;
        const tImag = real[b] * wImag + imag[b] * wReal;

        real[b] = real[a] - tReal;
        imag[b] = imag[a] - tImag;
        real[a] += tReal;
        imag[a] += tImag;

        const nextWReal = wReal * stepReal - wImag * stepImag;
        wImag = wReal * stepImag + wImag * stepReal;
        wReal = nextWReal;
      }
    }
  }
}

/**
 * Magnitude spectrum of a real signal, normalised so a full-scale sine reads 1.0
 * at its bin.
 *
 * Returns `length / 2` bins; bin `k` is at `k * sampleRate / length` Hz. The
 * input is Hann-windowed and its length must be a power of two.
 */
export function magnitudeSpectrum(samples: Float32Array | Float64Array): Float64Array {
  const n = samples.length;
  const real = new Float64Array(n);
  const imag = new Float64Array(n);
  const window = hannWindow(n);

  // Coherent gain of a Hann window is 0.5, so undo it to keep peaks at unity.
  let windowSum = 0;
  for (let i = 0; i < n; i++) {
    real[i] = samples[i] * window[i];
    windowSum += window[i];
  }

  fftInPlace(real, imag);

  const bins = new Float64Array(n / 2);
  for (let k = 0; k < bins.length; k++) {
    const magnitude = Math.hypot(real[k], imag[k]);
    // Times two because energy is split between positive and negative frequencies.
    bins[k] = (2 * magnitude) / windowSum;
  }
  return bins;
}

/** Nearest FFT bin index for a frequency, given the transform length and rate. */
export function binForFrequency(frequencyHz: number, fftLength: number, sampleRate: number): number {
  return Math.round((frequencyHz * fftLength) / sampleRate);
}

/**
 * Largest magnitude within `±tolerance` bins of `bin`.
 *
 * A harmonic rarely lands exactly on a bin centre, so peak measurements have to
 * look in a small neighbourhood or they under-read.
 */
export function peakNear(spectrum: Float64Array, bin: number, tolerance = 2): number {
  let peak = 0;
  const start = Math.max(0, bin - tolerance);
  const end = Math.min(spectrum.length - 1, bin + tolerance);
  for (let i = start; i <= end; i++) {
    if (spectrum[i] > peak) peak = spectrum[i];
  }
  return peak;
}
