import {
  amplitudeToDb,
  applySoftLimiter,
  clampBuffer,
  DcBlocker,
  DEFAULT_DC_BLOCK_HZ,
  mixMonoInto,
  panGains,
  peakLevel,
  rmsLevel,
  softLimit,
  SOFT_LIMIT_THRESHOLD,
} from "../mix";

describe("panGains", () => {
  it("splits a centred source equally at constant power", () => {
    const [left, right] = panGains(0);

    expect(left).toBeCloseTo(Math.SQRT1_2, 6);
    expect(right).toBeCloseTo(Math.SQRT1_2, 6);
  });

  it("sends everything to one side at the extremes", () => {
    expect(panGains(-1)).toEqual([expect.closeTo(1, 6), expect.closeTo(0, 6)]);
    expect(panGains(1)).toEqual([expect.closeTo(0, 6), expect.closeTo(1, 6)]);
  });

  it("holds constant power across the sweep, so loudness does not dip at centre", () => {
    for (let pan = -1; pan <= 1; pan += 0.1) {
      const [left, right] = panGains(pan);
      expect(left * left + right * right).toBeCloseTo(1, 6);
    }
  });

  it("clamps out-of-range pan instead of wrapping past the extremes", () => {
    expect(panGains(-5)).toEqual(panGains(-1));
    expect(panGains(5)).toEqual(panGains(1));
  });
});

describe("DcBlocker", () => {
  it("removes a constant offset", () => {
    const blocker = new DcBlocker(44100);
    const buffer = new Float32Array(4000).fill(0.5);

    blocker.processBuffer(buffer);

    // The first sample passes through; by the end the offset is gone.
    expect(Math.abs(buffer[buffer.length - 1])).toBeLessThan(0.01);
  });

  it("passes an audible-frequency signal through with its amplitude intact", () => {
    const sampleRate = 44100;
    const blocker = new DcBlocker(sampleRate);
    const buffer = new Float32Array(4410);
    for (let i = 0; i < buffer.length; i++) {
      buffer[i] = Math.sin((2 * Math.PI * 1000 * i) / sampleRate);
    }

    blocker.processBuffer(buffer);

    // Measure after the filter has settled.
    expect(peakLevel(buffer.subarray(1000))).toBeGreaterThan(0.98);
  });

  it("carries state across buffers, so chunked rendering matches one long pass", () => {
    const whole = new Float32Array(200).fill(0.5);
    const firstHalf = new Float32Array(100).fill(0.5);
    const secondHalf = new Float32Array(100).fill(0.5);

    new DcBlocker(44100).processBuffer(whole);

    const chunked = new DcBlocker(44100);
    chunked.processBuffer(firstHalf);
    chunked.processBuffer(secondHalf);

    expect(Array.from(secondHalf)).toEqual(Array.from(whole.subarray(100)));
  });

  it("returns to its initial state on reset", () => {
    const blocker = new DcBlocker(44100);
    const first = blocker.process(1);
    blocker.process(1);
    blocker.reset();

    expect(blocker.process(1)).toBe(first);
  });

  it("uses a lower coefficient for a higher corner frequency", () => {
    const gentle = new DcBlocker(44100, DEFAULT_DC_BLOCK_HZ);
    const aggressive = new DcBlocker(44100, 200);
    const gentleBuffer = new Float32Array(500).fill(1);
    const aggressiveBuffer = new Float32Array(500).fill(1);

    gentle.processBuffer(gentleBuffer);
    aggressive.processBuffer(aggressiveBuffer);

    expect(Math.abs(aggressiveBuffer[499])).toBeLessThan(Math.abs(gentleBuffer[499]));
  });
});

