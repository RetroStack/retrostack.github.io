import type { AyConfig, AyInstrument, SidConfig, SidInstrument } from "@/tools/chiptune/lib/types";
import { AyChip, AY_CLOCKS } from "@/tools/chiptune/lib/audio/chips/ay";
import { SidChip, SID_CLOCKS } from "@/tools/chiptune/lib/audio/chips/sid";
import { CONTROL_GATE, CONTROL_PULSE, CONTROL_RING, CONTROL_SYNC } from "@/tools/chiptune/lib/audio/chips/sidOscillator";
import { midiToFrequency, nameToMidi } from "@/tools/chiptune/lib/theory/pitch";
import { AY_PRESETS, findPreset, SID_PRESETS } from "../presets";
import { AyDriver, SidDriver, sidHighestPitch, type VoiceNote } from "../driver";
import { constantMacro, macro } from "../macro";

const FRAME_RATE = 50;

const AY_CONFIG: AyConfig = {
  kind: "ay",
  variant: "ay-3-8910",
  clockHz: AY_CLOCKS.zxSpectrum,
  stereoMode: "abc",
};

const SID_CONFIG: SidConfig = {
  kind: "sid",
  model: "6581",
  clockHz: SID_CLOCKS.pal,
  filterCharacter: "6581-average",
  filter: { cutoff: 1024, resonance: 8, lowpass: true, bandpass: false, highpass: false },
  volume: 15,
};

function ayInstrument(overrides: Partial<AyInstrument> = {}): AyInstrument {
  return { ...(AY_PRESETS[0] as AyInstrument), ...overrides };
}

function sidInstrument(overrides: Partial<SidInstrument> = {}): SidInstrument {
  return { ...(SID_PRESETS[0] as SidInstrument), ...overrides };
}

function note(instrument: VoiceNote["instrument"], overrides: Partial<VoiceNote> = {}): VoiceNote {
  return { pitch: 60, velocity: 1, instrument, tick: 0, releaseTick: null, ...overrides };
}

function makeAy(): { chip: AyChip; driver: AyDriver } {
  const chip = new AyChip(AY_CONFIG);
  return { chip, driver: new AyDriver(chip, AY_CONFIG) };
}

function makeSid(): { chip: SidChip; driver: SidDriver } {
  const chip = new SidChip(SID_CONFIG);
  return { chip, driver: new SidDriver(chip, SID_CONFIG) };
}

describe("AyDriver — pitch", () => {
  it("writes the tone period the datasheet relationship implies", () => {
    const { chip, driver } = makeAy();
    const pitch = nameToMidi("A-4")!;

    driver.applyFrame([note(ayInstrument(), { pitch })], FRAME_RATE);

    const expected = Math.round(AY_CONFIG.clockHz / (16 * midiToFrequency(pitch)));
    expect(chip.read(0) | (chip.read(1) << 8)).toBe(expected);
  });

  it("writes a shorter period for a higher note", () => {
    const { chip, driver } = makeAy();

    driver.applyFrame([note(ayInstrument(), { pitch: 48 })], FRAME_RATE);
    const low = chip.read(0) | (chip.read(1) << 8);
    driver.applyFrame([note(ayInstrument(), { pitch: 60 })], FRAME_RATE);
    const high = chip.read(0) | (chip.read(1) << 8);

    // An octave up halves the period.
    expect(high).toBeCloseTo(low / 2, -1);
  });

  it("clamps the period into the 12-bit field rather than wrapping", () => {
    const { chip, driver } = makeAy();

    driver.applyFrame([note(ayInstrument(), { pitch: 0 })], FRAME_RATE);

    expect(chip.read(0) | (chip.read(1) << 8)).toBeLessThanOrEqual(0xfff);
  });

  it("applies the arpeggio macro as semitone offsets", () => {
    const { chip, driver } = makeAy();
    const instrument = ayInstrument({ arpeggio: macro([0, 12], 0, null) });

    driver.applyFrame([note(instrument, { pitch: 60, tick: 0 })], FRAME_RATE);
    const root = chip.read(0) | (chip.read(1) << 8);
    driver.applyFrame([note(instrument, { pitch: 60, tick: 1 })], FRAME_RATE);
    const octave = chip.read(0) | (chip.read(1) << 8);

    expect(octave).toBeCloseTo(root / 2, -1);
  });

  it("applies the pitch macro in cents", () => {
    const { chip, driver } = makeAy();
    const instrument = ayInstrument({ pitch: macro([0, 1200], null, null) });

    driver.applyFrame([note(instrument, { tick: 0 })], FRAME_RATE);
    const root = chip.read(0) | (chip.read(1) << 8);
    driver.applyFrame([note(instrument, { tick: 1 })], FRAME_RATE);

    expect(chip.read(0) | (chip.read(1) << 8)).toBeCloseTo(root / 2, -1);
  });

  it("holds vibrato off until its delay has passed", () => {
    const { chip, driver } = makeAy();
    const instrument = ayInstrument({
      pitch: constantMacro(0),
      vibrato: { depthCents: 100, rateHz: 5, delayTicks: 10 },
    });

    const periodAt = (tick: number) => {
      driver.applyFrame([note(instrument, { tick })], FRAME_RATE);
      return chip.read(0) | (chip.read(1) << 8);
    };

    // Nothing moves during the delay.
    const resting = periodAt(0);
    expect(periodAt(9)).toBe(resting);

    // At 5 Hz on a 50 Hz clock the sine peaks 2.5 ticks after the delay ends,
    // and returns to zero five ticks after it.
    expect(periodAt(12)).not.toBe(resting);
    expect(periodAt(15)).toBe(resting);
    expect(periodAt(17)).not.toBe(resting);
  });
});

