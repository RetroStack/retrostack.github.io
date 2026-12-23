import type { AyConfig, AyVariant } from "@/tools/chiptune/lib/types";
import { amplitudeToDb, DcBlocker } from "@/core/lib/audio/mix";
import { ChipDecimator } from "@/core/lib/audio/dsp";
import { binForFrequency, magnitudeSpectrum, peakNear } from "@/core/lib/audio/fft";
import {
  AY_CLOCK_DIVIDER,
  AY_CLOCKS,
  AY_VOLUME_TABLE,
  AyChip,
  ayStereoMatrix,
  buildVolumeTable,
  decodeEnvelopeShape,
  YM_VOLUME_TABLE,
} from "../ay";

const CLOCK = AY_CLOCKS.zxSpectrum;

function makeChip(variant: AyVariant = "ay-3-8910", clockHz: number = CLOCK): AyChip {
  const config: AyConfig = { kind: "ay", variant, clockHz, stereoMode: "mono" };
  return new AyChip(config);
}

/** Enable tone on the given channels; R7 bits are active-low. */
function mixerToneOnly(channels: number[]): number {
  let value = 0xff;
  for (const channel of channels) value &= ~(1 << channel);
  return value & 0xff;
}

function renderChannel(chip: AyChip, ticks: number, channel = 0): Float32Array {
  const out = new Float32Array(3);
  const samples = new Float32Array(ticks);
  for (let i = 0; i < ticks; i++) {
    chip.tick(out);
    samples[i] = out[channel];
  }
  return samples;
}

/** Count level transitions, which is twice the square wave's frequency. */
function countToggles(samples: Float32Array): number {
  let toggles = 0;
  for (let i = 1; i < samples.length; i++) {
    if (samples[i] !== samples[i - 1]) toggles++;
  }
  return toggles;
}

describe("buildVolumeTable", () => {
  it("silences level zero rather than merely turning it down", () => {
    expect(AY_VOLUME_TABLE[0]).toBe(0);
    expect(YM_VOLUME_TABLE[0]).toBe(0);
  });

  it("reaches full scale at the top level", () => {
    expect(AY_VOLUME_TABLE[15]).toBeCloseTo(1, 10);
    expect(YM_VOLUME_TABLE[31]).toBeCloseTo(1, 10);
  });

  it("is strictly monotonic above silence", () => {
    for (const table of [AY_VOLUME_TABLE, YM_VOLUME_TABLE]) {
      for (let level = 2; level < table.length; level++) {
        expect(table[level]).toBeGreaterThan(table[level - 1]);
      }
    }
  });

  it("steps the AY table by about 1.5 dB, as the datasheet specifies", () => {
    for (let level = 2; level < AY_VOLUME_TABLE.length; level++) {
      const step = amplitudeToDb(AY_VOLUME_TABLE[level]) - amplitudeToDb(AY_VOLUME_TABLE[level - 1]);
      expect(step).toBeCloseTo(1.5, 6);
    }
  });

  it("halves the step for the YM2149, which spreads the range over 32 levels", () => {
    const step = amplitudeToDb(YM_VOLUME_TABLE[31]) - amplitudeToDb(YM_VOLUME_TABLE[30]);

    expect(step).toBeCloseTo(0.75, 6);
  });

  it("subdivides the AY's steps, so AY level n equals YM level 2n+1", () => {
    // 2n rather than 2n+1 would sit half a step low and leave the top level
    // short of full scale.
    for (let level = 1; level < 16; level++) {
      expect(YM_VOLUME_TABLE[level * 2 + 1]).toBeCloseTo(AY_VOLUME_TABLE[level], 10);
    }
  });

  it("accepts an arbitrary size and step", () => {
    const table = buildVolumeTable(4, 6);

    expect(table[0]).toBe(0);
    expect(table[3]).toBeCloseTo(1, 10);
    expect(amplitudeToDb(table[2]) - amplitudeToDb(table[1])).toBeCloseTo(6, 6);
  });
});

