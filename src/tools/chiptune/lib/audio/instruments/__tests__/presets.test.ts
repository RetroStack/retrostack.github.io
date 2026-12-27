import type { AyConfig, AyInstrument, InstrumentCategory, SidConfig, SidInstrument } from "@/tools/chiptune/lib/types";
import { isAyInstrument } from "@/tools/chiptune/lib/types";
import { AyChip, AY_CLOCKS } from "@/tools/chiptune/lib/audio/chips/ay";
import { SidChip, SID_CLOCKS } from "@/tools/chiptune/lib/audio/chips/sid";
import { rmsLevel } from "@/core/lib/audio/mix";
import { ALL_PRESETS, AY_PRESETS, defaultInstrumentFor, findPreset, presetOf, presetsForChip, SID_PRESETS } from "../presets";
import { AyDriver, SidDriver, type VoiceNote } from "../driver";

const AY_CONFIG: AyConfig = { kind: "ay", variant: "ay-3-8910", clockHz: AY_CLOCKS.zxSpectrum, stereoMode: "abc" };
const SID_CONFIG: SidConfig = {
  kind: "sid",
  model: "6581",
  clockHz: SID_CLOCKS.pal,
  filterCharacter: "6581-average",
  filter: { cutoff: 1400, resonance: 6, lowpass: true, bandpass: false, highpass: false },
  volume: 15,
};

/**
 * Play one note with a preset for half a second of chip time and return its RMS.
 *
 * Runs the driver once per engine tick and the chip at its own rate in between,
 * which is exactly what the renderer will do.
 */
function auditionLevel(preset: (typeof ALL_PRESETS)[number], pitch = 48): number {
  const frameRate = 50;
  const isAy = isAyInstrument(preset);
  const chip = isAy ? new AyChip(AY_CONFIG) : new SidChip(SID_CONFIG);
  const driver = isAy
    ? new AyDriver(chip as AyChip, AY_CONFIG)
    : new SidDriver(chip as SidChip, SID_CONFIG);

  const clockHz = chip.internalRate;
  const cyclesPerTick = Math.round(clockHz / frameRate);
  const levels = new Float32Array(3);
  const samples: number[] = [];

  for (let tick = 0; tick < 25; tick++) {
    const note: VoiceNote = { pitch, velocity: 1, instrument: preset, tick, releaseTick: null };
    driver.applyFrame([note, null, null], frameRate);
    for (let cycle = 0; cycle < cyclesPerTick; cycle += 4) {
      chip.tick(levels);
      samples.push(levels[0] + levels[1] + levels[2]);
    }
  }

  const buffer = Float32Array.from(samples);
  // Remove the DC the AY's unipolar DAC leaves behind before measuring.
  const mean = buffer.reduce((total, value) => total + value, 0) / buffer.length;
  for (let i = 0; i < buffer.length; i++) buffer[i] -= mean;
  return rmsLevel(buffer);
}