/*
 * The header of the replayer says "pitch slides accumulate per tick", and a
 * note in a song can carry one. No driver moved a pitch for it.
 */
describe("a slide in a driver's pitch", () => {
  const still = { arpeggio: constantMacro(0), pitch: constantMacro(0), vibrato: { depthCents: 0, rateHz: 0, delayTicks: 0 } };
  const ayPeriod = (pitch: number) => Math.round(AY_CONFIG.clockHz / (16 * midiToFrequency(pitch)));

  it("moves an AY voice's pitch tick by tick, to arrive when the note's ticks are up", () => {
    const { chip, driver } = makeAy();
    const instrument = ayInstrument(still);
    const periodAt = (tick: number) => {
      driver.applyFrame([note(instrument, { pitch: 60, tick, slide: { semitones: 12, ticks: 8 } })], FRAME_RATE);
      return chip.read(0) | (chip.read(1) << 8);
    };

    const periods = Array.from({ length: 9 }, (_, tick) => periodAt(tick));

    expect(periods[0]).toBe(ayPeriod(60));
    for (let tick = 1; tick <= 8; tick++) expect(periods[tick]).toBeLessThan(periods[tick - 1]);
    // Half way there in half the time: the glide is even, in semitones.
    expect(periods[4]).toBe(ayPeriod(66));
    expect(periods[8]).toBe(ayPeriod(72));
  });

  it("stays where it arrived, for as long as the note is still heard", () => {
    const { chip, driver } = makeAy();

    driver.applyFrame([note(ayInstrument(still), { pitch: 60, tick: 30, releaseTick: 5, slide: { semitones: 12, ticks: 8 } })], FRAME_RATE);

    expect(chip.read(0) | (chip.read(1) << 8)).toBe(ayPeriod(72));
  });

  it("moves a SID voice's frequency the same way", () => {
    const { chip, driver } = makeSid();
    const instrument = sidInstrument(still);
    const register = (pitch: number) => Math.round((midiToFrequency(pitch) * 2 ** 24) / SID_CONFIG.clockHz);
    const frequencyAt = (tick: number) => {
      driver.applyFrame([note(instrument, { pitch: 60, tick, slide: { semitones: -12, ticks: 10 } })], FRAME_RATE);
      return chip.read(0) | (chip.read(1) << 8);
    };

    expect(frequencyAt(0)).toBe(register(60));
    expect(frequencyAt(5)).toBe(register(54));
    expect(frequencyAt(10)).toBe(register(48));
  });

  it("adds to what the instrument does to the pitch, not in place of it", () => {
    const { chip, driver } = makeAy();
    const instrument = ayInstrument({ ...still, arpeggio: constantMacro(12) });

    driver.applyFrame([note(instrument, { pitch: 60, tick: 8, slide: { semitones: 7, ticks: 8 } })], FRAME_RATE);

    expect(chip.read(0) | (chip.read(1) << 8)).toBe(ayPeriod(79));
  });
});

describe("AyDriver — mixer and volume", () => {
  it("enables tone only for a tone instrument", () => {
    const { chip, driver } = makeAy();

    driver.applyFrame([note(ayInstrument({ toneEnabled: true, noiseEnabled: false }))], FRAME_RATE);

    // R7 bits are active-low.
    expect(chip.read(7) & 0x01).toBe(0);
    expect(chip.read(7) & 0x08).not.toBe(0);
  });

  it("enables noise for a percussion instrument", () => {
    const { chip, driver } = makeAy();
    const snare = findPreset("ay-snare") as AyInstrument;

    driver.applyFrame([note(snare)], FRAME_RATE);

    expect(chip.read(7) & 0x08).toBe(0);
    expect(chip.read(7) & 0x01).not.toBe(0);
  });

  it("silences an idle voice", () => {
    const { chip, driver } = makeAy();

    driver.applyFrame([null, null, null], FRAME_RATE);

    for (let voice = 0; voice < 3; voice++) expect(chip.read(8 + voice)).toBe(0);
    expect(chip.read(7)).toBe(0xff);
  });

  it("scales the volume macro by velocity", () => {
    const { chip, driver } = makeAy();
    const instrument = ayInstrument({ volume: constantMacro(15) });

    driver.applyFrame([note(instrument, { velocity: 1 })], FRAME_RATE);
    expect(chip.read(8)).toBe(15);

    driver.applyFrame([note(instrument, { velocity: 0.5 })], FRAME_RATE);
    expect(chip.read(8)).toBe(8);
  });

  it("follows the volume macro over a note's life", () => {
    const { chip, driver } = makeAy();
    const instrument = ayInstrument({ volume: macro([15, 10, 5, 0]) });

    const levels = [0, 1, 2, 3].map((tick) => {
      driver.applyFrame([note(instrument, { tick })], FRAME_RATE);
      return chip.read(8);
    });

    expect(levels).toEqual([15, 10, 5, 0]);
  });
});

