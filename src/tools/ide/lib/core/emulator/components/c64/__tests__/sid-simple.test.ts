/**
 * The C64's SID, as far as this machine has one: three voices that sound.
 *
 * It kept the bytes written to its registers and made nothing of them, under
 * a comment that said it generated waveforms. What is here is from the 6581's
 * data sheet and how the chip is generally described: a 24-bit accumulator a
 * voice, stepped by the frequency register each cycle; sawtooth, triangle,
 * pulse and noise read off it; an envelope with the data sheet's attack times
 * and three times those for decay and release.
 */
import { SIDSimple } from "@/tools/ide/lib/core/emulator/components/c64/sid-simple";

const SID = 0xd400;
const CLOCK = 1022727;
const RATE = 44100;
/** A sixtieth of a second of the machine's clock. */
const FRAME = Math.round(CLOCK / 60);

const GATE = 0x01;
const TRIANGLE = 0x10;
const SAWTOOTH = 0x20;
const PULSE = 0x40;
const NOISE = 0x80;

/** The frequency register's value for a pitch in Hz. */
const pitch = (hz: number) => Math.round((hz * 0x1000000) / CLOCK);

function sid() {
  return new SIDSimple("sid", { start: SID, size: 0x400, clockHz: CLOCK });
}
type Chip = ReturnType<typeof sid>;
const poke = (chip: Chip, register: number, value: number) => chip.write(SID + register, value);

/** A voice set playing: its pitch, its waveform with the gate on, and an envelope that is full at once and stays. */
function play(chip: Chip, voice: number, hz: number, waveform: number, extra: { attackDecay?: number; sustainRelease?: number; pulseWidth?: number } = {}) {
  const base = voice * 7;
  const { attackDecay = 0x00, sustainRelease = 0xf0, pulseWidth = 0x800 } = extra;
  poke(chip, base + 0, pitch(hz) & 0xff);
  poke(chip, base + 1, pitch(hz) >> 8);
  poke(chip, base + 2, pulseWidth & 0xff);
  poke(chip, base + 3, pulseWidth >> 8);
  poke(chip, base + 5, attackDecay);
  poke(chip, base + 6, sustainRelease);
  poke(chip, base + 4, waveform | GATE);
}

/** Run the chip for a time and gather the sound it hands over, frame by frame. Null where it handed over none. */
function listen(chip: Chip, seconds: number): number[] | null {
  const samples: number[] = [];
  let heard = false;
  for (let frame = 0; frame < Math.round(seconds * 60); frame++) {
    chip.tick(FRAME);
    const output = chip.drainPeripheralOutput();
    if (output?.kind !== "audio") continue;
    heard = true;
    expect(output.sampleRate).toBe(RATE);
    expect(output.right).toEqual(output.left);
    samples.push(...output.left);
  }
  return heard ? samples : null;
}

/** How many times a second the sound crosses from below zero to above. */
const frequencyOf = (samples: number[]) => (samples.filter((sample, i) => i > 0 && samples[i - 1]! < 0 && sample >= 0).length * RATE) / samples.length;
const peak = (samples: number[]) => Math.max(...samples.map(Math.abs));
/** The fraction of the samples that are above zero. */
const dutyOf = (samples: number[]) => samples.filter((sample) => sample > 0).length / samples.length;

