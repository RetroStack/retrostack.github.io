import {
  CONTROL_NOISE,
  CONTROL_PULSE,
  CONTROL_RING,
  CONTROL_SAWTOOTH,
  CONTROL_SYNC,
  CONTROL_TEST,
  CONTROL_TRIANGLE,
  ringSourceIndex,
  SidOscillator,
  WAVEFORM_MAX,
} from "../sidOscillator";

function makeOscillator(frequency: number, control: number): SidOscillator {
  const oscillator = new SidOscillator();
  oscillator.frequency = frequency;
  oscillator.control = control;
  return oscillator;
}

/** Waveform output over `cycles` chip clocks, with no ring source. */
function render(oscillator: SidOscillator, cycles: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < cycles; i++) {
    oscillator.clock(false);
    out.push(oscillator.output(0));
  }
  return out;
}

describe("SidOscillator — accumulator", () => {
  it("advances by the frequency register each cycle", () => {
    const oscillator = makeOscillator(0x1000, 0);

    oscillator.clock(false);
    expect(oscillator.accumulator).toBe(0x1000);

    oscillator.clock(false);
    expect(oscillator.accumulator).toBe(0x2000);
  });

  it("wraps at 24 bits", () => {
    const oscillator = makeOscillator(0x800000, 0);

    oscillator.clock(false);
    oscillator.clock(false);

    expect(oscillator.accumulator).toBe(0);
  });

  it("reports the cycle on which it crossed its MSB", () => {
    const oscillator = makeOscillator(0x400000, 0);

    oscillator.clock(false); // 0x400000, MSB clear
    expect(oscillator.wrapped).toBe(false);

    oscillator.clock(false); // 0x800000, MSB set
    expect(oscillator.wrapped).toBe(true);

    oscillator.clock(false); // 0xC00000, still set
    expect(oscillator.wrapped).toBe(false);
  });

  it("stands still while TEST is set, and reloads the noise register", () => {
    const oscillator = makeOscillator(0x1000, CONTROL_TEST);
    oscillator.accumulator = 0x123456;
    oscillator.noiseLfsr = 0;

    oscillator.clock(false);

    expect(oscillator.accumulator).toBe(0);
    expect(oscillator.noiseLfsr).not.toBe(0);
  });

  it("returns to power-on state on reset", () => {
    const oscillator = makeOscillator(0x1000, CONTROL_SAWTOOTH);
    for (let i = 0; i < 100; i++) oscillator.clock(false);

    oscillator.reset();

    expect(oscillator.accumulator).toBe(0);
    expect(oscillator.frequency).toBe(0);
    expect(oscillator.control).toBe(0);
    expect(oscillator.noiseLfsr).not.toBe(0);
  });
});

describe("SidOscillator — sawtooth", () => {
  it("is the accumulator's top twelve bits", () => {
    const oscillator = makeOscillator(0, CONTROL_SAWTOOTH);
    oscillator.accumulator = 0xabc123;

    expect(oscillator.sawtooth()).toBe(0xabc);
  });

  it("ramps upward across a full cycle and resets", () => {
    const oscillator = makeOscillator(0x10000, CONTROL_SAWTOOTH);
    const samples = render(oscillator, 256);

    for (let i = 1; i < 255; i++) {
      expect(samples[i]).toBeGreaterThan(samples[i - 1]);
    }
    expect(samples[255]).toBe(0);
  });

  it("spans the full 12-bit range", () => {
    const oscillator = makeOscillator(0, CONTROL_SAWTOOTH);

    oscillator.accumulator = 0;
    expect(oscillator.output(0)).toBe(0);
    oscillator.accumulator = 0xffffff;
    expect(oscillator.output(0)).toBe(WAVEFORM_MAX);
  });
});

