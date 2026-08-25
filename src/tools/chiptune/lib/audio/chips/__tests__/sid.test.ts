import type { SidConfig, SidFilterCharacter, SidModel } from "@/tools/chiptune/lib/types";
import { amplitudeToDb, peakLevel, rmsLevel } from "@/core/lib/audio/mix";
import { ChipDecimator } from "@/core/lib/audio/dsp";
import { binForFrequency, magnitudeSpectrum, peakNear } from "@/core/lib/audio/fft";
import { buildVolumeCurve, SID_CLOCKS, SidChip } from "../sid";
import { cutoffToHz, FILTER_CUTOFF_MAX, FILTER_RESONANCE_MAX, resonanceToQ, SidFilter } from "../sidFilter";
import { CONTROL_GATE, CONTROL_PULSE, CONTROL_SAWTOOTH, CONTROL_TRIANGLE } from "../sidOscillator";

const CLOCK = SID_CLOCKS.pal;

function makeSid(overrides: Partial<SidConfig> = {}): SidChip {
  return new SidChip({
    kind: "sid",
    model: "6581",
    clockHz: CLOCK,
    filterCharacter: "6581-average",
    filter: { cutoff: 0, resonance: 0, lowpass: false, bandpass: false, highpass: false },
    volume: 15,
    ...overrides,
  });
}

/**
 * Frequency register value for a pitch, from the documented relationship.
 *
 * Throws rather than masking: the register is only 16 bits, so a pitch above
 * about 3.85 kHz at PAL clock silently aliases down to a much lower note if you
 * let it wrap — which is exactly the trap this helper exists to avoid.
 */
function freqRegister(hz: number, clockHz = CLOCK): number {
  const value = Math.round((hz * 2 ** 24) / clockHz);
  if (value > 0xffff) {
    throw new Error(`freqRegister: ${hz} Hz exceeds the SID's range at ${clockHz} Hz`);
  }
  return value;
}

/** Play a voice at full volume with no filter, returning its mono sum. */
function renderVoice(chip: SidChip, cycles: number): Float32Array {
  const out = new Float32Array(3);
  const samples = new Float32Array(cycles);
  for (let i = 0; i < cycles; i++) {
    chip.tick(out);
    samples[i] = out[0] + out[1] + out[2];
  }
  return samples;
}

function setVoice(chip: SidChip, voice: number, frequency: number, control: number): void {
  const base = voice * 7;
  chip.write(base, frequency & 0xff);
  chip.write(base + 1, (frequency >> 8) & 0xff);
  chip.write(base + 5, 0x00); // instant attack, instant decay
  chip.write(base + 6, 0xf0); // full sustain, instant release
  chip.write(base + 4, control | CONTROL_GATE);
}

describe("buildVolumeCurve", () => {
  it("is linear on the 8580", () => {
    const curve = buildVolumeCurve("8580");

    for (let level = 0; level < 16; level++) {
      expect(curve[level]).toBeCloseTo(level / 15, 10);
    }
  });

  it("is silent at zero and full scale at fifteen on both models", () => {
    for (const model of ["6581", "8580"] as SidModel[]) {
      const curve = buildVolumeCurve(model);
      expect(curve[0]).toBe(0);
      expect(curve[15]).toBeCloseTo(1, 10);
    }
  });

  it("bows away from linear on the 6581, which is audible as timbre", () => {
    const curve = buildVolumeCurve("6581");
    let maxDeviation = 0;
    for (let level = 1; level < 15; level++) {
      maxDeviation = Math.max(maxDeviation, Math.abs(curve[level] - level / 15));
    }

    expect(maxDeviation).toBeGreaterThan(0.02);
  });

  it("stays monotonic despite the ladder mismatch", () => {
    const curve = buildVolumeCurve("6581");
    for (let level = 1; level < 16; level++) {
      expect(curve[level]).toBeGreaterThan(curve[level - 1]);
    }
  });
});

