/**
 * Changing an instrument for an agent, with exactly the controls of the
 * Sound tab: the AY and SID panels and their macro editors.
 *
 * The ranges are the panels' sliders'. A macro's markers do what the macro
 * editor does: `loop` and `release` are its buttons, the first step and the
 * last, and `loopStep` and `releaseStep` are a press on a step. The name and
 * the category are the inspector's header's.
 *
 * @module tools/chiptune/lib/agent/editor/instrument
 */

import { AgentToolError } from "@/core/agent/lib/registry";
import { s, type Infer } from "@/core/agent/lib/schema";
import { TRACK_NAME_MAX_LENGTH, trackNameFrom } from "@/tools/chiptune/lib/model/trackName";
import { INSTRUMENT_CATEGORIES } from "@/tools/chiptune/lib/model/validate";
import type { AyInstrument, Instrument, InstrumentCategory, Macro, SidInstrument } from "@/tools/chiptune/lib/types";

/** The longest table the macro editor paints. */
export const MAX_MACRO_STEPS = 64;

const macro = (min: number, max: number, what: string) =>
  s.object(
    {
      steps: s.array(s.integer({ minimum: min, maximum: max }), { maxItems: MAX_MACRO_STEPS, description: `${what}, one value per tick; [] clears` }),
      loop: s.boolean({ description: "Loop from the first step once the table runs out" }),
      loopStep: s.integer({ minimum: 0, maximum: MAX_MACRO_STEPS - 1, description: "Loop from this step, counted from 0, in place of loop" }),
      release: s.boolean({ description: "Start the release at the last step" }),
      releaseStep: s.integer({ minimum: 0, maximum: MAX_MACRO_STEPS - 1, description: "Start the release at this step, counted from 0, in place of release" }),
    },
    { description: `${what} macro (${min} to ${max})` },
  );

const level = (max: number) => s.integer({ minimum: 0, maximum: max });

export const INSTRUMENT_CHANGES = s.object({
  name: s.string({ maxLength: TRACK_NAME_MAX_LENGTH }),
  category: s.enumOf(INSTRUMENT_CATEGORIES as readonly [InstrumentCategory, ...InstrumentCategory[]], { description: "What it is filed under; a MIDI export picks its sound by it" }),
  arpeggio: macro(-24, 24, "Semitone offsets"),
  pitch: macro(-3600, 3600, "Pitch bend in cents"),
  vibrato: s.object({
    depthCents: s.number({ minimum: 0, maximum: 100 }),
    rateHz: s.number({ minimum: 0, maximum: 16 }),
    delayTicks: s.integer({ minimum: 0, maximum: 64, description: "Ticks a note sounds before the vibrato starts" }),
  }),
  // AY-3-8910
  volume: macro(0, 15, "Volume"),
  toneEnabled: s.boolean(),
  noiseEnabled: s.boolean(),
  noisePeriod: s.integer({ minimum: 0, maximum: 31, description: "0 is the fastest; the noise generator is chip-wide" }),
  noiseMacro: macro(0, 31, "Noise period"),
  hardwareEnvelope: s.object({
    enabled: s.boolean(),
    shape: s.integer({ minimum: 8, maximum: 15, description: "Envelope register shape, 8 to 15" }),
    syncToNote: s.boolean({ description: "Follow the note's pitch, which makes the buzzer bass" }),
    period: s.integer({ minimum: 1, maximum: 4095, description: "Used when not following the note" }),
  }),
  // MOS 6581
  waveform: s.object({ triangle: s.boolean(), sawtooth: s.boolean(), pulse: s.boolean(), noise: s.boolean() }),
  pulseWidth: s.integer({ minimum: 0, maximum: 4095, description: "2048 is a square" }),
  pulseWidthMacro: macro(0, 4095, "Pulse width"),
  adsr: s.object({ attack: level(15), decay: level(15), sustain: level(15), release: level(15) }),
  gateOffOnNoteEnd: s.boolean({ description: "Release when the note ends" }),
  ringMod: s.boolean(),
  hardSync: s.boolean(),
  routeThroughFilter: s.boolean({ description: "The filter is chip-wide" }),
});

export type InstrumentChanges = Infer<typeof INSTRUMENT_CHANGES>;
type MacroChange = NonNullable<InstrumentChanges["arpeggio"]>;

const AY_ONLY = ["volume", "toneEnabled", "noiseEnabled", "noisePeriod", "noiseMacro", "hardwareEnvelope"] as const;
const SID_ONLY = ["waveform", "pulseWidth", "pulseWidthMacro", "adsr", "gateOffOnNoteEnd", "ringMod", "hardSync", "routeThroughFilter"] as const;