describe("SidOscillator — triangle", () => {
  it("rises then falls across a cycle", () => {
    const samples = render(makeOscillator(0x10000, CONTROL_TRIANGLE), 256);

    const peakIndex = samples.indexOf(Math.max(...samples));
    expect(peakIndex).toBeGreaterThan(100);
    expect(peakIndex).toBeLessThan(155);
    expect(samples[0]).toBeLessThan(samples[peakIndex]);
    expect(samples[255]).toBeLessThan(samples[peakIndex]);
  });

  it("spans the full 12-bit range, reaching its peak at the fold", () => {
    const oscillator = makeOscillator(0, CONTROL_TRIANGLE);

    oscillator.accumulator = 0;
    expect(oscillator.output(0)).toBe(0);
    // Just below the fold is the top of the rise.
    oscillator.accumulator = 0x7fffff;
    expect(oscillator.output(0)).toBe(WAVEFORM_MAX);
  });

  it("folds around the MSB", () => {
    const oscillator = makeOscillator(0, CONTROL_TRIANGLE);

    oscillator.accumulator = 0x7fffff; // just below the fold
    const belowFold = oscillator.triangle(0);
    oscillator.accumulator = 0x800000; // just above it
    const aboveFold = oscillator.triangle(0);

    expect(belowFold).toBe(aboveFold);
  });

  /*
   * Ring modulation folds the triangle on this voice's top bit XOR the source
   * voice's. It was modelled as the source's bit *instead of* this voice's:
   * with the source at rest the triangle never folded and came out a sawtooth
   * an octave up, which is what a lone Ring Bell played.
   */
  describe("with ring modulation on", () => {
    const pair = (accumulator: number) => {
      const plain = makeOscillator(0, CONTROL_TRIANGLE);
      const ringed = makeOscillator(0, CONTROL_TRIANGLE | CONTROL_RING);
      plain.accumulator = accumulator;
      ringed.accumulator = accumulator;
      return { plain, ringed };
    };

    it("is the plain triangle while the source's top bit is clear, in both halves of the cycle", () => {
      for (const accumulator of [0x200000, 0x7fffff, 0x800000, 0xa00000, 0xffffff]) {
        const { plain, ringed } = pair(accumulator);
        expect([accumulator, ringed.triangle(0)]).toEqual([accumulator, plain.triangle(0)]);
      }
    });

    it("is the triangle turned over while the source's top bit is set, in both halves", () => {
      for (const accumulator of [0x200000, 0x7fffff, 0x800000, 0xa00000, 0xffffff]) {
        const { plain, ringed } = pair(accumulator);
        expect([accumulator, ringed.triangle(0x800000)]).toEqual([accumulator, WAVEFORM_MAX - plain.triangle(0)]);
      }
    });
  });

  it("ignores the ring source when the RING bit is clear", () => {
    const oscillator = makeOscillator(0, CONTROL_TRIANGLE);
    oscillator.accumulator = 0x200000;

    expect(oscillator.triangle(0x800000)).toBe(oscillator.triangle(0));
  });
});

describe("SidOscillator — pulse", () => {
  it("is a square wave at a width of half scale", () => {
    const oscillator = makeOscillator(0x10000, CONTROL_PULSE);
    oscillator.pulseWidth = 0x800;

    const samples = render(oscillator, 256);
    const high = samples.filter((sample) => sample === WAVEFORM_MAX).length;

    expect(high).toBe(128);
  });

  it("narrows as the pulse width rises", () => {
    const duty = (width: number) => {
      const oscillator = makeOscillator(0x10000, CONTROL_PULSE);
      oscillator.pulseWidth = width;
      return render(oscillator, 256).filter((sample) => sample === WAVEFORM_MAX).length;
    };

    expect(duty(0x400)).toBeGreaterThan(duty(0x800));
    expect(duty(0x800)).toBeGreaterThan(duty(0xc00));
  });

  it("sits at full scale with a width of zero, which is how a voice holds DC", () => {
    const oscillator = makeOscillator(0x10000, CONTROL_PULSE);
    oscillator.pulseWidth = 0;

    expect(new Set(render(oscillator, 256))).toEqual(new Set([WAVEFORM_MAX]));
  });

  it("only ever outputs zero or full scale", () => {
    const oscillator = makeOscillator(0x12345, CONTROL_PULSE);
    oscillator.pulseWidth = 0x555;

    for (const sample of render(oscillator, 500)) {
      expect([0, WAVEFORM_MAX]).toContain(sample);
    }
  });
});