/*
 * An AY has no envelope of its own to release: a note's level is whatever its
 * volume macro says. A macro with no release point takes no notice of the
 * note ending, which is right for a decay that should ring out and wrong for
 * anything that holds a level. Those held it until the renderer retired the
 * voice: the default lead and four more presets rang on for two and a half
 * seconds after every note, and a song stopped mid-ring.
 */
describe("AyDriver — the end of a note", () => {
  const levelAt = (instrument: AyInstrument, overrides: Partial<VoiceNote>) => {
    const { chip, driver } = makeAy();
    driver.applyFrame([note(instrument, overrides)], FRAME_RATE);
    return chip.read(8);
  };

  it("silences a note whose macro loops, once it is released", () => {
    const lead = findPreset("ay-square-lead") as AyInstrument;

    expect(levelAt(lead, { tick: 10, releaseTick: null })).toBe(12);
    expect(levelAt(lead, { tick: 10, releaseTick: 0 })).toBe(0);
    expect(levelAt(lead, { tick: 40, releaseTick: 30 })).toBe(0);
  });

  it("lets a decay that was cut short run out", () => {
    const bell = findPreset("ay-bell") as AyInstrument;

    // Released at its sixth tick; the ramp goes on down as if it had not been.
    const held = [6, 12, 20].map((tick) => levelAt(bell, { tick, releaseTick: null }));
    const released = [6, 12, 20].map((tick) => levelAt(bell, { tick, releaseTick: tick - 5 }));

    expect(released).toEqual(held);
    expect(released[0]).toBeGreaterThan(released[2]);
  });

  it("plays a macro that ends on a held level to its last step, then falls silent", () => {
    const instrument = ayInstrument({ volume: macro([15, 12, 10]) });

    expect(levelAt(instrument, { tick: 1, releaseTick: 0 })).toBe(12);
    expect(levelAt(instrument, { tick: 2, releaseTick: 1 })).toBe(10);
    expect(levelAt(instrument, { tick: 3, releaseTick: 2 })).toBe(0);
    // Held, it holds: only the end of the note ends it.
    expect(levelAt(instrument, { tick: 30, releaseTick: null })).toBe(10);
  });

  it("plays a macro's own release where it has one", () => {
    const instrument = ayInstrument({ volume: macro([15, 12, 12, 8, 4, 0], 2, 3) });

    expect(levelAt(instrument, { tick: 20, releaseTick: 0 })).toBe(8);
    expect(levelAt(instrument, { tick: 21, releaseTick: 1 })).toBe(4);
    expect(levelAt(instrument, { tick: 22, releaseTick: 2 })).toBe(0);
  });

  describe("on the hardware envelope", () => {
    const buzz = findPreset("ay-buzz-bass") as AyInstrument;

    it("takes a released voice off an envelope that would go on for ever", () => {
      expect(levelAt(buzz, { tick: 10, releaseTick: null })).toBe(0x10);
      expect(levelAt(buzz, { tick: 10, releaseTick: 0 })).toBe(0);
    });

    it("frees the envelope generator for the next voice that asks", () => {
      const { chip, driver } = makeAy();

      driver.applyFrame([note(buzz, { tick: 10, releaseTick: 0 }), note(buzz, { pitch: 48 })], FRAME_RATE);

      expect(driver.warnings).toEqual([]);
      expect(chip.read(9)).toBe(0x10);
    });

    it("lets an envelope that dies away by itself do so", () => {
      // Shape 0: one fall to silence, and held there.
      const thump = ayInstrument({ hardwareEnvelope: { enabled: true, shape: 0b0000, period: 400, syncToNote: false } });

      expect(levelAt(thump, { tick: 3, releaseTick: 0 })).toBe(0x10);
    });
  });
});

/*
 * Writing the envelope's shape register is what starts the generator, and it
 * is written at a note's first tick. After a reset - a seek, or an edit made
 * while the song plays - a note already sounding is past that tick, and the
 * chip is back on its power-on shape: the note fell silent.
 */
/*
 * An envelope that follows the note is the AY's second oscillator: the buzz of
 * a buzz bass. Its period register counts one ramp. A sawtooth shape repeats
 * every ramp, but a triangle goes down one ramp and up the next, so it repeats
 * every two - and it was given the sawtooth's period, which ran it at half the
 * note's frequency: the bass sounded an octave below the note written.
 */