describe("cutoffToHz", () => {
  const characters: SidFilterCharacter[] = ["6581-average", "6581-bright", "8580-linear"];

  it.each(characters)("[%s] rises monotonically across the register range", (character) => {
    let previous = -1;
    for (let cutoff = 0; cutoff <= FILTER_CUTOFF_MAX; cutoff += 64) {
      const hz = cutoffToHz(cutoff, character);
      expect(hz).toBeGreaterThan(previous);
      previous = hz;
    }
  });

  it.each(characters)("[%s] stays inside the audible range", (character) => {
    expect(cutoffToHz(0, character)).toBeGreaterThan(20);
    expect(cutoffToHz(FILTER_CUTOFF_MAX, character)).toBeLessThan(20000);
  });

  it("is a straight line for the 8580", () => {
    const low = cutoffToHz(0, "8580-linear");
    const mid = cutoffToHz(FILTER_CUTOFF_MAX / 2, "8580-linear");
    const high = cutoffToHz(FILTER_CUTOFF_MAX, "8580-linear");

    expect(mid).toBeCloseTo((low + high) / 2, 0);
  });

  it("opens late on the 6581, which is what makes it sound murky", () => {
    const halfway = cutoffToHz(FILTER_CUTOFF_MAX / 2, "6581-average");
    const top = cutoffToHz(FILTER_CUTOFF_MAX, "6581-average");

    // Half the knob's travel yields well under a quarter of its range.
    expect(halfway).toBeLessThan(top / 4);
  });

  it("opens sooner and reaches higher on the bright variant", () => {
    const mid = FILTER_CUTOFF_MAX / 2;

    expect(cutoffToHz(mid, "6581-bright")).toBeGreaterThan(cutoffToHz(mid, "6581-average"));
    expect(cutoffToHz(FILTER_CUTOFF_MAX, "6581-bright")).toBeGreaterThan(
      cutoffToHz(FILTER_CUTOFF_MAX, "6581-average"),
    );
  });

  it("clamps out-of-range register values", () => {
    expect(cutoffToHz(-100, "8580-linear")).toBe(cutoffToHz(0, "8580-linear"));
    expect(cutoffToHz(99999, "8580-linear")).toBe(cutoffToHz(FILTER_CUTOFF_MAX, "8580-linear"));
  });
});

describe("resonanceToQ", () => {
  it("starts near critical damping and rises to a pronounced peak", () => {
    expect(resonanceToQ(0)).toBeCloseTo(0.707, 3);
    expect(resonanceToQ(FILTER_RESONANCE_MAX)).toBeGreaterThan(7);
  });

  it("is monotonic and clamped", () => {
    for (let resonance = 1; resonance <= FILTER_RESONANCE_MAX; resonance++) {
      expect(resonanceToQ(resonance)).toBeGreaterThan(resonanceToQ(resonance - 1));
    }
    expect(resonanceToQ(-5)).toBe(resonanceToQ(0));
    expect(resonanceToQ(99)).toBe(resonanceToQ(FILTER_RESONANCE_MAX));
  });
});

