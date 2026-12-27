/**
 * Named instrument presets, fourteen per chip.
 *
 * Presets are the main thing standing between a beginner and a chip's register
 * map. Every one is named for its musical role — "Pulse Bass", "Bell", "Hi-Hat"
 * — rather than for the registers it happens to set, and the panel auditions
 * them on hover so a name never has to be taken on trust.
 *
 * They are also deliberately spread across the roles a song needs: a lead, a
 * bass, a pad, a plucked sound, an arpeggio and a drum kit for each chip, so the
 * starter templates and the demo songs can be built entirely from presets.
 */

import type { AyInstrument, Instrument, InstrumentCategory, SidInstrument } from "@/tools/chiptune/lib/types";
import { constantMacro, EMPTY_MACRO, macro, rampMacro } from "@/tools/chiptune/lib/audio/instruments/macro";

interface AyPresetSpec {
  id: string;
  name: string;
  category: InstrumentCategory;
  volume?: AyInstrument["volume"];
  tone?: boolean;
  noise?: boolean;
  noisePeriod?: number;
  noiseMacro?: AyInstrument["noiseMacro"];
  arpeggio?: AyInstrument["arpeggio"];
  pitch?: AyInstrument["pitch"];
  vibrato?: AyInstrument["vibrato"];
  hardwareEnvelope?: AyInstrument["hardwareEnvelope"];
}

function ayPreset(spec: AyPresetSpec): AyInstrument {
  return {
    id: spec.id,
    name: spec.name,
    chip: "ay",
    category: spec.category,
    arpeggio: spec.arpeggio ?? EMPTY_MACRO,
    pitch: spec.pitch ?? EMPTY_MACRO,
    vibrato: spec.vibrato ?? { depthCents: 0, rateHz: 0, delayTicks: 0 },
    volume: spec.volume ?? constantMacro(15),
    toneEnabled: spec.tone ?? true,
    noiseEnabled: spec.noise ?? false,
    noisePeriod: spec.noisePeriod ?? 0,
    noiseMacro: spec.noiseMacro ?? null,
    hardwareEnvelope: spec.hardwareEnvelope ?? { enabled: false, shape: 0, period: 0, syncToNote: false },
  };
}

/**
 * AY presets.
 *
 * The AY has no per-voice envelope hardware worth using for pitched sounds — its
 * one envelope generator is shared — so shape comes from the volume macro, which
 * is exactly how AY trackers have always done it. "Buzz Bass" is the exception:
 * it drives the hardware envelope as an oscillator, the trick that gives an AY
 * its characteristic growling bass.
 */
export const AY_PRESETS: readonly AyInstrument[] = [
  ayPreset({
    id: "ay-square-lead",
    name: "Square Lead",
    category: "lead",
    volume: macro([15, 14, 13, 12, 12, 12], 5, null),
    vibrato: { depthCents: 18, rateHz: 5.5, delayTicks: 8 },
  }),
  ayPreset({
    id: "ay-pulse-bass",
    name: "Pulse Bass",
    category: "bass",
    volume: macro([15, 15, 14, 13, 13], 4, null),
  }),
  ayPreset({
    id: "ay-buzz-bass",
    name: "Buzz Bass",
    category: "bass",
    volume: constantMacro(15),
    hardwareEnvelope: { enabled: true, shape: 0b1010, period: 0, syncToNote: true },
  }),
  ayPreset({
    id: "ay-bell",
    name: "Bell",
    category: "lead",
    volume: rampMacro(15, 0, 24),
  }),
  ayPreset({
    id: "ay-arp-organ",
    name: "Arp Organ",
    category: "lead",
    volume: constantMacro(13),
    arpeggio: macro([0, 4, 7], 0, null),
  }),
  ayPreset({
    id: "ay-string-pad",
    name: "String Pad",
    category: "pad",
    volume: macro([2, 5, 8, 10, 11, 12, 12], 6, null),
    vibrato: { depthCents: 12, rateHz: 4, delayTicks: 14 },
  }),
  ayPreset({
    id: "ay-pluck",
    name: "Pluck",
    category: "lead",
    volume: macro([15, 13, 10, 8, 6, 5, 4, 3, 2, 1, 0]),
  }),
  ayPreset({
    id: "ay-kick",
    name: "Kick",
    category: "drum",
    tone: true,
    volume: macro([15, 14, 12, 9, 6, 3, 0]),
    pitch: macro([2400, 1400, 700, 300, 0]),
  }),
  ayPreset({
    id: "ay-snare",
    name: "Snare",
    category: "drum",
    tone: false,
    noise: true,
    noisePeriod: 6,
    volume: macro([15, 13, 10, 7, 5, 3, 1, 0]),
  }),
  ayPreset({
    id: "ay-hat-closed",
    name: "Hi-Hat Closed",
    category: "drum",
    tone: false,
    noise: true,
    noisePeriod: 1,
    volume: macro([12, 7, 3, 0]),
  }),
  ayPreset({
    id: "ay-hat-open",
    name: "Hi-Hat Open",
    category: "drum",
    tone: false,
    noise: true,
    noisePeriod: 1,
    volume: macro([12, 11, 9, 8, 6, 5, 4, 3, 2, 1, 0]),
  }),
  ayPreset({
    id: "ay-laser",
    name: "Laser",
    category: "fx",
    volume: macro([15, 14, 12, 10, 8, 5, 2, 0]),
    pitch: macro([1200, 700, 300, 0, -400, -900, -1500]),
  }),
  ayPreset({
    id: "ay-explosion",
    name: "Explosion",
    category: "fx",
    tone: false,
    noise: true,
    noisePeriod: 12,
    volume: rampMacro(15, 0, 30),
    noiseMacro: macro([4, 8, 12, 16, 20, 24, 28, 31], 7, null),
  }),
  ayPreset({
    id: "ay-sweep",
    name: "Sweep Up",
    category: "fx",
    volume: macro([6, 8, 10, 12, 14, 15, 15], 6, null),
    pitch: macro([-2400, -1800, -1300, -900, -600, -300, -100, 0]),
  }),
];