describe("AyDriver — a hardware envelope that follows the note", () => {
  const A2 = nameToMidi("A-2")!;
  const following = (shape: number) => ayInstrument({ hardwareEnvelope: { enabled: true, shape, period: 0, syncToNote: true } });
  const periodFor = (shape: number) => {
    const { chip, driver } = makeAy();
    driver.applyFrame([note(following(shape), { pitch: A2 })], FRAME_RATE);
    return chip.read(11) | (chip.read(12) << 8);
  };
  /** The register for an envelope whose shape repeats every `ramps` ramps of 256 clocks a step. */
  const oncePerNote = (ramps: number) => Math.round(AY_CONFIG.clockHz / (256 * ramps * midiToFrequency(A2)));

  it.each([0b1010, 0b1110])("runs a triangle (shape %i) once per note, which is two ramps", (shape) => {
    expect(periodFor(shape)).toBe(oncePerNote(2));
  });

  it.each([0b1000, 0b1100])("runs a sawtooth (shape %i) once per note, which is one ramp, as it did", (shape) => {
    expect(periodFor(shape)).toBe(oncePerNote(1));
  });

  it.each([0b0000, 0b0100, 0b1001, 0b1011, 0b1101, 0b1111])("gives a shape that does not repeat (%i) one ramp of the note's length, as it did", (shape) => {
    expect(periodFor(shape)).toBe(oncePerNote(1));
  });

  it("is what the Buzz Bass preset plays", () => {
    const buzz = AY_PRESETS.find((preset) => preset.id === "ay-buzz-bass") as AyInstrument;
    const { chip, driver } = makeAy();

    driver.applyFrame([note(buzz, { pitch: A2 })], FRAME_RATE);

    expect(chip.read(11) | (chip.read(12) << 8)).toBe(oncePerNote(2));
  });
});

describe("AyDriver — the hardware envelope after a reset", () => {
  const buzz = findPreset("ay-buzz-bass") as AyInstrument;

  function recordingAy() {
    const chip = new AyChip(AY_CONFIG);
    const shapes: number[] = [];
    const driver = new AyDriver(
      {
        write: (register, value) => {
          if (register === 13) shapes.push(value);
          chip.write(register, value);
        },
        reset: () => chip.reset(),
      },
      AY_CONFIG,
    );
    return { driver, shapes };
  }

  it("starts the generator again for a note that is already sounding", () => {
    const { driver, shapes } = recordingAy();
    driver.applyFrame([note(buzz, { tick: 0 })], FRAME_RATE);
    shapes.length = 0;

    driver.reset();
    driver.applyFrame([note(buzz, { tick: 7 })], FRAME_RATE);

    expect(shapes).toEqual([buzz.hardwareEnvelope.shape]);
  });

  it("does so once: the note's later frames leave the envelope running", () => {
    const { driver, shapes } = recordingAy();
    driver.reset();
    driver.applyFrame([note(buzz, { tick: 7 })], FRAME_RATE);
    shapes.length = 0;

    driver.applyFrame([note(buzz, { tick: 8 })], FRAME_RATE);
    driver.applyFrame([note(buzz, { tick: 9 })], FRAME_RATE);

    expect(shapes).toEqual([]);
  });

  it("writes the shape once for a note that starts on the frame after a reset", () => {
    const { driver, shapes } = recordingAy();
    driver.reset();

    driver.applyFrame([note(buzz, { tick: 0 })], FRAME_RATE);

    expect(shapes).toEqual([buzz.hardwareEnvelope.shape]);
  });
});

describe("AyDriver — shared hardware", () => {
  it("hands the envelope generator to the first voice that asks", () => {
    const { chip, driver } = makeAy();
    const buzz = findPreset("ay-buzz-bass") as AyInstrument;

    driver.applyFrame([note(buzz)], FRAME_RATE);

    // Bit 4 set means this channel's level comes from the envelope generator.
    expect(chip.read(8) & 0x10).not.toBe(0);
    expect(driver.warnings).toHaveLength(0);
  });

  it("warns when a second voice also wants the envelope generator", () => {
    const { driver } = makeAy();
    const buzz = findPreset("ay-buzz-bass") as AyInstrument;

    driver.applyFrame([note(buzz), note(buzz)], FRAME_RATE);

    expect(driver.warnings).toHaveLength(1);
    expect(driver.warnings[0].kind).toBe("shared-envelope");
    expect(driver.warnings[0].voice).toBe(1);
  });

  it("tracks the envelope period to the note when the preset asks it to", () => {
    const { chip, driver } = makeAy();
    const buzz = findPreset("ay-buzz-bass") as AyInstrument;

    driver.applyFrame([note(buzz, { pitch: 36 })], FRAME_RATE);
    const low = chip.read(11) | (chip.read(12) << 8);
    driver.applyFrame([note(buzz, { pitch: 48 })], FRAME_RATE);
    const high = chip.read(11) | (chip.read(12) << 8);

    expect(high).toBeCloseTo(low / 2, -1);
  });

  it("warns when two voices want different noise periods", () => {
    const { driver } = makeAy();
    const hat = findPreset("ay-hat-closed") as AyInstrument;
    const snare = findPreset("ay-snare") as AyInstrument;

    driver.applyFrame([note(hat), note(snare)], FRAME_RATE);

    expect(driver.warnings.map((warning) => warning.kind)).toEqual(["shared-noise"]);
  });

  it("stays quiet when two voices agree on the noise period", () => {
    const { driver } = makeAy();
    const hat = findPreset("ay-hat-closed") as AyInstrument;

    driver.applyFrame([note(hat), note(hat)], FRAME_RATE);

    expect(driver.warnings).toHaveLength(0);
  });

  it("clears warnings between frames", () => {
    const { driver } = makeAy();
    const hat = findPreset("ay-hat-closed") as AyInstrument;
    const snare = findPreset("ay-snare") as AyInstrument;

    driver.applyFrame([note(hat), note(snare)], FRAME_RATE);
    expect(driver.warnings).toHaveLength(1);

    driver.applyFrame([note(hat)], FRAME_RATE);
    expect(driver.warnings).toHaveLength(0);
  });
});