describe("SidFilter", () => {
  const config = (overrides: Partial<Parameters<SidFilter["process"]>[1]> = {}) => ({
    cutoff: 1024,
    resonance: 0,
    lowpass: true,
    bandpass: false,
    highpass: false,
    ...overrides,
  });

  function sweep(filter: SidFilter, frequency: number, options = config()): number {
    let peak = 0;
    for (let i = 0; i < 20000; i++) {
      const input = Math.sin((2 * Math.PI * frequency * i) / CLOCK);
      const output = filter.process(input, options);
      if (i > 8000) peak = Math.max(peak, Math.abs(output));
    }
    return peak;
  }

  it("passes low frequencies and rejects high ones in lowpass mode", () => {
    const character: SidFilterCharacter = "8580-linear";
    const cutoffHz = cutoffToHz(1024, character);

    const below = sweep(new SidFilter(CLOCK, character), cutoffHz / 8);
    const above = sweep(new SidFilter(CLOCK, character), cutoffHz * 8);

    expect(below).toBeGreaterThan(0.5);
    expect(amplitudeToDb(above / below)).toBeLessThan(-20);
  });

  it("rejects low frequencies in highpass mode", () => {
    const character: SidFilterCharacter = "8580-linear";
    const cutoffHz = cutoffToHz(1024, character);
    const options = config({ lowpass: false, highpass: true });

    const below = sweep(new SidFilter(CLOCK, character), cutoffHz / 8, options);
    const above = sweep(new SidFilter(CLOCK, character), cutoffHz * 8, options);

    expect(amplitudeToDb(below / above)).toBeLessThan(-20);
  });

  it("peaks around the cutoff in bandpass mode", () => {
    const character: SidFilterCharacter = "8580-linear";
    const cutoffHz = cutoffToHz(1024, character);
    const options = config({ lowpass: false, bandpass: true, resonance: 10 });
    const filterAt = (hz: number) => sweep(new SidFilter(CLOCK, character), hz, options);

    const atCutoff = filterAt(cutoffHz);
    expect(atCutoff).toBeGreaterThan(filterAt(cutoffHz / 8));
    expect(atCutoff).toBeGreaterThan(filterAt(cutoffHz * 8));
  });

  it("is silent when no mode is selected, as routing into a dead filter is", () => {
    const filter = new SidFilter(CLOCK, "8580-linear");
    const options = config({ lowpass: false });

    expect(sweep(filter, 1000, options)).toBe(0);
  });

  it("stays bounded and finite across the whole cutoff-by-resonance grid", () => {
    for (const character of ["6581-average", "6581-bright", "8580-linear"] as SidFilterCharacter[]) {
      for (let cutoff = 0; cutoff <= FILTER_CUTOFF_MAX; cutoff += 256) {
        for (let resonance = 0; resonance <= FILTER_RESONANCE_MAX; resonance += 3) {
          const filter = new SidFilter(CLOCK, character);
          const options = config({ cutoff, resonance, bandpass: true, highpass: true });
          let peak = 0;
          for (let i = 0; i < 3000; i++) {
            const output = filter.process(Math.sin((2 * Math.PI * 1000 * i) / CLOCK), options);
            expect(Number.isFinite(output)).toBe(true);
            peak = Math.max(peak, Math.abs(output));
          }
          expect(peak).toBeLessThan(50);
        }
      }
    }
  });

  it("resonates more at higher resonance settings", () => {
    const character: SidFilterCharacter = "8580-linear";
    const cutoffHz = cutoffToHz(1024, character);
    const at = (resonance: number) =>
      sweep(new SidFilter(CLOCK, character), cutoffHz, config({ resonance, bandpass: true, lowpass: false }));

    expect(at(15)).toBeGreaterThan(at(0) * 2);
  });

  it("retunes when the character changes", () => {
    const filter = new SidFilter(CLOCK, "6581-average");
    const options = config({ cutoff: 1024 });
    const murky = sweep(filter, 4000, options);

    filter.setCharacter("6581-bright");
    const bright = sweep(filter, 4000, options);

    // The same register value opens further on the bright curve.
    expect(bright).toBeGreaterThan(murky);
  });
});

describe("SidChip — registers", () => {
  it("ignores out-of-range registers", () => {
    const chip = makeSid();

    expect(() => chip.write(-1, 1)).not.toThrow();
    expect(() => chip.write(0x99, 1)).not.toThrow();
    expect(chip.read(0x99)).toBe(0);
  });

  it("assembles a 16-bit frequency from its register pair", () => {
    const chip = makeSid();
    setVoice(chip, 0, 0x1234, CONTROL_SAWTOOTH);

    expect(chip.read(0)).toBe(0x34);
    expect(chip.read(1)).toBe(0x12);
  });

  it("reads voice 3's oscillator back, which drivers use as a random source", () => {
    const chip = makeSid();
    setVoice(chip, 2, freqRegister(3000), CONTROL_SAWTOOTH);

    const out = new Float32Array(3);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      chip.tick(out);
      seen.add(chip.read(0x1b));
    }

    expect(seen.size).toBeGreaterThan(20);
  });

  it("reads voice 3's envelope back", () => {
    const chip = makeSid();
    const base = 14;
    chip.write(base + 5, 0x50); // slow attack
    chip.write(base + 6, 0xf0);
    chip.write(base + 4, CONTROL_SAWTOOTH | CONTROL_GATE);

    const out = new Float32Array(3);
    for (let i = 0; i < 200000; i++) chip.tick(out);

    expect(chip.read(0x1c)).toBeGreaterThan(0);
  });

  it("tops out around 3.85 kHz at PAL clock, which the editor must warn about", () => {
    // The frequency register is 16 bits, so the highest note a SID can play is
    // 0xFFFF * clock / 2^24 — below the top of a piano keyboard.
    const highest = (0xffff * CLOCK) / 2 ** 24;

    expect(highest).toBeGreaterThan(3800);
    expect(highest).toBeLessThan(3900);
    expect(() => freqRegister(4000)).toThrow(/exceeds the SID's range/);
  });

  it("clears every register on reset", () => {
    const chip = makeSid();
    setVoice(chip, 0, 0x1234, CONTROL_SAWTOOTH);
    chip.reset();

    expect(chip.read(0)).toBe(0);
    expect(chip.read(4)).toBe(0);
  });
});