describe("AyChip — tone generation", () => {
  it("runs its counters at the master clock divided by eight", () => {
    expect(makeChip().internalRate).toBe(CLOCK / AY_CLOCK_DIVIDER);
  });

  it.each([
    [1, 0],
    [16, 0],
    [100, 0],
    [255, 0],
    [1000, 0],
  ])("produces clock / (16 * %i) on channel %i", (period) => {
    const chip = makeChip();
    chip.write(7, mixerToneOnly([0]));
    chip.write(8, 15);
    chip.write(0, period & 0xff);
    chip.write(1, (period >> 8) & 0x0f);

    const ticks = 400000;
    const toggles = countToggles(renderChannel(chip, ticks));

    const measured = (toggles / 2) * (chip.internalRate / ticks);
    const expected = CLOCK / (16 * period);
    expect(measured).toBeCloseTo(expected, -Math.max(0, Math.floor(Math.log10(expected)) - 2));
  });

  it("treats period zero as one, rather than dividing by zero", () => {
    const chip = makeChip();
    chip.write(7, mixerToneOnly([0]));
    chip.write(8, 15);
    chip.write(0, 0);
    chip.write(1, 0);

    const samples = renderChannel(chip, 1000);

    // Period 1 toggles every tick.
    expect(countToggles(samples)).toBe(999);
  });

  it("weights the coarse register at 256, giving a 12-bit period", () => {
    const build = (fine: number, coarse: number) => {
      const chip = makeChip();
      chip.write(7, mixerToneOnly([0]));
      chip.write(8, 15);
      chip.write(0, fine);
      chip.write(1, coarse);
      return countToggles(renderChannel(chip, 20480));
    };

    // Period 256 via the coarse bit must toggle exactly half as often as period
    // 128 via the fine bits.
    expect(build(0x00, 0x01) * 2).toBe(build(0x80, 0x00));
  });

  it("ignores the coarse register above four bits, matching the 12-bit field", () => {
    const chip = makeChip();
    chip.write(7, mixerToneOnly([0]));
    chip.write(8, 15);
    chip.write(0, 0);
    chip.write(1, 0xf1); // only the low nibble is the period

    const withMasking = countToggles(renderChannel(chip, 5120));

    const reference = makeChip();
    reference.write(7, mixerToneOnly([0]));
    reference.write(8, 15);
    reference.write(0, 0);
    reference.write(1, 0x01);

    expect(withMasking).toBe(countToggles(renderChannel(reference, 5120)));
  });

  it("runs three independent tone channels", () => {
    const chip = makeChip();
    chip.write(7, mixerToneOnly([0, 1, 2]));
    for (let channel = 0; channel < 3; channel++) chip.write(8 + channel, 15);
    chip.write(0, 10);
    chip.write(2, 20);
    chip.write(4, 40);

    const out = new Float32Array(3);
    const toggles = [0, 0, 0];
    const previous = new Float32Array(3);
    for (let i = 0; i < 4000; i++) {
      chip.tick(out);
      for (let channel = 0; channel < 3; channel++) {
        if (i > 0 && out[channel] !== previous[channel]) toggles[channel]++;
        previous[channel] = out[channel];
      }
    }

    // Halving the period doubles the toggle count.
    expect(toggles[0]).toBeGreaterThan(toggles[1]);
    expect(toggles[1]).toBeGreaterThan(toggles[2]);
    expect(toggles[0] / toggles[1]).toBeCloseTo(2, 0);
  });
});