describe("SidDriver — pitch and waveform", () => {
  it("writes the frequency register the documented relationship implies", () => {
    const { chip, driver } = makeSid();
    const pitch = nameToMidi("A-4")!;

    driver.applyFrame([note(sidInstrument(), { pitch })], FRAME_RATE);

    const expected = Math.round((midiToFrequency(pitch) * 2 ** 24) / SID_CONFIG.clockHz);
    expect(chip.read(0) | (chip.read(1) << 8)).toBe(expected);
  });

  it("sets the waveform bits the instrument selects", () => {
    const { chip, driver } = makeSid();

    driver.applyFrame([note(sidInstrument({ waveform: { triangle: false, sawtooth: false, pulse: true, noise: false } }))], FRAME_RATE);

    expect(chip.read(4) & CONTROL_PULSE).not.toBe(0);
    expect(chip.read(4) & CONTROL_GATE).not.toBe(0);
  });

  it("sets ring modulation and hard sync when the instrument asks", () => {
    const { chip, driver } = makeSid();

    driver.applyFrame([note(sidInstrument({ ringMod: true, hardSync: true }))], FRAME_RATE);

    expect(chip.read(4) & CONTROL_RING).not.toBe(0);
    expect(chip.read(4) & CONTROL_SYNC).not.toBe(0);
  });

  it("warns when a note is above the chip's frequency ceiling", () => {
    const { driver } = makeSid();
    // Well above the ~3.85 kHz ceiling at PAL clock.
    driver.applyFrame([note(sidInstrument(), { pitch: 110 })], FRAME_RATE);

    expect(driver.warnings.map((warning) => warning.kind)).toEqual(["pitch-out-of-range"]);
  });

  it("clamps rather than wrapping an out-of-range note", () => {
    const { chip, driver } = makeSid();

    driver.applyFrame([note(sidInstrument(), { pitch: 120 })], FRAME_RATE);

    expect(chip.read(0) | (chip.read(1) << 8)).toBe(0xffff);
  });

  it("reports the ceiling in Hz for the Issues panel", () => {
    expect(sidHighestPitch(SID_CLOCKS.pal)).toBeGreaterThan(3800);
    expect(sidHighestPitch(SID_CLOCKS.pal)).toBeLessThan(3900);
  });
});