describe("SidChip — voices", () => {
  it("produces sound from a gated voice and silence from an ungated one", () => {
    const gatedChip = makeSid();
    gatedChip.write(0x18, 0x0f);
    setVoice(gatedChip, 0, freqRegister(440), CONTROL_SAWTOOTH);

    const silentChip = makeSid();
    silentChip.write(0x18, 0x0f);
    silentChip.write(4, CONTROL_SAWTOOTH); // no gate

    expect(rmsLevel(renderVoice(gatedChip, 20000))).toBeGreaterThan(0.05);
    expect(rmsLevel(renderVoice(silentChip, 20000))).toBe(0);
  });

  it("centres the waveform so the output swings both ways", () => {
    const chip = makeSid();
    chip.write(0x18, 0x0f);
    setVoice(chip, 0, freqRegister(440), CONTROL_SAWTOOTH);

    const samples = renderVoice(chip, 20000);

    expect(Math.min(...samples)).toBeLessThan(-0.3);
    expect(Math.max(...samples)).toBeGreaterThan(0.3);
  });

  it("scales output by the master volume", () => {
    const level = (volume: number) => {
      const chip = makeSid();
      chip.write(0x18, volume);
      setVoice(chip, 0, freqRegister(440), CONTROL_SAWTOOTH);
      return peakLevel(renderVoice(chip, 20000));
    };

    expect(level(0)).toBe(0);
    expect(level(7)).toBeLessThan(level(15));
  });

  it("plays three voices at once", () => {
    const chip = makeSid();
    chip.write(0x18, 0x0f);
    setVoice(chip, 0, freqRegister(220), CONTROL_SAWTOOTH);
    setVoice(chip, 1, freqRegister(330), CONTROL_TRIANGLE);
    chip.write(16, 0x00);
    chip.write(17, 0x08); // pulse width for voice 3
    setVoice(chip, 2, freqRegister(440), CONTROL_PULSE);

    const out = new Float32Array(3);
    const active = [0, 0, 0];
    for (let i = 0; i < 20000; i++) {
      chip.tick(out);
      for (let voice = 0; voice < 3; voice++) if (out[voice] !== 0) active[voice]++;
    }

    for (const count of active) expect(count).toBeGreaterThan(1000);
  });

  it("disconnects voice 3 when bit 7 of the mode register is set", () => {
    const chip = makeSid();
    chip.write(0x18, 0x8f);
    setVoice(chip, 2, freqRegister(440), CONTROL_SAWTOOTH);

    const out = new Float32Array(3);
    for (let i = 0; i < 5000; i++) {
      chip.tick(out);
      expect(out[2]).toBe(0);
    }
  });
});

describe("SidChip — filter routing", () => {
  it("routes a voice through the filter when its routing bit is set", () => {
    const unfiltered = makeSid();
    unfiltered.write(0x18, 0x0f);
    setVoice(unfiltered, 0, freqRegister(3000), CONTROL_SAWTOOTH);

    const filtered = makeSid();
    filtered.write(0x18, 0x1f); // lowpass on
    filtered.write(0x15, 0);
    filtered.write(0x16, 4); // very low cutoff
    filtered.write(0x17, 0x01); // route voice 1
    setVoice(filtered, 0, freqRegister(3000), CONTROL_SAWTOOTH);

    // A 4 kHz tone through a barely-open lowpass loses most of its level.
    expect(rmsLevel(renderVoice(filtered, 40000))).toBeLessThan(
      rmsLevel(renderVoice(unfiltered, 40000)) / 3,
    );
  });

  it("leaves unrouted voices untouched by the filter", () => {
    const chip = makeSid();
    chip.write(0x18, 0x1f);
    chip.write(0x16, 4);
    chip.write(0x17, 0x00); // nothing routed
    setVoice(chip, 0, freqRegister(3000), CONTROL_SAWTOOTH);

    expect(rmsLevel(renderVoice(chip, 40000))).toBeGreaterThan(0.05);
  });
});