interface SidPresetSpec {
  id: string;
  name: string;
  category: InstrumentCategory;
  waveform: Partial<SidInstrument["waveform"]>;
  adsr: SidInstrument["adsr"];
  pulseWidth?: number;
  pulseWidthMacro?: SidInstrument["pulseWidthMacro"];
  ringMod?: boolean;
  hardSync?: boolean;
  filter?: boolean;
  arpeggio?: SidInstrument["arpeggio"];
  pitch?: SidInstrument["pitch"];
  vibrato?: SidInstrument["vibrato"];
}

function sidPreset(spec: SidPresetSpec): SidInstrument {
  return {
    id: spec.id,
    name: spec.name,
    chip: "sid",
    category: spec.category,
    arpeggio: spec.arpeggio ?? EMPTY_MACRO,
    pitch: spec.pitch ?? EMPTY_MACRO,
    vibrato: spec.vibrato ?? { depthCents: 0, rateHz: 0, delayTicks: 0 },
    waveform: {
      triangle: false,
      sawtooth: false,
      pulse: false,
      noise: false,
      ...spec.waveform,
    },
    pulseWidth: spec.pulseWidth ?? 2048,
    pulseWidthMacro: spec.pulseWidthMacro ?? null,
    adsr: spec.adsr,
    ringMod: spec.ringMod ?? false,
    hardSync: spec.hardSync ?? false,
    routeThroughFilter: spec.filter ?? false,
    gateOffOnNoteEnd: true,
  };
}

/**
 * SID presets.
 *
 * These lean on the hardware ADSR rather than a volume macro, because the SID
 * has one per voice — the opposite of the AY. Ring modulation and hard sync each
 * cost a neighbouring voice, so only two presets use them and both say so in
 * their names.
 */