describe("SidDriver — envelope and gating", () => {
  it("writes the instrument's ADSR registers", () => {
    const { chip, driver } = makeSid();
    const instrument = sidInstrument({ adsr: { attack: 3, decay: 5, sustain: 9, release: 7 } });

    driver.applyFrame([note(instrument)], FRAME_RATE);

    expect(chip.read(5)).toBe(0x35);
    expect(chip.read(6)).toBe(0x97);
  });

  it("scales sustain by velocity, the only level control a voice has", () => {
    const { chip, driver } = makeSid();
    const instrument = sidInstrument({ adsr: { attack: 0, decay: 0, sustain: 15, release: 0 } });

    driver.applyFrame([note(instrument, { velocity: 0.5 })], FRAME_RATE);

    expect((chip.read(6) >> 4) & 0x0f).toBe(8);
  });

  it("clears the gate when a note is released, leaving the waveform intact", () => {
    const { chip, driver } = makeSid();
    const instrument = sidInstrument();

    driver.applyFrame([note(instrument, { releaseTick: null })], FRAME_RATE);
    const held = chip.read(4);
    driver.applyFrame([note(instrument, { releaseTick: 0 })], FRAME_RATE);

    expect(held & CONTROL_GATE).not.toBe(0);
    expect(chip.read(4) & CONTROL_GATE).toBe(0);
    expect(chip.read(4) & CONTROL_PULSE).toBe(held & CONTROL_PULSE);
  });

  /*
   * A SID envelope starts again only when its gate bit rises. A note that
   * takes over a voice whose gate is still up - the next note of a run, the
   * same note on a loop's next pass - wrote the gate up again, which is no
   * rise: the envelope stayed where the last note had left it. A plucked
   * sound, which decays to nothing while the key is held, played its first
   * note and then silence.
   */
  describe("a note that takes over a voice whose gate is up", () => {
    function recordingSid() {
      const chip = new SidChip(SID_CONFIG);
      const control: number[] = [];
      const driver = new SidDriver(
        {
          write: (register, value) => {
            if (register === 4) control.push(value);
            chip.write(register, value);
          },
          reset: () => chip.reset(),
        },
        SID_CONFIG,
      );
      return { chip, driver, control };
    }

    it("lowers the gate for a moment, so the envelope starts again", () => {
      const { chip, driver, control } = recordingSid();
      const instrument = sidInstrument();
      driver.applyFrame([note(instrument, { tick: 3 })], FRAME_RATE);
      control.length = 0;

      driver.applyFrame([note(instrument, { pitch: 64, tick: 0 })], FRAME_RATE);

      expect(control).toHaveLength(2);
      expect(control[0] & CONTROL_GATE).toBe(0);
      expect(control[1] & CONTROL_GATE).not.toBe(0);
      // Only the gate differs: the waveform is not cut for the moment in between.
      expect(control[0]).toBe(control[1] & ~CONTROL_GATE);
      expect(chip.read(4) & CONTROL_GATE).not.toBe(0);
    });

    it("leaves a note that goes on sounding alone", () => {
      const { driver, control } = recordingSid();
      const instrument = sidInstrument();
      driver.applyFrame([note(instrument, { tick: 0 })], FRAME_RATE);
      control.length = 0;

      driver.applyFrame([note(instrument, { tick: 1 })], FRAME_RATE);

      expect(control).toHaveLength(1);
      expect(control[0] & CONTROL_GATE).not.toBe(0);
    });

    it("writes the gate once for a note on a voice that was at rest", () => {
      const { driver, control } = recordingSid();

      driver.applyFrame([note(sidInstrument(), { tick: 0 })], FRAME_RATE);

      expect(control).toHaveLength(1);
    });
  });

  /*
   * A hard restart, as players on the machine do it: for the ticks before a
   * note, the voice's gate is down and its envelope rates are the fastest, so
   * the envelope's counter is where an attack can start at once.
   */
  describe("a voice being prepared for its next note", () => {
    it("has its gate lowered and its envelope set to the fastest rates, with the waveform kept", () => {
      const { chip, driver } = makeSid();
      const instrument = sidInstrument({ adsr: { attack: 3, decay: 5, sustain: 9, release: 7 } });
      driver.applyFrame([note(instrument, { tick: 4 })], FRAME_RATE);
      const sounding = chip.read(4);

      driver.applyFrame([note(instrument, { tick: 5 })], FRAME_RATE, [true, false, false]);

      expect(chip.read(4)).toBe(sounding & ~CONTROL_GATE);
      expect(chip.read(5)).toBe(0);
      expect(chip.read(6)).toBe(0);
    });

    it("is prepared the same way when it is at rest", () => {
      const { chip, driver } = makeSid();
      driver.applyFrame([note(sidInstrument({ adsr: { attack: 3, decay: 5, sustain: 9, release: 7 } }))], FRAME_RATE);
      driver.applyFrame([null], FRAME_RATE);

      driver.applyFrame([null], FRAME_RATE, [true, false, false]);

      expect(chip.read(5)).toBe(0);
      expect(chip.read(6)).toBe(0);
      expect(chip.read(4) & CONTROL_GATE).toBe(0);
    });

    it("gets the note's own envelope back with the note", () => {
      const { chip, driver } = makeSid();
      const instrument = sidInstrument({ adsr: { attack: 3, decay: 5, sustain: 9, release: 7 } });
      driver.applyFrame([null], FRAME_RATE, [true, false, false]);

      driver.applyFrame([note(instrument, { tick: 0 })], FRAME_RATE);

      expect(chip.read(5)).toBe(0x35);
      expect(chip.read(6)).toBe(0x97);
      expect(chip.read(4) & CONTROL_GATE).not.toBe(0);
    });

    it("leaves the other voices as they are", () => {
      const { chip, driver } = makeSid();
      const instrument = sidInstrument({ adsr: { attack: 3, decay: 5, sustain: 9, release: 7 } });

      driver.applyFrame([note(instrument), note(instrument, { pitch: 64 })], FRAME_RATE, [true, false, false]);

      expect(chip.read(7 + 5)).toBe(0x35);
      expect(chip.read(7 + 4) & CONTROL_GATE).not.toBe(0);
    });
  });

  /*
   * A voice the renderer has given up, or is preparing, still sounds while its
   * envelope falls: its waveform is left on. It was taken out of the filter at
   * that moment all the same, since only a voice with a note was routed.
   */
  describe("a voice that still sounds without a note", () => {
    const FILTER_ROUTING = 0x17;
    const filtered = () => sidInstrument({ routeThroughFilter: true, adsr: { attack: 0, decay: 0, sustain: 15, release: 13 } });

    it("stays in the filter once the renderer has given it up", () => {
      const { chip, driver } = makeSid();
      driver.applyFrame([note(filtered())], FRAME_RATE);
      expect(chip.read(FILTER_ROUTING) & 0b001).toBe(0b001);

      driver.applyFrame([null], FRAME_RATE);

      expect(chip.read(FILTER_ROUTING) & 0b001).toBe(0b001);
    });

    it("stays in the filter while it is prepared for its next note", () => {
      const { chip, driver } = makeSid();
      driver.applyFrame([note(filtered(), { tick: 4 })], FRAME_RATE);

      driver.applyFrame([note(filtered(), { tick: 5 })], FRAME_RATE, [true, false, false]);

      expect(chip.read(FILTER_ROUTING) & 0b001).toBe(0b001);
    });

    it("stays out of the filter if its instrument was never in it", () => {
      const { chip, driver } = makeSid();
      driver.applyFrame([note(sidInstrument({ routeThroughFilter: false })), note(filtered())], FRAME_RATE);

      driver.applyFrame([null, null], FRAME_RATE);

      expect(chip.read(FILTER_ROUTING) & 0b011).toBe(0b010);
    });

    it("follows the next note's instrument, in or out", () => {
      const { chip, driver } = makeSid();
      driver.applyFrame([note(filtered())], FRAME_RATE);
      driver.applyFrame([note(sidInstrument({ routeThroughFilter: false }))], FRAME_RATE);

      driver.applyFrame([null], FRAME_RATE);

      expect(chip.read(FILTER_ROUTING) & 0b001).toBe(0);
    });

    it("is forgotten on a reset, with everything else", () => {
      const { chip, driver } = makeSid();
      driver.applyFrame([note(filtered())], FRAME_RATE);
      driver.reset();

      driver.applyFrame([null], FRAME_RATE);

      expect(chip.read(FILTER_ROUTING) & 0b001).toBe(0);
    });
  });

  // "Release when the note ends" was stored, shown and served to agents, and read by nothing.
  it("holds the gate past the end of a note whose instrument does not release there", () => {
    const { chip, driver } = makeSid();
    const instrument = sidInstrument({ gateOffOnNoteEnd: false });

    driver.applyFrame([note(instrument, { releaseTick: null })], FRAME_RATE);
    driver.applyFrame([note(instrument, { tick: 1, releaseTick: 0 })], FRAME_RATE);
    expect(chip.read(4) & CONTROL_GATE).not.toBe(0);

    // The voice is let go in the end, when the renderer retires the note.
    driver.applyFrame([null], FRAME_RATE);
    expect(chip.read(4) & CONTROL_GATE).toBe(0);
  });

  it("keeps the waveform bits after a voice falls idle, so the release runs", () => {
    const { chip, driver } = makeSid();

    driver.applyFrame([note(sidInstrument())], FRAME_RATE);
    const waveform = chip.read(4) & ~CONTROL_GATE;
    driver.applyFrame([null], FRAME_RATE);

    expect(chip.read(4)).toBe(waveform);
    expect(chip.read(4) & CONTROL_GATE).toBe(0);
  });
});