describe("preset catalogue", () => {
  it("ships fourteen presets per chip", () => {
    expect(AY_PRESETS).toHaveLength(14);
    expect(SID_PRESETS).toHaveLength(14);
    expect(ALL_PRESETS).toHaveLength(28);
  });

  it("gives every preset a unique id", () => {
    const ids = ALL_PRESETS.map((preset) => preset.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("names every preset for its musical role, not its registers", () => {
    for (const preset of ALL_PRESETS) {
      expect(preset.name.length).toBeGreaterThan(2);
      expect(preset.name).not.toMatch(/\$|0x|reg/i);
    }
  });

  it("covers every role a song needs, on both chips", () => {
    const needed: InstrumentCategory[] = ["lead", "bass", "pad", "drum", "fx"];

    for (const presets of [AY_PRESETS, SID_PRESETS]) {
      const categories = new Set(presets.map((preset) => preset.category));
      for (const category of needed) expect(categories).toContain(category);
    }
  });

  it("provides a full drum kit on each chip", () => {
    for (const presets of [AY_PRESETS, SID_PRESETS]) {
      const drums = presets.filter((preset) => preset.category === "drum");
      expect(drums.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("tags each preset with its own chip", () => {
    for (const preset of AY_PRESETS) expect(preset.chip).toBe("ay");
    for (const preset of SID_PRESETS) expect(preset.chip).toBe("sid");
  });

  /*
   * Choosing a preset copies it into the song under an id of its own, and the
   * picker marked the preset whose id the instrument had: none, ever again.
   */
  describe("the preset an instrument was made from", () => {
    const [squareLead] = AY_PRESETS;

    it("is the one of its chip that has its name, whatever its id and however it has been changed since", () => {
      const copy = { ...squareLead, id: "a-copy-of-it", vibrato: { ...squareLead.vibrato, depthCents: 99 } };

      expect(presetOf(copy)?.id).toBe(squareLead.id);
      expect(presetOf(squareLead)?.id).toBe(squareLead.id);
    });

    it("is none once the instrument has a name of its own", () => {
      expect(presetOf({ ...squareLead, id: "mine", name: "Glass Lead" })).toBeUndefined();
    });

    it("is not the other chip's preset of the same name", () => {
      const shared = AY_PRESETS.find((preset) => SID_PRESETS.some((other) => other.name === preset.name));
      // Where the two chips have a preset of one name, a SID instrument of that name is the SID's.
      if (shared) {
        const sid = SID_PRESETS.find((other) => other.name === shared.name)!;
        expect(presetOf({ ...sid, id: "copy" })?.id).toBe(sid.id);
      }
      expect(presetOf({ ...SID_PRESETS[0], id: "copy" })?.chip).toBe("sid");
    });

    it("is one preset for every name: no two of a chip's presets share one", () => {
      for (const presets of [AY_PRESETS, SID_PRESETS]) expect(new Set(presets.map((preset) => preset.name)).size).toBe(presets.length);
    });
  });

  it("looks presets up by id and by chip", () => {
    expect(findPreset("ay-square-lead")?.name).toBe("Square Lead");
    expect(findPreset("nope")).toBeUndefined();
    expect(presetsForChip("ay")).toBe(AY_PRESETS);
    expect(presetsForChip("sid")).toBe(SID_PRESETS);
    expect(defaultInstrumentFor("ay").chip).toBe("ay");
    expect(defaultInstrumentFor("sid").chip).toBe("sid");
  });
});

describe("preset validity", () => {
  it("keeps every AY preset inside its register ranges", () => {
    for (const preset of AY_PRESETS as readonly AyInstrument[]) {
      expect(preset.noisePeriod).toBeGreaterThanOrEqual(0);
      expect(preset.noisePeriod).toBeLessThanOrEqual(31);
      expect(preset.hardwareEnvelope.shape).toBeGreaterThanOrEqual(0);
      expect(preset.hardwareEnvelope.shape).toBeLessThanOrEqual(15);
      for (const step of preset.volume.steps) {
        expect(step).toBeGreaterThanOrEqual(0);
        expect(step).toBeLessThanOrEqual(15);
      }
      for (const step of preset.noiseMacro?.steps ?? []) {
        expect(step).toBeGreaterThanOrEqual(0);
        expect(step).toBeLessThanOrEqual(31);
      }
    }
  });

  it("keeps every SID preset inside its register ranges", () => {
    for (const preset of SID_PRESETS as readonly SidInstrument[]) {
      for (const value of Object.values(preset.adsr)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(15);
      }
      expect(preset.pulseWidth).toBeGreaterThanOrEqual(0);
      expect(preset.pulseWidth).toBeLessThanOrEqual(4095);
      for (const step of preset.pulseWidthMacro?.steps ?? []) {
        expect(step).toBeGreaterThanOrEqual(0);
        expect(step).toBeLessThanOrEqual(4095);
      }
    }
  });

  it("selects at least one waveform on every SID preset", () => {
    for (const preset of SID_PRESETS as readonly SidInstrument[]) {
      const { triangle, sawtooth, pulse, noise } = preset.waveform;
      expect(triangle || sawtooth || pulse || noise).toBe(true);
    }
  });

  it("keeps macro loop and release points inside their tables", () => {
    for (const preset of ALL_PRESETS) {
      const tables = [preset.arpeggio, preset.pitch];
      if (isAyInstrument(preset)) tables.push(preset.volume);
      for (const table of tables) {
        if (table.loopStart !== null) {
          expect(table.loopStart).toBeGreaterThanOrEqual(0);
          expect(table.loopStart).toBeLessThan(Math.max(1, table.steps.length));
        }
        if (table.releaseStart !== null) {
          expect(table.releaseStart).toBeGreaterThanOrEqual(0);
          expect(table.releaseStart).toBeLessThan(Math.max(1, table.steps.length));
        }
      }
    }
  });

  it("uses ring modulation or hard sync sparingly, since each costs a voice", () => {
    const costly = (SID_PRESETS as readonly SidInstrument[]).filter(
      (preset) => preset.ringMod || preset.hardSync,
    );

    expect(costly.length).toBeLessThanOrEqual(3);
    // And each says so in its name, so the cost is visible before selection.
    for (const preset of costly) expect(preset.name).toMatch(/ring|sync/i);
  });
});

describe("preset audition", () => {
  it.each(ALL_PRESETS.map((preset) => [preset.name, preset] as const))(
    "%s makes an audible sound",
    (_name, preset) => {
      expect(auditionLevel(preset)).toBeGreaterThan(0.01);
    },
  );

  it("makes percussion shorter than sustained sounds", () => {
    const hat = findPreset("ay-hat-closed")!;
    const pad = findPreset("ay-string-pad")!;

    expect(auditionLevel(hat)).toBeLessThan(auditionLevel(pad));
  });
});