describe("AyChip — output shape", () => {
  it("is unipolar, swinging between zero and the level", () => {
    const chip = makeChip();
    chip.write(7, mixerToneOnly([0]));
    chip.write(8, 15);
    chip.write(0, 4);

    const samples = renderChannel(chip, 1000);

    expect(Math.min(...samples)).toBe(0);
    expect(Math.max(...samples)).toBeCloseTo(1, 6);
    for (const sample of samples) expect(sample).toBeGreaterThanOrEqual(0);
  });

  /*
   * A fixed level of 0 switches the channel off on both chips. The YM2149's
   * finer table was read at 2n+1 for every n, so level 0 read its second
   * entry, 22.5 dB under full scale: an idle channel held that as a steady
   * level, and a volume macro that had decayed to 0 was still heard.
   */
  describe("a fixed level of 0 on the YM2149", () => {
    it("is silent with the tone on", () => {
      const chip = makeChip("ym2149");
      chip.write(7, mixerToneOnly([0]));
      chip.write(8, 0);
      chip.write(0, 4);

      expect(Math.max(...renderChannel(chip, 1000))).toBe(0);
    });

    it("is silent with both sources off, where a channel sits at its level", () => {
      const chip = makeChip("ym2149");
      chip.write(7, 0xff);
      chip.write(8, 0);

      expect(Math.max(...renderChannel(chip, 100))).toBe(0);
    });

    it("leaves every level above it where it was: AY level n is YM level 2n+1", () => {
      for (let level = 1; level < 16; level++) {
        const ay = makeChip("ay-3-8910");
        const ym = makeChip("ym2149");
        for (const chip of [ay, ym]) {
          chip.write(7, 0xff);
          chip.write(8, level);
        }
        expect(renderChannel(ym, 4)[3]).toBeCloseTo(renderChannel(ay, 4)[3], 10);
        expect(renderChannel(ym, 4)[3]).toBeGreaterThan(0);
      }
    });
  });

  it("is silent when a channel's sources are disabled and its level is zero", () => {
    const chip = makeChip();
    chip.write(7, 0xff);
    chip.write(8, 0);

    expect(Math.max(...renderChannel(chip, 500))).toBe(0);
  });

  it("holds a DC level when both tone and noise are disabled, which is how it plays samples", () => {
    const chip = makeChip();
    chip.write(7, 0xff); // everything disabled
    chip.write(8, 15);

    const samples = renderChannel(chip, 500);

    expect(Math.min(...samples)).toBeCloseTo(1, 6);
    expect(Math.max(...samples)).toBeCloseTo(1, 6);
  });

  it("gates a channel off when the noise bit is low and noise is enabled", () => {
    const chip = makeChip();
    // Tone disabled, noise enabled on channel 0.
    chip.write(7, 0xff & ~(1 << 3));
    chip.write(8, 15);

    const samples = renderChannel(chip, 5000);

    expect(Math.min(...samples)).toBe(0);
    expect(Math.max(...samples)).toBeCloseTo(1, 6);
  });

  it("scales output by the fixed level when the envelope bit is clear", () => {
    const quiet = makeChip();
    quiet.write(7, 0xff);
    quiet.write(8, 7);
    const loud = makeChip();
    loud.write(7, 0xff);
    loud.write(8, 15);

    expect(Math.max(...renderChannel(quiet, 100))).toBeCloseTo(AY_VOLUME_TABLE[7], 6);
    expect(Math.max(...renderChannel(loud, 100))).toBeCloseTo(AY_VOLUME_TABLE[15], 6);
  });
});

describe("AyChip — noise generator", () => {
  it("produces both states over time", () => {
    const chip = makeChip();
    chip.write(7, 0xff & ~(1 << 3));
    chip.write(8, 15);
    chip.write(6, 1);

    const samples = renderChannel(chip, 20000);

    expect(samples.some((value) => value === 0)).toBe(true);
    expect(samples.some((value) => value > 0)).toBe(true);
  });

  it("shifts at half the rate its counter reaches the period", () => {
    const chip = makeChip();
    chip.write(7, 0xff & ~(1 << 3));
    chip.write(8, 15);
    chip.write(6, 1);

    const samples = renderChannel(chip, 100000);
    const toggles = countToggles(samples);

    // With period 1 the LFSR shifts every second tick, and a maximal-length
    // sequence changes state about half the time.
    expect(toggles).toBeGreaterThan(100000 / 8);
    expect(toggles).toBeLessThan(100000 / 2);
  });

  it("slows down as the noise period rises", () => {
    const fast = makeChip();
    fast.write(7, 0xff & ~(1 << 3));
    fast.write(8, 15);
    fast.write(6, 1);

    const slow = makeChip();
    slow.write(7, 0xff & ~(1 << 3));
    slow.write(8, 15);
    slow.write(6, 16);

    expect(countToggles(renderChannel(slow, 40000))).toBeLessThan(
      countToggles(renderChannel(fast, 40000)) / 4,
    );
  });

  it("never locks up, because the LFSR seeds non-zero", () => {
    const chip = makeChip();
    chip.write(7, 0xff & ~(1 << 3));
    chip.write(8, 15);
    chip.write(6, 1);
    chip.reset();
    chip.write(7, 0xff & ~(1 << 3));
    chip.write(8, 15);

    expect(countToggles(renderChannel(chip, 20000))).toBeGreaterThan(0);
  });
});

