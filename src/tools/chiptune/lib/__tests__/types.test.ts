import type { AyConfig, AyInstrument, SidConfig, SidInstrument } from "../types";
import { isAyConfig, isAyInstrument, isSidConfig, isSidInstrument, VOICES_PER_CHIP } from "../types";

const AY_CONFIG: AyConfig = {
  kind: "ay",
  variant: "ay-3-8910",
  clockHz: 1773400,
  stereoMode: "abc",
};

const SID_CONFIG: SidConfig = {
  kind: "sid",
  model: "6581",
  clockHz: 985248,
  filterCharacter: "6581-average",
  filter: { cutoff: 1024, resonance: 8, lowpass: true, bandpass: false, highpass: false },
  volume: 15,
};

const EMPTY_MACRO = { steps: [], loopStart: null, releaseStart: null };

const AY_INSTRUMENT: AyInstrument = {
  id: "i1",
  name: "Square Lead",
  chip: "ay",
  category: "lead",
  arpeggio: EMPTY_MACRO,
  pitch: EMPTY_MACRO,
  vibrato: { depthCents: 0, rateHz: 0, delayTicks: 0 },
  volume: { steps: [15], loopStart: 0, releaseStart: null },
  toneEnabled: true,
  noiseEnabled: false,
  noisePeriod: 0,
  noiseMacro: null,
  hardwareEnvelope: { enabled: false, shape: 0, period: 0, syncToNote: false },
};

const SID_INSTRUMENT: SidInstrument = {
  id: "i2",
  name: "Pulse Bass",
  chip: "sid",
  category: "bass",
  arpeggio: EMPTY_MACRO,
  pitch: EMPTY_MACRO,
  vibrato: { depthCents: 0, rateHz: 0, delayTicks: 0 },
  waveform: { triangle: false, sawtooth: false, pulse: true, noise: false },
  pulseWidth: 2048,
  pulseWidthMacro: null,
  adsr: { attack: 0, decay: 8, sustain: 8, release: 6 },
  ringMod: false,
  hardSync: false,
  routeThroughFilter: true,
  gateOffOnNoteEnd: true,
};

describe("chip config narrowing", () => {
  it("identifies an AY config and rejects a SID one", () => {
    expect(isAyConfig(AY_CONFIG)).toBe(true);
    expect(isAyConfig(SID_CONFIG)).toBe(false);
  });

  it("identifies a SID config and rejects an AY one", () => {
    expect(isSidConfig(SID_CONFIG)).toBe(true);
    expect(isSidConfig(AY_CONFIG)).toBe(false);
  });

  it("narrows to the chip-specific fields", () => {
    if (isSidConfig(SID_CONFIG)) {
      // Reaching `filter` at all is the point: it does not exist on AyConfig.
      expect(SID_CONFIG.filter.cutoff).toBe(1024);
    }
    if (isAyConfig(AY_CONFIG)) {
      expect(AY_CONFIG.stereoMode).toBe("abc");
    }
  });
});

describe("instrument narrowing", () => {
  it("identifies an AY instrument and rejects a SID one", () => {
    expect(isAyInstrument(AY_INSTRUMENT)).toBe(true);
    expect(isAyInstrument(SID_INSTRUMENT)).toBe(false);
  });

  it("identifies a SID instrument and rejects an AY one", () => {
    expect(isSidInstrument(SID_INSTRUMENT)).toBe(true);
    expect(isSidInstrument(AY_INSTRUMENT)).toBe(false);
  });

  it("narrows to the chip-specific fields", () => {
    if (isSidInstrument(SID_INSTRUMENT)) {
      expect(SID_INSTRUMENT.adsr.decay).toBe(8);
    }
    if (isAyInstrument(AY_INSTRUMENT)) {
      expect(AY_INSTRUMENT.hardwareEnvelope.enabled).toBe(false);
    }
  });
});

describe("VOICES_PER_CHIP", () => {
  it("is three, which both the AY and the SID have", () => {
    expect(VOICES_PER_CHIP).toBe(3);
  });
});
