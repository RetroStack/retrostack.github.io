/**
 * Changing an instrument with the Sound tab's controls.
 */
import { applyInstrumentChanges } from "@/tools/chiptune/lib/agent/editor/instrument";
import { findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";
import type { AyInstrument, SidInstrument } from "@/tools/chiptune/lib/types";

const ay = findPreset("ay-square-lead") as AyInstrument;
const sid = findPreset("sid-pulse-lead") as SidInstrument;

describe("applyInstrumentChanges", () => {
  it("changes an AY instrument's settings and leaves the rest", () => {
    const changed = applyInstrumentChanges(ay, {
      noiseEnabled: true,
      noisePeriod: 7,
      hardwareEnvelope: { enabled: true, shape: 12 },
      vibrato: { depthCents: 20 },
    }) as AyInstrument;

    expect(changed).toMatchObject({ noiseEnabled: true, noisePeriod: 7, toneEnabled: ay.toneEnabled, id: ay.id });
    expect(changed.hardwareEnvelope).toEqual({ ...ay.hardwareEnvelope, enabled: true, shape: 12 });
    expect(changed.vibrato).toEqual({ ...ay.vibrato, depthCents: 20 });
  });

  it("changes a SID instrument's waveform and envelope a field at a time", () => {
    const changed = applyInstrumentChanges(sid, { waveform: { sawtooth: true, pulse: false }, adsr: { attack: 3 }, ringMod: true }) as SidInstrument;

    expect(changed.waveform).toEqual({ ...sid.waveform, sawtooth: true, pulse: false });
    expect(changed.adsr).toEqual({ ...sid.adsr, attack: 3 });
    expect(changed.ringMod).toBe(true);
  });

  it("refuses a setting the instrument's chip does not have, naming it", () => {
    expect(() => applyInstrumentChanges(ay, { waveform: { noise: true }, adsr: { attack: 1 } })).toThrow(
      /waveform, adsr are SID settings; "Square Lead" is an AY instrument/,
    );
    expect(() => applyInstrumentChanges(sid, { noisePeriod: 3 })).toThrow(/^noisePeriod is an AY setting; "Pulse Lead" is a SID instrument\.$/);
  });

  it("moves the rate in the slider's half-hertz steps", () => {
    expect(applyInstrumentChanges(ay, { vibrato: { rateHz: 5.3 } }).vibrato.rateHz).toBe(5.5);
  });

  describe("macros, as the macro editor's buttons set them", () => {
    it("loops from the first step and releases from the last", () => {
      const changed = applyInstrumentChanges(ay, { volume: { steps: [15, 12, 9, 6], loop: true, release: true } }) as AyInstrument;

      expect(changed.volume).toEqual({ steps: [15, 12, 9, 6], loopStart: 0, releaseStart: 3 });
    });

    it("drops a marker the new table no longer reaches", () => {
      const looped = applyInstrumentChanges(ay, { arpeggio: { steps: [0, 4, 7], release: true } });
      const shorter = applyInstrumentChanges(looped, { arpeggio: { steps: [0, 12] } });

      expect(shorter.arpeggio).toEqual({ steps: [0, 12], loopStart: null, releaseStart: null });
    });

    it("clears an optional macro to none, as the panel's Clear does", () => {
      const withNoise = applyInstrumentChanges(ay, { noiseMacro: { steps: [1, 2, 3] } }) as AyInstrument;
      expect(withNoise.noiseMacro).toEqual({ steps: [1, 2, 3], loopStart: null, releaseStart: null });

      expect((applyInstrumentChanges(withNoise, { noiseMacro: { steps: [] } }) as AyInstrument).noiseMacro).toBeNull();
      expect((applyInstrumentChanges(ay, { volume: { steps: [] } }) as AyInstrument).volume).toEqual({ steps: [], loopStart: null, releaseStart: null });
    });

    it("needs a step for a release to start on", () => {
      expect(() => applyInstrumentChanges(ay, { arpeggio: { steps: [], release: true } })).toThrow(/no steps for a release/);
    });
  });
});

/*
 * The driver bends a note by the pitch macro and holds the vibrato back by
 * its delay at every tick, and presets set both. No control changed either,
 * and an instrument's name and category were words on the page.
 */
describe("the settings the Sound tab had no control for", () => {
  it("sets the pitch macro in cents, with the markers any macro takes", () => {
    const changed = applyInstrumentChanges(ay, { pitch: { steps: [1200, 600, 0], release: true } });

    expect(changed.pitch).toEqual({ steps: [1200, 600, 0], loopStart: null, releaseStart: 2 });
    expect(changed.arpeggio).toEqual(ay.arpeggio);
  });

  it("clears the pitch macro when it is given no steps", () => {
    const bent = applyInstrumentChanges(sid, { pitch: { steps: [-200, 0] } });

    expect(applyInstrumentChanges(bent, { pitch: { steps: [] } }).pitch).toEqual({ steps: [], loopStart: null, releaseStart: null });
  });

  it("sets how many ticks the vibrato waits, and leaves its depth and rate", () => {
    expect(applyInstrumentChanges(ay, { vibrato: { delayTicks: 12 } }).vibrato).toEqual({ ...ay.vibrato, delayTicks: 12 });
    expect(applyInstrumentChanges(sid, { vibrato: { delayTicks: 0 } }).vibrato).toEqual({ ...sid.vibrato, delayTicks: 0 });
  });

  it("renames the instrument, without the space around the name", () => {
    expect(applyInstrumentChanges(ay, { name: "  Glass Lead " }).name).toBe("Glass Lead");
  });

  it("refuses a name with nothing in it, and leaves the instrument", () => {
    expect(() => applyInstrumentChanges(ay, { name: "   " })).toThrow(/Give a name with something in it/);
  });

  it("files the instrument under another category, which is how a MIDI export picks its sound", () => {
    expect(applyInstrumentChanges(sid, { category: "bass" }).category).toBe("bass");
    expect(applyInstrumentChanges(sid, { category: "bass" }).name).toBe(sid.name);
  });
});

// The macro editor puts a marker on any step; a tool that could only say "first" and "last" could not make what it makes.
describe("a macro's markers, on a step", () => {
  it("starts the loop and the release at the steps given, counted from 0", () => {
    const changed = applyInstrumentChanges(ay, { volume: { steps: [15, 12, 8, 4, 0], loopStep: 1, releaseStep: 3 } }) as AyInstrument;

    expect(changed.volume).toEqual({ steps: [15, 12, 8, 4, 0], loopStart: 1, releaseStart: 3 });
  });

  it("moves a marker on the steps the macro has, without their being given again", () => {
    const made = applyInstrumentChanges(ay, { volume: { steps: [15, 12, 8, 4], loop: true } }) as AyInstrument;

    expect((applyInstrumentChanges(made, { volume: { loopStep: 2 } }) as AyInstrument).volume).toEqual({ steps: [15, 12, 8, 4], loopStart: 2, releaseStart: null });
  });

  it("refuses a step the macro does not have, and both ways of saying where at once", () => {
    expect(() => applyInstrumentChanges(ay, { volume: { steps: [15, 12], loopStep: 2 } })).toThrow(/The volume macro has 2 steps, so its loop starts on a step from 0 to 1/);
    expect(() => applyInstrumentChanges(ay, { volume: { steps: [15, 12], release: true, releaseStep: 0 } })).toThrow(/Give release or releaseStep, not both/);
    expect(() => applyInstrumentChanges(ay, { volume: { steps: [], loopStep: 0 } })).toThrow(/The volume macro has no steps for a loop to start on/);
  });
});