describe("decodeEnvelopeShape", () => {
  it("collapses every CONT-clear shape into a single held ramp", () => {
    for (const shape of [0, 1, 2, 3]) {
      expect(decodeEnvelopeShape(shape)).toEqual({ attacking: false, alternate: false, hold: true });
    }
    for (const shape of [4, 5, 6, 7]) {
      expect(decodeEnvelopeShape(shape)).toEqual({ attacking: true, alternate: true, hold: true });
    }
  });

  it("reads ATT, ALT and HOLD directly when CONT is set", () => {
    expect(decodeEnvelopeShape(0b1000)).toEqual({ attacking: false, alternate: false, hold: false });
    expect(decodeEnvelopeShape(0b1010)).toEqual({ attacking: false, alternate: true, hold: false });
    expect(decodeEnvelopeShape(0b1101)).toEqual({ attacking: true, alternate: false, hold: true });
    expect(decodeEnvelopeShape(0b1111)).toEqual({ attacking: true, alternate: true, hold: true });
  });

  it("masks anything above four bits", () => {
    expect(decodeEnvelopeShape(0xf8)).toEqual(decodeEnvelopeShape(0x08));
  });
});

describe("AyChip — envelope generator", () => {
  /** Envelope levels over time, sampled once per internal tick. */
  function envelopeLevels(shape: number, ticks: number): number[] {
    const chip = makeChip("ym2149");
    chip.write(11, 1); // fastest envelope: one step per tick
    chip.write(12, 0);
    chip.write(13, shape);

    const out = new Float32Array(3);
    const levels: number[] = [];
    for (let i = 0; i < ticks; i++) {
      levels.push(chip.envelopeLevel());
      chip.tick(out);
    }
    return levels;
  }

  it("ramps down over 32 steps for a decaying shape", () => {
    const levels = envelopeLevels(0b1000, 32);

    expect(levels[0]).toBe(31);
    expect(levels[16]).toBe(15);
    expect(levels[31]).toBe(0);
  });

  it("ramps up over 32 steps for an attacking shape", () => {
    const levels = envelopeLevels(0b1100, 32);

    expect(levels[0]).toBe(0);
    expect(levels[31]).toBe(31);
  });

  it.each([
    // shape, description, whether it holds, level entering the second phase
    [0b0000, "decay then silence", true, 0],
    [0b0100, "attack then silence", true, 0],
    [0b1000, "repeating decay", false, 31],
    [0b1001, "decay then hold at silence", true, 0],
    [0b1010, "decay/attack alternating", false, 0],
    [0b1011, "decay then hold at full", true, 31],
    [0b1100, "repeating attack", false, 0],
    [0b1101, "attack then hold at full", true, 31],
    [0b1110, "attack/decay alternating", false, 31],
    [0b1111, "attack then silence", true, 0],
  ])("shape %d (%s) enters its second phase correctly", (shape, _description, holds, atSecondPhase) => {
    const levels = envelopeLevels(shape, 200);

    expect(levels[32]).toBe(atSecondPhase);

    if (holds) {
      // A held shape freezes on that level for good.
      for (let tick = 32; tick < 200; tick++) expect(levels[tick]).toBe(atSecondPhase);
    } else {
      // A continuous shape repeats instead of settling. Alternating shapes take
      // two ramps to come back round, so 64 is the period that covers both.
      for (const tick of [70, 100, 130] as const) {
        expect(levels[tick]).toBe(levels[tick - 64]);
      }
    }
  });

  it.each([
    [0b1000, "repeating decay", "down"],
    [0b1100, "repeating attack", "up"],
  ])("shape %d (%s) ramps %s within a phase", (shape, _description, direction) => {
    const levels = envelopeLevels(shape, 32);

    for (let tick = 1; tick < 32; tick++) {
      if (direction === "up") expect(levels[tick]).toBeGreaterThan(levels[tick - 1]);
      else expect(levels[tick]).toBeLessThan(levels[tick - 1]);
    }
  });

  it("reverses direction each phase for the alternating shapes", () => {
    const alternating = envelopeLevels(0b1010, 64);

    // First phase falls, second rises.
    expect(alternating[31]).toBeLessThan(alternating[0]);
    expect(alternating[63]).toBeGreaterThan(alternating[32]);
  });

  it("keeps a held shape frozen indefinitely", () => {
    const levels = envelopeLevels(0b1011, 500);

    for (let i = 40; i < 500; i++) expect(levels[i]).toBe(31);
  });

  it("keeps a continuous shape cycling indefinitely", () => {
    const levels = envelopeLevels(0b1000, 200);

    expect(levels[0]).toBe(31);
    expect(levels[32]).toBe(31);
    expect(levels[64]).toBe(31);
    expect(levels[96]).toBe(31);
  });

  it("restarts when the shape register is rewritten, even with the same value", () => {
    const chip = makeChip("ym2149");
    chip.write(11, 1);
    chip.write(13, 0b1000);

    const out = new Float32Array(3);
    for (let i = 0; i < 16; i++) chip.tick(out);
    expect(chip.envelopeLevel()).toBeLessThan(31);

    chip.write(13, 0b1000);
    expect(chip.envelopeLevel()).toBe(31);
  });

  it("runs a full cycle at clock / (256 * period)", () => {
    const chip = makeChip("ym2149");
    const period = 4;
    chip.write(11, period);
    chip.write(12, 0);
    chip.write(13, 0b1000);

    const out = new Float32Array(3);
    // Advance clear of the top, then time a whole cycle back round to it.
    while (chip.envelopeLevel() === 31) {
      chip.tick(out);
    }
    let cycle = 0;
    do {
      chip.tick(out);
      cycle++;
    } while (chip.envelopeLevel() !== 31);

    const expectedTicks = 32 * period;
    expect(cycle).toBeCloseTo(expectedTicks, -1);
  });

  it("halves the AY's envelope resolution against the YM2149's", () => {
    const ay = makeChip("ay-3-8910");
    ay.write(11, 1);
    ay.write(13, 0b1000);

    expect(ay.envelopeLevel()).toBe(15);
  });

  it("drives channel volume when the amplitude register's envelope bit is set", () => {
    const chip = makeChip("ym2149");
    chip.write(7, 0xff); // no tone or noise: level is the envelope alone
    chip.write(8, 0x10); // use envelope
    chip.write(11, 8);
    chip.write(13, 0b1000); // decay

    const samples = renderChannel(chip, 4000);

    expect(samples[0]).toBeCloseTo(1, 3);
    expect(samples[samples.length - 1]).toBeLessThan(samples[0]);
  });
});