describe("a voice of the SID", () => {
  it("sounds at the pitch its frequency register sets", () => {
    const chip = sid();
    poke(chip, 0x18, 0x0f);
    play(chip, 0, 440, SAWTOOTH);

    const samples = listen(chip, 0.5)!;

    expect(frequencyOf(samples)).toBeGreaterThan(436);
    expect(frequencyOf(samples)).toBeLessThan(444);
    expect(peak(samples)).toBeGreaterThan(0.2);
    expect(peak(samples)).toBeLessThanOrEqual(1);
  });

  it("is silent until it is gated, and while the volume is at nothing", () => {
    const quiet = sid();
    poke(quiet, 0x18, 0x0f);
    poke(quiet, 0x00, 0x45);
    poke(quiet, 0x01, 0x1d);
    poke(quiet, 0x04, SAWTOOTH); // no gate
    expect(listen(quiet, 0.2)).toBeNull();

    const muted = sid();
    poke(muted, 0x18, 0x00);
    play(muted, 0, 440, SAWTOOTH);
    expect(listen(muted, 0.2)).toBeNull();
  });

  it("has a sawtooth that climbs and falls back, and a triangle that climbs and comes down again", () => {
    const steepest = (waveform: number) => {
      const chip = sid();
      poke(chip, 0x18, 0x0f);
      play(chip, 0, 220, waveform);
      const samples = listen(chip, 0.2)!.slice(RATE / 20);
      return Math.max(...samples.map((sample, i) => (i > 0 ? Math.abs(sample - samples[i - 1]!) : 0))) / peak(samples);
    };

    // The sawtooth's fall is its whole height in one step; the triangle never moves so far at once.
    expect(steepest(SAWTOOTH)).toBeGreaterThan(1.5);
    expect(steepest(TRIANGLE)).toBeLessThan(0.2);
  });

  it.each([
    [0x800, 0.5],
    [0x400, 0.75],
    [0xc00, 0.25],
  ])("has a pulse as wide as its pulse width says: %i is up for %f of the time", (pulseWidth, up) => {
    const chip = sid();
    poke(chip, 0x18, 0x0f);
    play(chip, 0, 220, PULSE, { pulseWidth });

    const samples = listen(chip, 0.3)!.slice(RATE / 20);

    expect(dutyOf(samples)).toBeGreaterThan(up - 0.03);
    expect(dutyOf(samples)).toBeLessThan(up + 0.03);
  });

  it("has noise that does not repeat as a tone does", () => {
    const chip = sid();
    poke(chip, 0x18, 0x0f);
    play(chip, 0, 2000, NOISE);

    const samples = listen(chip, 0.3)!.slice(RATE / 20);

    expect(new Set(samples.map((sample) => sample.toFixed(3))).size).toBeGreaterThan(100);
    // A tone at this register would cross zero 2000 times a second, evenly. Noise does not keep time.
    const crossings = samples.map((sample, i) => (i > 0 && samples[i - 1]! < 0 && sample >= 0 ? i : -1)).filter((i) => i >= 0);
    const gaps = new Set(crossings.slice(1).map((at, i) => at - crossings[i]!));
    expect(gaps.size).toBeGreaterThan(8);
  });
});

describe("a voice's envelope", () => {
  /** The loudest the sound was in each hundredth of a second. */
  const loudness = (samples: number[]) => {
    const out: number[] = [];
    for (let at = 0; at + RATE / 100 <= samples.length; at += RATE / 100) out.push(peak(samples.slice(at, at + RATE / 100)));
    return out;
  };

  it("rises over its attack time: half a second's attack is half way up after a quarter of one", () => {
    const chip = sid();
    poke(chip, 0x18, 0x0f);
    // Attack 10 is 500 ms; sustain at the top.
    play(chip, 0, 440, PULSE, { attackDecay: 0xa0, sustainRelease: 0xf0 });

    const level = loudness(listen(chip, 0.7)!);

    const full = level.at(-1)!;
    expect(level[25]! / full).toBeGreaterThan(0.4);
    expect(level[25]! / full).toBeLessThan(0.6);
    expect(level[2]! / full).toBeLessThan(0.1);
    expect(level[55]! / full).toBeGreaterThan(0.97);
  });

  it("falls to its sustain level and stays there", () => {
    const chip = sid();
    poke(chip, 0x18, 0x0f);
    // At once to the top, a 6 ms decay, sustain at 8 of 15.
    play(chip, 0, 440, PULSE, { attackDecay: 0x00, sustainRelease: 0x80 });

    const level = loudness(listen(chip, 0.5)!);

    const top = Math.max(...level.slice(0, 3));
    expect(level[20]! / top).toBeGreaterThan(0.48);
    expect(level[20]! / top).toBeLessThan(0.6);
    expect(level[45]).toBeCloseTo(level[20]!, 2);
  });

  it("dies away over its release time once the gate is taken off, and then the chip hands over no more", () => {
    const chip = sid();
    poke(chip, 0x18, 0x0f);
    // Release 9 is 750 ms.
    play(chip, 0, 440, PULSE, { sustainRelease: 0xf9 });
    listen(chip, 0.1);

    poke(chip, 0x04, PULSE); // the gate off
    const level = loudness(listen(chip, 1.0)!);

    expect(level[5]).toBeGreaterThan(level[40]!);
    expect(level[40]).toBeGreaterThan(level[70]!);
    // It falls fast and then slowly, as the chip's does: under a tenth of the way up well before the time is out.
    expect(level[40]! / level[0]!).toBeLessThan(0.25);
    expect(listen(chip, 0.5)).toBeNull();
  });

  it("starts again from where it is when the gate comes back on", () => {
    const chip = sid();
    poke(chip, 0x18, 0x0f);
    play(chip, 0, 440, PULSE, { sustainRelease: 0xf0 });
    listen(chip, 0.1);
    poke(chip, 0x04, PULSE);
    listen(chip, 0.05);

    poke(chip, 0x04, PULSE | GATE);

    expect(peak(listen(chip, 0.1)!.slice(-RATE / 100))).toBeGreaterThan(0.2);
  });
});