describe("SidChip — through the decimator", () => {
  it("renders a pulse wave with clean odd harmonics and no aliasing", () => {
    const OUTPUT_RATE = 48000;
    const FFT_LENGTH = 4096;
    // 750 Hz is exactly bin 64 at this transform size.
    const TONE_HZ = 750;

    const chip = makeSid();
    chip.write(0x18, 0x0f);
    chip.write(2, 0x00);
    chip.write(3, 0x08); // 50% duty
    setVoice(chip, 0, freqRegister(TONE_HZ), CONTROL_PULSE);

    const decimator = new ChipDecimator(chip.internalRate, OUTPUT_RATE, "accurate");
    const levels = new Float32Array(3);
    const output = new Float32Array(FFT_LENGTH * 2);

    let written = 0;
    while (written < output.length) {
      chip.tick(levels);
      decimator.push(levels[0] + levels[1] + levels[2]);
      const sample = decimator.read();
      if (sample !== null) output[written++] = sample;
    }

    const spectrum = magnitudeSpectrum(output.subarray(FFT_LENGTH));
    const bin = (harmonic: number) => binForFrequency(TONE_HZ * harmonic, FFT_LENGTH, OUTPUT_RATE);
    const fundamental = peakNear(spectrum, bin(1), 3);

    expect(fundamental).toBeGreaterThan(0.1);
    for (const harmonic of [3, 5, 7]) {
      expect(peakNear(spectrum, bin(harmonic), 3)).toBeCloseTo(fundamental / harmonic, 1);
    }

    const floor = fundamental * 10 ** (-60 / 20);
    const offenders: number[] = [];
    for (let index = 8; index < spectrum.length; index++) {
      let nearHarmonic = false;
      for (let harmonic = 1; harmonic * bin(1) < spectrum.length; harmonic += 2) {
        if (Math.abs(index - harmonic * bin(1)) <= 4) nearHarmonic = true;
      }
      if (!nearHarmonic && spectrum[index] > floor) offenders.push(index);
    }
    expect(offenders).toEqual([]);
  });
});

describe("SidChip — model and determinism", () => {
  it("uses a linear volume curve after switching to the 8580", () => {
    const chip = makeSid();
    chip.setModel("8580", "8580-linear");

    const level = (volume: number) => {
      chip.reset();
      chip.write(0x18, volume);
      setVoice(chip, 0, freqRegister(440), CONTROL_SAWTOOTH);
      return peakLevel(renderVoice(chip, 20000));
    };

    const half = level(8);
    const full = level(15);
    expect(half / full).toBeCloseTo(8 / 15, 1);
  });

  it("renders identically from the same register sequence", () => {
    const render = () => {
      const chip = makeSid();
      chip.write(0x18, 0x1f);
      chip.write(0x16, 0x40);
      chip.write(0x17, 0x71);
      setVoice(chip, 0, freqRegister(220), CONTROL_SAWTOOTH);
      setVoice(chip, 1, freqRegister(440), CONTROL_TRIANGLE);
      return Array.from(renderVoice(chip, 30000));
    };

    expect(render()).toEqual(render());
  });

  it("returns to a repeatable state on reset", () => {
    const chip = makeSid();
    chip.write(0x18, 0x0f);
    setVoice(chip, 0, freqRegister(440), CONTROL_SAWTOOTH);
    const first = Array.from(renderVoice(chip, 5000));

    chip.reset();
    chip.write(0x18, 0x0f);
    setVoice(chip, 0, freqRegister(440), CONTROL_SAWTOOTH);

    expect(Array.from(renderVoice(chip, 5000))).toEqual(first);
  });
});