describe("AyChip — registers", () => {
  it("stores and returns register values", () => {
    const chip = makeChip();
    chip.write(0, 0x5a);

    expect(chip.read(0)).toBe(0x5a);
  });

  it("masks writes to a byte", () => {
    const chip = makeChip();
    chip.write(0, 0x1ff);

    expect(chip.read(0)).toBe(0xff);
  });

  it("ignores out-of-range registers instead of throwing", () => {
    const chip = makeChip();

    expect(() => chip.write(-1, 1)).not.toThrow();
    expect(() => chip.write(99, 1)).not.toThrow();
    expect(chip.read(-1)).toBe(0);
    expect(chip.read(99)).toBe(0);
  });

  it("powers on with every channel muted", () => {
    expect(makeChip().read(7)).toBe(0xff);
  });

  it("clears every register on reset", () => {
    const chip = makeChip();
    chip.write(0, 0xff);
    chip.write(8, 0x0f);
    chip.reset();

    expect(chip.read(0)).toBe(0);
    expect(chip.read(8)).toBe(0);
    expect(chip.read(7)).toBe(0xff);
  });
});

describe("AyChip — determinism", () => {
  it("renders identically from the same register sequence", () => {
    const render = () => {
      const chip = makeChip();
      chip.write(7, mixerToneOnly([0, 1, 2]));
      chip.write(0, 7);
      chip.write(2, 11);
      chip.write(4, 13);
      chip.write(6, 3);
      chip.write(8, 0x10);
      chip.write(9, 12);
      chip.write(10, 8);
      chip.write(11, 5);
      chip.write(13, 0b1010);
      return Array.from(renderChannel(chip, 5000));
    };

    expect(render()).toEqual(render());
  });

  it("returns to a repeatable state on reset", () => {
    const chip = makeChip();
    chip.write(7, mixerToneOnly([0]));
    chip.write(8, 15);
    chip.write(0, 5);
    const first = Array.from(renderChannel(chip, 500));

    chip.reset();
    chip.write(7, mixerToneOnly([0]));
    chip.write(8, 15);
    chip.write(0, 5);

    expect(Array.from(renderChannel(chip, 500))).toEqual(first);
  });
});