describe("the three voices together", () => {
  it("are mixed, each as loud as alone, and never past full scale", () => {
    const one = sid();
    poke(one, 0x18, 0x0f);
    play(one, 0, 440, PULSE);
    const alone = peak(listen(one, 0.2)!);

    const all = sid();
    poke(all, 0x18, 0x0f);
    play(all, 0, 440, PULSE);
    play(all, 1, 440, PULSE);
    play(all, 2, 440, PULSE);
    const together = peak(listen(all, 0.2)!);

    expect(together / alone).toBeGreaterThan(2.8);
    expect(together).toBeLessThanOrEqual(1);
  });

  it("are as loud as the volume register says", () => {
    const at = (volume: number) => {
      const chip = sid();
      poke(chip, 0x18, volume);
      play(chip, 0, 440, PULSE);
      return peak(listen(chip, 0.2)!);
    };

    expect(at(0x05) / at(0x0f)).toBeCloseTo(5 / 15, 1);
  });

  it("leave the third voice out when the volume register's top bit says so, and only that one", () => {
    const chip = sid();
    poke(chip, 0x18, 0x8f);
    play(chip, 2, 440, PULSE);
    expect(listen(chip, 0.2)).toBeNull();

    play(chip, 0, 440, PULSE);
    expect(listen(chip, 0.2)).not.toBeNull();
  });
});

describe("what a program reads from the SID", () => {
  it("is the third voice's waveform at 1BH, which runs whether or not anything sounds", () => {
    const chip = sid();
    // A sawtooth that climbs a 256th of its height every 256 cycles, ungated and silent.
    poke(chip, 0x0e, 0x00);
    poke(chip, 0x0f, 0x01);
    poke(chip, 0x12, SAWTOOTH);

    const first = chip.read(SID + 0x1b)!;
    chip.tick(256 * 64);
    const later = chip.read(SID + 0x1b)!;

    // 64 steps up, give or take the sample the read fell in.
    expect((later - first) & 0xff).toBeGreaterThanOrEqual(62);
    expect((later - first) & 0xff).toBeLessThanOrEqual(66);
  });

  it("is the third voice's envelope at 1CH", () => {
    const chip = sid();
    poke(chip, 0x18, 0x0f);
    expect(chip.read(SID + 0x1c)).toBe(0);

    play(chip, 2, 440, PULSE, { sustainRelease: 0xf0 });
    chip.tick(FRAME);

    expect(chip.read(SID + 0x1c)).toBe(255);
  });

  it("is nothing from the registers a program can only write, through all of D400 to D7FF", () => {
    const chip = sid();
    poke(chip, 0x00, 0x55);
    poke(chip, 0x18, 0x0f);

    expect(chip.read(SID + 0x00)).toBe(0);
    expect(chip.read(SID + 0x18)).toBe(0);
    // The registers repeat every 32 bytes.
    chip.write(SID + 0x20 + 0x18, 0x07);
    expect(chip.getState().volume).toBe(7);
    expect(chip.read(SID - 1)).toBeUndefined();
  });

  it("is silence after a reset", () => {
    const chip = sid();
    poke(chip, 0x18, 0x0f);
    play(chip, 0, 440, PULSE);
    listen(chip, 0.1);

    chip.reset();

    expect(listen(chip, 0.2)).toBeNull();
    expect(chip.getState().volume).toBe(0);
  });
});