export const SID_PRESETS: readonly SidInstrument[] = [
  sidPreset({
    id: "sid-pulse-lead",
    name: "Pulse Lead",
    category: "lead",
    waveform: { pulse: true },
    pulseWidth: 2048,
    pulseWidthMacro: macro([1800, 1900, 2048, 2200, 2300, 2200, 2048, 1900], 0, null),
    adsr: { attack: 0, decay: 6, sustain: 10, release: 6 },
    vibrato: { depthCents: 20, rateHz: 5.5, delayTicks: 10 },
  }),
  sidPreset({
    id: "sid-sub-bass",
    name: "Sub Bass",
    category: "bass",
    waveform: { triangle: true },
    adsr: { attack: 0, decay: 4, sustain: 12, release: 4 },
  }),
  sidPreset({
    id: "sid-filter-bass",
    name: "Filter Bass",
    category: "bass",
    waveform: { sawtooth: true },
    adsr: { attack: 0, decay: 7, sustain: 8, release: 5 },
    filter: true,
  }),
  sidPreset({
    id: "sid-bell",
    name: "Ring Bell",
    category: "lead",
    waveform: { triangle: true },
    adsr: { attack: 0, decay: 9, sustain: 0, release: 9 },
    ringMod: true,
  }),
  sidPreset({
    id: "sid-sync-lead",
    name: "Sync Lead",
    category: "lead",
    waveform: { sawtooth: true },
    adsr: { attack: 0, decay: 6, sustain: 11, release: 6 },
    hardSync: true,
  }),
  sidPreset({
    id: "sid-arp-organ",
    name: "Arp Organ",
    category: "lead",
    waveform: { pulse: true },
    pulseWidth: 2048,
    adsr: { attack: 0, decay: 0, sustain: 14, release: 5 },
    arpeggio: macro([0, 4, 7], 0, null),
  }),
  sidPreset({
    id: "sid-string-pad",
    name: "String Pad",
    category: "pad",
    waveform: { sawtooth: true },
    adsr: { attack: 8, decay: 8, sustain: 11, release: 10 },
    filter: true,
    vibrato: { depthCents: 14, rateHz: 4.2, delayTicks: 16 },
  }),
  sidPreset({
    id: "sid-pwm-pad",
    name: "PWM Pad",
    category: "pad",
    waveform: { pulse: true },
    pulseWidth: 2048,
    pulseWidthMacro: macro([1200, 1500, 1800, 2100, 2400, 2700, 2400, 2100, 1800, 1500], 0, null),
    adsr: { attack: 9, decay: 6, sustain: 12, release: 11 },
    filter: true,
  }),
  sidPreset({
    id: "sid-pluck",
    name: "Pluck",
    category: "lead",
    waveform: { sawtooth: true },
    adsr: { attack: 0, decay: 8, sustain: 0, release: 4 },
    filter: true,
  }),
  sidPreset({
    id: "sid-kick",
    name: "Kick",
    category: "drum",
    waveform: { triangle: true },
    adsr: { attack: 0, decay: 6, sustain: 0, release: 5 },
    pitch: macro([3600, 2400, 1200, 400, 0]),
  }),
  sidPreset({
    id: "sid-snare",
    name: "Snare",
    category: "drum",
    waveform: { noise: true },
    adsr: { attack: 0, decay: 7, sustain: 0, release: 5 },
  }),
  sidPreset({
    id: "sid-hat",
    name: "Hi-Hat",
    category: "drum",
    waveform: { noise: true },
    adsr: { attack: 0, decay: 3, sustain: 0, release: 2 },
  }),
  sidPreset({
    id: "sid-laser",
    name: "Laser",
    category: "fx",
    waveform: { sawtooth: true },
    adsr: { attack: 0, decay: 8, sustain: 0, release: 6 },
    pitch: macro([1200, 600, 0, -600, -1200, -1800, -2400]),
  }),
  sidPreset({
    id: "sid-sweep",
    name: "Filter Sweep",
    category: "fx",
    waveform: { sawtooth: true },
    adsr: { attack: 4, decay: 8, sustain: 10, release: 8 },
    filter: true,
    pitch: macro([-1200, -900, -600, -400, -200, -100, 0]),
  }),
];

/** Every preset, both chips. */
export const ALL_PRESETS: readonly Instrument[] = [...AY_PRESETS, ...SID_PRESETS];

/** Presets available for a chip. */
export function presetsForChip(chip: Instrument["chip"]): readonly Instrument[] {
  return chip === "ay" ? AY_PRESETS : SID_PRESETS;
}

/**
 * The preset an instrument was made from: the one of its chip that has its
 * name. Choosing a preset copies it into the song under an id of its own, so
 * the id says nothing; the name is the preset's until the instrument is given
 * one of its own, and then it is no preset's.
 */
export function presetOf(instrument: Instrument): Instrument | undefined {
  return presetsForChip(instrument.chip).find((preset) => preset.name === instrument.name);
}

/** Look up a preset by id. */
export function findPreset(id: string): Instrument | undefined {
  return ALL_PRESETS.find((preset) => preset.id === id);
}

/** Default instrument for a newly created track. */
export function defaultInstrumentFor(chip: Instrument["chip"]): Instrument {
  return chip === "ay" ? AY_PRESETS[0] : SID_PRESETS[0];
}