describe("softLimit", () => {
  it("is transparent below the threshold", () => {
    for (const value of [0, 0.25, 0.5, SOFT_LIMIT_THRESHOLD, -0.5, -SOFT_LIMIT_THRESHOLD]) {
      expect(softLimit(value)).toBe(value);
    }
  });

  it("compresses above the threshold without exceeding full scale", () => {
    // The curve approaches 1 asymptotically and saturates to exactly 1 for very
    // loud input, which is the point — it must never go past full scale.
    for (const value of [0.9, 1, 2, 10, -0.9, -1, -10]) {
      expect(Math.abs(softLimit(value))).toBeLessThanOrEqual(1);
      expect(Math.abs(softLimit(value))).toBeGreaterThan(SOFT_LIMIT_THRESHOLD);
    }
  });

  it("stays below full scale for levels a real mix reaches", () => {
    for (const value of [0.9, 1, 1.5, 2, 3]) {
      expect(Math.abs(softLimit(value))).toBeLessThan(1);
    }
  });

  it("is monotonic, so louder input stays louder output", () => {
    let previous = softLimit(0);
    for (let value = 0.05; value <= 3; value += 0.05) {
      const current = softLimit(value);
      expect(current).toBeGreaterThan(previous);
      previous = current;
    }
  });

  it("is odd-symmetric, so it adds no even-harmonic distortion", () => {
    for (const value of [0.3, 0.85, 1.5, 4]) {
      expect(softLimit(-value)).toBeCloseTo(-softLimit(value), 12);
    }
  });

  it("is continuous at the threshold", () => {
    const below = softLimit(SOFT_LIMIT_THRESHOLD - 1e-6);
    const above = softLimit(SOFT_LIMIT_THRESHOLD + 1e-6);

    expect(Math.abs(above - below)).toBeLessThan(1e-5);
  });
});

describe("applySoftLimiter and clampBuffer", () => {
  it("limits a buffer in place", () => {
    const buffer = Float32Array.from([0.5, 2, -2]);

    applySoftLimiter(buffer);

    expect(buffer[0]).toBeCloseTo(0.5, 6);
    expect(buffer[1]).toBeLessThan(1);
    expect(buffer[2]).toBeGreaterThan(-1);
  });

  it("hard-clamps a buffer in place", () => {
    const buffer = Float32Array.from([0.5, 2, -2]);

    clampBuffer(buffer);

    expect(Array.from(buffer)).toEqual([0.5, 1, -1]);
  });
});

describe("mixMonoInto", () => {
  it("accumulates rather than overwrites, so tracks can be summed one at a time", () => {
    const left = Float32Array.from([0.1, 0.1]);
    const right = Float32Array.from([0.1, 0.1]);

    mixMonoInto(left, right, Float32Array.from([1, 1]), 0.5, 0.25);

    // Float32 storage, so compare with tolerance rather than exact equality.
    expect(left[0]).toBeCloseTo(0.6, 6);
    expect(left[1]).toBeCloseTo(0.6, 6);
    expect(right[0]).toBeCloseTo(0.35, 6);
    expect(right[1]).toBeCloseTo(0.35, 6);
  });

  it("applies the per-side gains independently", () => {
    const left = new Float32Array(1);
    const right = new Float32Array(1);

    mixMonoInto(left, right, Float32Array.from([1]), 1, 0);

    expect(left[0]).toBe(1);
    expect(right[0]).toBe(0);
  });

  it("stops at the shortest buffer rather than reading past the end", () => {
    const left = new Float32Array(2);
    const right = new Float32Array(2);

    expect(() => mixMonoInto(left, right, Float32Array.from([1, 1, 1, 1]), 1, 1)).not.toThrow();
    expect(Array.from(left)).toEqual([1, 1]);
  });
});

describe("level metering", () => {
  it("reports the peak absolute value", () => {
    expect(peakLevel(Float32Array.from([0.1, -0.8, 0.3]))).toBeCloseTo(0.8, 6);
    expect(peakLevel(new Float32Array(0))).toBe(0);
  });

  it("reports RMS, which for a sine is amplitude / sqrt(2)", () => {
    const buffer = new Float32Array(1000);
    for (let i = 0; i < buffer.length; i++) {
      buffer[i] = Math.sin((2 * Math.PI * i) / 100);
    }

    expect(rmsLevel(buffer)).toBeCloseTo(Math.SQRT1_2, 2);
  });

  it("returns zero RMS for an empty buffer", () => {
    expect(rmsLevel(new Float32Array(0))).toBe(0);
  });

  it("converts amplitude to decibels with a finite floor for silence", () => {
    expect(amplitudeToDb(1)).toBeCloseTo(0, 6);
    expect(amplitudeToDb(0.5)).toBeCloseTo(-6.02, 1);
    expect(amplitudeToDb(0)).toBe(-100);
    expect(amplitudeToDb(0, -60)).toBe(-60);
  });

  it("floors very quiet signals instead of returning -Infinity", () => {
    expect(Number.isFinite(amplitudeToDb(1e-30))).toBe(true);
  });
});