describe("SidDriver — chip-wide settings", () => {
  it("writes the track's cutoff, resonance and mode", () => {
    const { chip, driver } = makeSid();

    driver.applyFrame([note(sidInstrument())], FRAME_RATE);

    expect(((chip.read(0x16) << 3) | (chip.read(0x15) & 0x07)) & 0x7ff).toBe(SID_CONFIG.filter.cutoff);
    expect((chip.read(0x17) >> 4) & 0x0f).toBe(SID_CONFIG.filter.resonance);
    expect(chip.read(0x18) & 0x10).not.toBe(0); // lowpass
    expect(chip.read(0x18) & 0x0f).toBe(SID_CONFIG.volume);
  });

  it("collects filter routing across every voice into the one routing register", () => {
    const { chip, driver } = makeSid();
    const routed = sidInstrument({ routeThroughFilter: true });
    const dry = sidInstrument({ routeThroughFilter: false });

    driver.applyFrame([note(routed), note(dry), note(routed)], FRAME_RATE);

    expect(chip.read(0x17) & 0x07).toBe(0b101);
  });

  it("applies the pulse width macro over a note's life", () => {
    const { chip, driver } = makeSid();
    const instrument = sidInstrument({ pulseWidthMacro: macro([100, 3000]) });

    driver.applyFrame([note(instrument, { tick: 0 })], FRAME_RATE);
    expect(chip.read(2) | ((chip.read(3) & 0x0f) << 8)).toBe(100);

    driver.applyFrame([note(instrument, { tick: 1 })], FRAME_RATE);
    expect(chip.read(2) | ((chip.read(3) & 0x0f) << 8)).toBe(3000);
  });
});

/*
 * An empty macro is no macro. The panel and the agent store one as null, but a
 * song file could carry `{ "steps": [] }`, and the driver took any macro that
 * was not null: an empty one reads 0 at every tick, a pulse of width 0 never
 * rises, and the voice was silent.
 */