describe("SidOscillator — noise", () => {
  it("shifts on the rising edge of accumulator bit 19", () => {
    const oscillator = makeOscillator(0x80000, CONTROL_NOISE);
    const before = oscillator.noiseLfsr;

    oscillator.clock(false); // accumulator 0x80000: bit 19 rises

    expect(oscillator.noiseLfsr).not.toBe(before);
  });

  it("holds steady between shifts", () => {
    const oscillator = makeOscillator(0x1000, CONTROL_NOISE);
    const samples = render(oscillator, 32);

    // At this frequency bit 19 has not moved, so every sample matches.
    expect(new Set(samples).size).toBe(1);
  });

  it("produces a wide spread of values over time", () => {
    const samples = render(makeOscillator(0x80000, CONTROL_NOISE), 4000);

    expect(new Set(samples).size).toBeGreaterThan(50);
  });

  it("scatters exactly eight LFSR bits into the output word", () => {
    const oscillator = makeOscillator(0, CONTROL_NOISE);
    oscillator.noiseLfsr = 0x7fffff; // every bit set

    // Bits 11..4 set, bits 3..0 always clear.
    expect(oscillator.noise()).toBe(0xff0);
  });

  it("leaves the low four bits clear whatever the register holds", () => {
    const oscillator = makeOscillator(0x80000, CONTROL_NOISE);

    for (const sample of render(oscillator, 2000)) {
      expect(sample & 0x00f).toBe(0);
    }
  });

  it("never settles to zero, which would silence the voice for good", () => {
    const oscillator = makeOscillator(0x80000, CONTROL_NOISE);
    oscillator.noiseLfsr = 1;

    for (let i = 0; i < 5000; i++) oscillator.clock(false);

    expect(oscillator.noiseLfsr).not.toBe(0);
  });
});

describe("SidOscillator — hard sync", () => {
  it("restarts the accumulator when the sync source wraps", () => {
    const oscillator = makeOscillator(0x100000, CONTROL_SYNC | CONTROL_SAWTOOTH);

    oscillator.clock(false);
    oscillator.clock(false);
    expect(oscillator.accumulator).toBe(0x200000);

    oscillator.clock(true);
    expect(oscillator.accumulator).toBe(0);
  });

  it("ignores the sync source when the SYNC bit is clear", () => {
    const oscillator = makeOscillator(0x100000, CONTROL_SAWTOOTH);

    oscillator.clock(true);

    expect(oscillator.accumulator).toBe(0x100000);
  });

  it("produces a waveform locked to the source's period", () => {
    const source = makeOscillator(0x40000, CONTROL_SAWTOOTH);
    const synced = makeOscillator(0x130000, CONTROL_SYNC | CONTROL_SAWTOOTH);

    const samples: number[] = [];
    for (let i = 0; i < 256; i++) {
      source.clock(false);
      synced.clock(source.wrapped);
      samples.push(synced.output(0));
    }

    // Every reset drops the sawtooth back to a low value; the source wraps twice
    // in 256 cycles at this frequency.
    const resets = samples.filter((sample, index) => index > 0 && sample < samples[index - 1]).length;
    expect(resets).toBeGreaterThanOrEqual(2);
  });
});