describe("AyChip — through the decimator", () => {
  // A tone landing off a bin centre smears across neighbouring bins, and that
  // window leakage is indistinguishable from aliasing at this threshold. So the
  // clock is chosen — not a machine's real one — to put the tone exactly on bin
  // 64: 1.536 MHz / (16 * 128) is 750 Hz, and 750 Hz is 64 * 48000 / 4096.
  const CLOCK = 1536000;
  const PERIOD = 128;
  const TONE_HZ = CLOCK / (16 * PERIOD);
  const OUTPUT_RATE = 48000;
  const FFT_LENGTH = 4096;

  function renderSpectrum(): Float64Array {
    const chip = makeChip("ay-3-8910", CLOCK);
    chip.write(7, mixerToneOnly([0]));
    chip.write(8, 15);
    chip.write(0, PERIOD & 0xff);
    chip.write(1, PERIOD >> 8);

    const decimator = new ChipDecimator(chip.internalRate, OUTPUT_RATE, "accurate");
    const levels = new Float32Array(3);
    const output = new Float32Array(FFT_LENGTH * 2);
    const blocker = new DcBlocker(OUTPUT_RATE);

    let written = 0;
    while (written < output.length) {
      chip.tick(levels);
      // Centre the unipolar DAC, as the output capacitor does on a real board.
      decimator.push(levels[0]);
      const sample = decimator.read();
      if (sample !== null) output[written++] = sample;
    }
    blocker.processBuffer(output);

    return magnitudeSpectrum(output.subarray(FFT_LENGTH));
  }

  it("produces a square wave's odd harmonics and suppresses the even ones", () => {
    const spectrum = renderSpectrum();
    const bin = (harmonic: number) => binForFrequency(TONE_HZ * harmonic, FFT_LENGTH, OUTPUT_RATE);

    const fundamental = peakNear(spectrum, bin(1), 3);
    expect(fundamental).toBeGreaterThan(0.1);

    for (const harmonic of [3, 5, 7]) {
      expect(peakNear(spectrum, bin(harmonic), 3)).toBeCloseTo(fundamental / harmonic, 1);
    }
    for (const harmonic of [2, 4, 6]) {
      expect(amplitudeToDb(peakNear(spectrum, bin(harmonic), 3) / fundamental)).toBeLessThan(-40);
    }
  });

  it("keeps aliasing below -60 dB relative to the fundamental", () => {
    const spectrum = renderSpectrum();
    const fundamentalBin = binForFrequency(TONE_HZ, FFT_LENGTH, OUTPUT_RATE);
    const fundamental = peakNear(spectrum, fundamentalBin, 3);
    const floor = fundamental * 10 ** (-60 / 20);

    const nearHarmonic = (bin: number) => {
      for (let harmonic = 1; harmonic * fundamentalBin < spectrum.length; harmonic += 2) {
        if (Math.abs(bin - harmonic * fundamentalBin) <= 4) return true;
      }
      return false;
    };

    const offenders: number[] = [];
    for (let bin = 8; bin < spectrum.length; bin++) {
      if (nearHarmonic(bin)) continue;
      if (spectrum[bin] > floor) offenders.push(bin);
    }

    expect(offenders).toEqual([]);
  });
});

describe("ayStereoMatrix", () => {
  it("puts A left and C right in ABC mode, with B centred", () => {
    const matrix = ayStereoMatrix("abc");

    expect([matrix[0], matrix[1]]).toEqual([1, 0]);
    expect(matrix[2]).toBeCloseTo(Math.SQRT1_2, 10);
    expect([matrix[4], matrix[5]]).toEqual([0, 1]);
  });

  it("swaps the outer pair in ACB mode", () => {
    const matrix = ayStereoMatrix("acb");

    expect([matrix[2], matrix[3]]).toEqual([0, 1]);
    expect(matrix[4]).toBeCloseTo(Math.SQRT1_2, 10);
  });

  it("centres everything in mono mode", () => {
    const matrix = ayStereoMatrix("mono");

    for (const gain of matrix) expect(gain).toBeCloseTo(Math.SQRT1_2, 10);
  });

  it("holds constant power for every channel", () => {
    for (const mode of ["mono", "abc", "acb"] as const) {
      const matrix = ayStereoMatrix(mode);
      for (let channel = 0; channel < 3; channel++) {
        const left = matrix[channel * 2];
        const right = matrix[channel * 2 + 1];
        expect(left * left + right * right).toBeCloseTo(1, 10);
      }
    }
  });
});