describe("SidDriver — a pulse-width macro with no steps", () => {
  it("plays the instrument's own pulse width", () => {
    const { chip, driver } = makeSid();
    const instrument = sidInstrument({ pulseWidth: 2048, pulseWidthMacro: { steps: [], loopStart: null, releaseStart: null } });

    driver.applyFrame([note(instrument, { tick: 0 })], FRAME_RATE);
    expect(chip.read(2) | ((chip.read(3) & 0x0f) << 8)).toBe(2048);

    driver.applyFrame([note(instrument, { tick: 7 })], FRAME_RATE);
    expect(chip.read(2) | ((chip.read(3) & 0x0f) << 8)).toBe(2048);
  });
});

/*
 * After a seek the chip is at power-on and the renderer knows which notes are
 * sounding. `restore` puts each voice's envelope where its note has brought
 * it. Voice 3 is used here because its envelope can be read back.
 */
describe("SidDriver — restore", () => {
  const ENV3 = 0x1c;
  const clockFor = (chip: SidChip, ticks: number) => {
    const out = new Float32Array(3);
    for (let cycle = 0; cycle < ticks * (SID_CONFIG.clockHz / FRAME_RATE); cycle++) chip.tick(out);
  };
  const onVoice3 = (entry: VoiceNote | null) => [null, null, entry];
  // Up at once, down to half in a few hundredths of a second, and a slow release.
  const instrument = sidInstrument({ adsr: { attack: 0, decay: 4, sustain: 8, release: 10 } });

  it("holds a held note at its sustain level, and the next tick does not strike it again", () => {
    const { chip, driver } = makeSid();
    const held = note(instrument, { tick: 50 });

    driver.restore(onVoice3(held), FRAME_RATE);
    expect(chip.read(ENV3)).toBe(0x88);

    driver.applyFrame(onVoice3({ ...held, tick: 51 }), FRAME_RATE);
    clockFor(chip, 1);

    // A new attack would be at full within a tick.
    expect(chip.read(ENV3)).toBe(0x88);
    expect(chip.read(2 * 7 + 4) & CONTROL_GATE).toBe(CONTROL_GATE);
  });

  it("leaves a note that was let go part of the way down, and falling", () => {
    const { chip, driver } = makeSid();
    // Let go ten ticks ago, a fifth of a second into a release of a second and a half.
    const released = note(instrument, { tick: 60, releaseTick: 10 });

    driver.restore(onVoice3(released), FRAME_RATE);
    const level = chip.read(ENV3);
    expect(level).toBeGreaterThan(0x20);
    expect(level).toBeLessThan(0x88);

    driver.applyFrame(onVoice3({ ...released, tick: 61, releaseTick: 11 }), FRAME_RATE);
    clockFor(chip, 2);

    expect(chip.read(ENV3)).toBeLessThan(level);
    expect(chip.read(ENV3)).toBeGreaterThan(0);
  });

  it("scales the level it restores by the note's velocity, as a tick does", () => {
    const { chip, driver } = makeSid();

    driver.restore(onVoice3(note(instrument, { tick: 50, velocity: 0.5 })), FRAME_RATE);

    expect(chip.read(ENV3)).toBe(0x44);
  });

  it("puts a voice with no note at nothing, its gate down", () => {
    const { chip, driver } = makeSid();
    driver.applyFrame(onVoice3(note(instrument)), FRAME_RATE);
    clockFor(chip, 5);
    expect(chip.read(ENV3)).toBeGreaterThan(0);

    driver.restore(onVoice3(null), FRAME_RATE);
    driver.applyFrame(onVoice3(null), FRAME_RATE);

    expect(chip.read(ENV3)).toBe(0);
    expect(chip.read(2 * 7 + 4) & CONTROL_GATE).toBe(0);
  });

  it("keeps the gate up for a note whose instrument does not release at its end", () => {
    const { chip, driver } = makeSid();
    const ringing = sidInstrument({ adsr: { attack: 0, decay: 4, sustain: 8, release: 10 }, gateOffOnNoteEnd: false });

    driver.restore(onVoice3(note(ringing, { tick: 60, releaseTick: 10 })), FRAME_RATE);

    expect(chip.read(ENV3)).toBe(0x88);
  });
});

describe("drivers — cross-chip safety", () => {
  it("ignores a SID instrument handed to the AY driver", () => {
    const { chip, driver } = makeAy();

    driver.applyFrame([note(sidInstrument())], FRAME_RATE);

    expect(chip.read(8)).toBe(0);
  });

  it("ignores an AY instrument handed to the SID driver", () => {
    const { chip, driver } = makeSid();

    driver.applyFrame([note(ayInstrument())], FRAME_RATE);

    expect(chip.read(4) & CONTROL_GATE).toBe(0);
  });

  it("resets cleanly", () => {
    const { chip, driver } = makeAy();
    driver.applyFrame([note(ayInstrument())], FRAME_RATE);

    driver.reset();

    expect(chip.read(8)).toBe(0);
    expect(driver.warnings).toHaveLength(0);
  });
});