describe("SidOscillator — combined waveforms", () => {
  it("is far quieter than either waveform alone", () => {
    const alone = render(makeOscillator(0x10000, CONTROL_SAWTOOTH), 256);
    const combined = render(makeOscillator(0x10000, CONTROL_SAWTOOTH | CONTROL_TRIANGLE), 256);

    const mean = (values: number[]) => values.reduce((total, value) => total + value, 0) / values.length;
    expect(mean(combined)).toBeLessThan(mean(alone) / 2);
  });

  it("never exceeds the wire-AND it is built from", () => {
    const oscillator = makeOscillator(0, CONTROL_SAWTOOTH | CONTROL_TRIANGLE);

    for (let top = 0; top <= 0xfff; top += 7) {
      oscillator.accumulator = top << 12;
      const saw = oscillator.sawtooth();
      const triangle = oscillator.triangle(0);
      // Bleeding redistributes charge, so the sum cannot rise above the inputs.
      expect(oscillator.output(0)).toBeLessThanOrEqual(Math.max(saw, triangle));
    }
  });

  it("stays within the 12-bit range", () => {
    const oscillator = makeOscillator(0x10000, CONTROL_SAWTOOTH | CONTROL_TRIANGLE);

    for (const sample of render(oscillator, 512)) {
      expect(sample).toBeGreaterThanOrEqual(0);
      expect(sample).toBeLessThanOrEqual(WAVEFORM_MAX);
    }
  });

  /*
   * Every value each combination can produce, summed, as it was when the bus
   * model ran for every chip cycle. It is looked up now: this is what says
   * the lookup changed no sample.
   */
  it.each([
    ["pulse and sawtooth", CONTROL_PULSE | CONTROL_SAWTOOTH, 1170753820],
    ["pulse and triangle", CONTROL_PULSE | CONTROL_TRIANGLE, 1291157504],
    ["sawtooth and triangle", CONTROL_SAWTOOTH | CONTROL_TRIANGLE, 2728047849],
    ["all three", CONTROL_PULSE | CONTROL_SAWTOOTH | CONTROL_TRIANGLE, 2728047849],
  ])("gives %s the values it always had, across the whole cycle", (_name, control, expected) => {
    const oscillator = makeOscillator(0, control);
    oscillator.pulseWidth = 0;

    let sum = 0;
    for (let top = 0; top <= WAVEFORM_MAX; top++) {
      oscillator.accumulator = top << 12;
      sum = (sum * 31 + oscillator.output(0)) >>> 0;
    }

    expect(sum).toBe(expected);
  });

  it("lets pulse gate the other waveforms", () => {
    const oscillator = makeOscillator(0x10000, CONTROL_PULSE | CONTROL_SAWTOOTH);
    oscillator.pulseWidth = 0x800;

    const samples = render(oscillator, 256);

    // The half of the cycle where pulse is low is silent.
    expect(samples.filter((sample) => sample === 0).length).toBeGreaterThanOrEqual(128);
  });

  it("silences a voice that combines noise with anything else", () => {
    const oscillator = makeOscillator(0x80000, CONTROL_NOISE | CONTROL_SAWTOOTH);

    expect(new Set(render(oscillator, 500))).toEqual(new Set([0]));
  });

  it("is silent with no waveform selected", () => {
    expect(new Set(render(makeOscillator(0x10000, 0), 256))).toEqual(new Set([0]));
  });

  it("is deterministic", () => {
    const once = render(makeOscillator(0x12345, CONTROL_SAWTOOTH | CONTROL_TRIANGLE), 512);
    const twice = render(makeOscillator(0x12345, CONTROL_SAWTOOTH | CONTROL_TRIANGLE), 512);

    expect(once).toEqual(twice);
  });

  it("leaves a single selected waveform untouched by the bus model", () => {
    const oscillator = makeOscillator(0, CONTROL_SAWTOOTH);
    oscillator.accumulator = 0xabc000;

    expect(oscillator.output(0)).toBe(0xabc);
  });
});

describe("ringSourceIndex", () => {
  it("wires each voice to the one before it, wrapping at zero", () => {
    expect(ringSourceIndex(0)).toBe(2);
    expect(ringSourceIndex(1)).toBe(0);
    expect(ringSourceIndex(2)).toBe(1);
  });

  it("respects a different voice count", () => {
    expect(ringSourceIndex(0, 4)).toBe(3);
  });
});