/** A macro after a change; an emptied optional macro becomes none, as the panels clear it. */
function changeMacro(current: Macro | null, change: MacroChange, optional: true, what: string): Macro | null;
function changeMacro(current: Macro, change: MacroChange, optional: false, what: string): Macro;
function changeMacro(current: Macro | null, change: MacroChange, optional: boolean, what: string): Macro | null {
  const steps = change.steps ?? current?.steps ?? [];
  // A marker stands on a step: a table with none has nowhere for one.
  const marked = change.release || change.releaseStep !== undefined ? "release" : change.loopStep !== undefined ? "loop" : null;
  if (marked && steps.length === 0) throw new AgentToolError("invalid-input", `${what} has no steps for a ${marked} to start on.`);
  if (steps.length === 0) return optional ? null : { steps: [], loopStart: null, releaseStart: null };
  const keep = (marker: number | null | undefined) => (marker !== null && marker !== undefined && marker < steps.length ? marker : null);
  /** A marker put on a step: one the macro has, and said one way. */
  const onStep = (step: number, flag: boolean | undefined, name: "loop" | "release") => {
    if (flag !== undefined) throw new AgentToolError("invalid-input", `Give ${name} or ${name}Step, not both.`);
    if (step >= steps.length) {
      const has = steps.length === 1 ? "1 step" : `${steps.length} steps`;
      throw new AgentToolError("invalid-input", `${what} has ${has}, so its ${name} starts on a step from 0 to ${steps.length - 1}.`);
    }
    return step;
  };
  return {
    steps,
    loopStart: change.loopStep !== undefined ? onStep(change.loopStep, change.loop, "loop") : change.loop === undefined ? keep(current?.loopStart) : change.loop ? 0 : null,
    releaseStart:
      change.releaseStep !== undefined
        ? onStep(change.releaseStep, change.release, "release")
        : change.release === undefined
          ? keep(current?.releaseStart)
          : change.release
            ? steps.length - 1
            : null,
  };
}

/** The instrument with the changes applied, or an error naming a setting its chip does not have. */
export function applyInstrumentChanges(instrument: Instrument, changes: InstrumentChanges): Instrument {
  const foreign = (instrument.chip === "ay" ? SID_ONLY : AY_ONLY).filter((key) => changes[key] !== undefined);
  if (foreign.length > 0) {
    const other = instrument.chip === "ay" ? "SID" : "AY";
    const which = foreign.length === 1 ? `is ${other === "AY" ? "an" : "a"} ${other} setting` : `are ${other} settings`;
    throw new AgentToolError(
      "invalid-input",
      `${foreign.join(", ")} ${which}; "${instrument.name}" is ${instrument.chip === "ay" ? "an AY" : "a SID"} instrument.`,
    );
  }

  const named = changes.name === undefined ? undefined : trackNameFrom(changes.name);
  if (named === null) throw new AgentToolError("invalid-input", "Give a name with something in it.");

  const base = {
    ...(named !== undefined ? { name: named } : {}),
    ...(changes.category ? { category: changes.category } : {}),
    ...(changes.arpeggio ? { arpeggio: changeMacro(instrument.arpeggio, changes.arpeggio, false, "The arpeggio") } : {}),
    ...(changes.pitch ? { pitch: changeMacro(instrument.pitch, changes.pitch, false, "The pitch macro") } : {}),
    ...(changes.vibrato
      ? {
          vibrato: {
            ...instrument.vibrato,
            ...changes.vibrato,
            // The rate slider moves in half-hertz steps.
            ...(changes.vibrato.rateHz !== undefined ? { rateHz: Math.round(changes.vibrato.rateHz * 2) / 2 } : {}),
          },
        }
      : {}),
  };

  if (instrument.chip === "ay") {
    const ay: AyInstrument = {
      ...instrument,
      ...base,
      ...(changes.volume ? { volume: changeMacro(instrument.volume, changes.volume, false, "The volume macro") } : {}),
      ...(changes.toneEnabled !== undefined ? { toneEnabled: changes.toneEnabled } : {}),
      ...(changes.noiseEnabled !== undefined ? { noiseEnabled: changes.noiseEnabled } : {}),
      ...(changes.noisePeriod !== undefined ? { noisePeriod: changes.noisePeriod } : {}),
      ...(changes.noiseMacro ? { noiseMacro: changeMacro(instrument.noiseMacro, changes.noiseMacro, true, "The noise macro") } : {}),
      ...(changes.hardwareEnvelope ? { hardwareEnvelope: { ...instrument.hardwareEnvelope, ...changes.hardwareEnvelope } } : {}),
    };
    return ay;
  }

  const sid: SidInstrument = {
    ...instrument,
    ...base,
    ...(changes.waveform ? { waveform: { ...instrument.waveform, ...changes.waveform } } : {}),
    ...(changes.pulseWidth !== undefined ? { pulseWidth: changes.pulseWidth } : {}),
    ...(changes.pulseWidthMacro ? { pulseWidthMacro: changeMacro(instrument.pulseWidthMacro, changes.pulseWidthMacro, true, "The pulse width macro") } : {}),
    ...(changes.adsr ? { adsr: { ...instrument.adsr, ...changes.adsr } } : {}),
    ...(changes.gateOffOnNoteEnd !== undefined ? { gateOffOnNoteEnd: changes.gateOffOnNoteEnd } : {}),
    ...(changes.ringMod !== undefined ? { ringMod: changes.ringMod } : {}),
    ...(changes.hardSync !== undefined ? { hardSync: changes.hardSync } : {}),
    ...(changes.routeThroughFilter !== undefined ? { routeThroughFilter: changes.routeThroughFilter } : {}),
  };
  return sid;
}
