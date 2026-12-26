/**
 * The replayer: notes in, chip register writes out.
 *
 * Runs once per **engine tick** — the video frame rate, 50 Hz on a PAL machine —
 * which is exactly how chip music has always been driven. Macros step one entry
 * per tick, vibrato is evaluated per tick, and a note's slide moves its pitch per tick.
 * Everything between ticks is the chip running on its own.
 *
 * The drivers also report what the hardware cannot do. Both chips have shared
 * resources — one noise generator and one envelope generator on an AY, one
 * filter on a SID — so two voices can ask for contradictory settings, and the
 * SID's 16-bit frequency register tops out below the top of a piano keyboard.
 * Rather than silently picking a winner, each frame collects warnings for the
 * Issues panel.
 */

import type { AyConfig, AyInstrument, Instrument, Macro, SidConfig, SidInstrument } from "@/tools/chiptune/lib/types";
import { envelopeEndsSilent } from "@/tools/chiptune/lib/audio/chips/ay";
import { isAyInstrument } from "@/tools/chiptune/lib/types";
import { midiToFrequency } from "@/tools/chiptune/lib/theory/pitch";
import { macroValueAt } from "@/tools/chiptune/lib/audio/instruments/macro";
import {
  CONTROL_GATE,
  CONTROL_NOISE,
  CONTROL_PULSE,
  CONTROL_RING,
  CONTROL_SAWTOOTH,
  CONTROL_SYNC,
  CONTROL_TRIANGLE,
} from "@/tools/chiptune/lib/audio/chips/sidOscillator";

/** A note as the sequencer hands it to a driver, once per engine tick. */
export interface VoiceNote {
  /** MIDI note number. Fractional values are allowed for glides. */
  pitch: number;
  /** 0..1, scaled into the chip's own volume range. */
  velocity: number;
  instrument: Instrument;
  /** Engine ticks since the note started. Zero on its first frame. */
  tick: number;
  /** Ticks since the note was gated off, or null while it is still held. */
  releaseTick: number | null;
  /**
   * A glide over the note: how far the pitch has moved, in semitones, once
   * `ticks` of the note have passed. It stays there for what is left of it.
   */
  slide?: { semitones: number; ticks: number };
}

/**
 * What a driver needs from a chip: registers, and a way back to power-on.
 *
 * Narrower than `ChipCore` on purpose. A driver never reads a register back and
 * never advances the chip's clock, so writing the dependency out this way lets
 * a register logger stand in for a chip without pretending to be one — which is
 * how a VGM export gets exactly the stream that drives the emulation.
 */
export interface RegisterSink {
  write(register: number, value: number): void;
  reset(): void;
  /**
   * Put a voice's envelope where a note has brought it, on a chip that keeps
   * a voice's level in an envelope of its own: the SID. Not a register write,
   * and so never part of a register log.
   */
  fastForwardEnvelope?(voice: number, heldCycles: number, releasedCycles: number | null): void;
}

/** Something the song asked for that the hardware cannot deliver. */
export interface DriverWarning {
  kind: "shared-noise" | "shared-envelope" | "pitch-out-of-range";
  voice: number;
  detail: string;
}

export interface ChipDriver {
  /**
   * Write one engine tick's worth of registers.
   *
   * `preparing` marks the voices a note is about to start on, for a chip whose
   * voices need preparing (see `SidDriver`). The others take no notice of it.
   */
  applyFrame(voices: readonly (VoiceNote | null)[], frameRate: number, preparing?: readonly boolean[]): void;
  /** Warnings raised by the most recent frame. */
  readonly warnings: readonly DriverWarning[];
  reset(): void;
  /**
   * Bring the chip to where these notes have brought it, for a chip that
   * keeps state a tick's registers do not set. Called after a seek, with the
   * voices as the next tick will find them, before that tick is applied.
   */
  restore?(voices: readonly (VoiceNote | null)[], frameRate: number): void;
}

/** Vibrato depth in cents at a point in a note, respecting its delay. */
function vibratoCents(instrument: Instrument, tick: number, frameRate: number): number {
  const { depthCents, rateHz, delayTicks } = instrument.vibrato;
  if (depthCents === 0 || rateHz === 0) return 0;
  if (tick < delayTicks) return 0;
  const seconds = (tick - delayTicks) / frameRate;
  return depthCents * Math.sin(2 * Math.PI * rateHz * seconds);
}

/** How far a note's slide has moved its pitch by a tick, in semitones: evenly, and no further than the slide goes. */
function slideSemitones(note: VoiceNote): number {
  if (!note.slide) return 0;
  return note.slide.semitones * Math.min(1, note.tick / Math.max(1, note.slide.ticks));
}

/** Effective pitch after the note's slide, arpeggio, the pitch macro and vibrato. */
function effectivePitch(note: VoiceNote, frameRate: number): number {
  const arpeggio = macroValueAt(note.instrument.arpeggio, note.tick, note.releaseTick);
  const bendCents = macroValueAt(note.instrument.pitch, note.tick, note.releaseTick);
  const vibrato = vibratoCents(note.instrument, note.tick, frameRate);
  return note.pitch + slideSemitones(note) + arpeggio + (bendCents + vibrato) / 100;
}

/**
 * Driver for the AY-3-8910 and YM2149.
 *
 * Volume comes from the instrument's macro because the chip's single envelope
 * generator is shared and cannot shape three voices independently. The one
 * preset that does use it — the buzz bass — claims it, and any second voice
 * asking for the envelope raises a warning.
 */
export class AyDriver implements ChipDriver {
  private frameWarnings: DriverWarning[] = [];
  /**
   * Set by a reset: the chip is back on its power-on envelope shape, so the
   * next note on the envelope needs its own written even if it is past its
   * first tick. A seek, or an edit made while the song plays, lands in the
   * middle of notes, and one on the envelope fell silent until its next.
   */
  private shapeIsStale = false;

  constructor(
    private readonly chip: RegisterSink,
    private readonly config: AyConfig,
  ) {}

  get warnings(): readonly DriverWarning[] {
    return this.frameWarnings;
  }

  reset(): void {
    this.frameWarnings = [];
    this.shapeIsStale = true;
    this.chip.reset();
  }

  applyFrame(voices: readonly (VoiceNote | null)[], frameRate: number): void {
    this.frameWarnings = [];

    let mixer = 0xff;
    let noiseOwner: number | null = null;
    let noisePeriod = 0;
    let envelopeOwner: number | null = null;

    for (let voice = 0; voice < 3; voice++) {
      const note = voices[voice] ?? null;
      if (note === null || !isAyInstrument(note.instrument)) {
        this.chip.write(8 + voice, 0);
        continue;
      }

      const instrument = note.instrument;
      const pitch = effectivePitch(note, frameRate);
      const frequency = midiToFrequency(pitch);

      // Tone period from the datasheet relationship, clamped to the 12-bit field.
      const period = Math.max(1, Math.min(0xfff, Math.round(this.config.clockHz / (16 * frequency))));
      this.chip.write(voice * 2, period & 0xff);
      this.chip.write(voice * 2 + 1, (period >> 8) & 0x0f);

      if (instrument.toneEnabled) mixer &= ~(1 << voice);
      if (instrument.noiseEnabled) mixer &= ~(1 << (voice + 3));

      if (instrument.noiseEnabled) {
        const wanted = Math.max(0, Math.min(31, this.noisePeriodFor(instrument, note)));
        if (noiseOwner === null) {
          noiseOwner = voice;
          noisePeriod = wanted;
        } else if (wanted !== noisePeriod) {
          this.frameWarnings.push({
            kind: "shared-noise",
            voice,
            detail: `The AY has one noise generator; voice ${noiseOwner + 1} already set period ${noisePeriod}.`,
          });
        }
      }

      const macroVolume = volumeIsOver(instrument.volume, note) ? 0 : macroValueAt(instrument.volume, note.tick, note.releaseTick);
      const level = Math.max(0, Math.min(15, Math.round(macroVolume * note.velocity)));

      if (instrument.hardwareEnvelope.enabled) {
        if (note.releaseTick !== null && !envelopeEndsSilent(instrument.hardwareEnvelope.shape)) {
          // Released, on an envelope that repeats or ends held at full level:
          // nothing else would ever end the note. Off the generator, which is
          // then free for the next voice that asks.
          this.chip.write(8 + voice, 0);
        } else if (envelopeOwner === null) {
          envelopeOwner = voice;
          this.applyHardwareEnvelope(instrument, note, frequency);
          // Bit 4 hands this channel's level to the envelope generator.
          this.chip.write(8 + voice, 0x10);
        } else {
          this.frameWarnings.push({
            kind: "shared-envelope",
            voice,
            detail: `The AY has one envelope generator; voice ${envelopeOwner + 1} already claimed it.`,
          });
          this.chip.write(8 + voice, level);
        }
      } else {
        this.chip.write(8 + voice, level);
      }
    }

    if (noiseOwner !== null) this.chip.write(6, noisePeriod);
    this.chip.write(7, mixer);
  }

  private noisePeriodFor(instrument: AyInstrument, note: VoiceNote): number {
    if (instrument.noiseMacro && instrument.noiseMacro.steps.length > 0) {
      return macroValueAt(instrument.noiseMacro, note.tick, note.releaseTick);
    }
    return instrument.noisePeriod;
  }

  private applyHardwareEnvelope(instrument: AyInstrument, note: VoiceNote, frequency: number): void {
    const envelope = instrument.hardwareEnvelope;
    let period = envelope.period;
    if (envelope.syncToNote) {
      // Tracking the note pitch is what turns the envelope into an oscillator —
      // the buzz that gives an AY bass its growl. The envelope should run one
      // cycle per waveform period. The register counts one ramp, 256 * period
      // clocks; a sawtooth repeats every ramp, but a triangle (continue and
      // alternate, no hold: shapes 10 and 14) falls on one ramp and rises on
      // the next, so its cycle is two. Given the sawtooth's period it ran at
      // half the note's frequency, and the bass sounded an octave down.
      const shape = envelope.shape & 0x0f;
      const rampsPerCycle = (shape & 0b1011) === 0b1010 ? 2 : 1;
      period = Math.max(1, Math.min(0xffff, Math.round(this.config.clockHz / (256 * rampsPerCycle * frequency))));
    }
    this.chip.write(11, period & 0xff);
    this.chip.write(12, (period >> 8) & 0xff);
    // Rewriting the shape register restarts the envelope, which is how it is
    // retriggered per note.
    if (note.tick === 0 || this.shapeIsStale) {
      this.chip.write(13, envelope.shape & 0x0f);
      this.shapeIsStale = false;
    }
  }
}

/**
 * Whether a released note's volume macro has nothing more to play.
 *
 * An AY voice has no envelope of its own to release: its level is the macro's.
 * A macro with a release point plays that out. One without takes no notice of
 * the note ending (`macroValueAt`), which is right for a decay that should
 * ring out, and wrong for a macro that loops or ends on a held level: that
 * rang on until the renderer retired the voice, seconds after every note.
 * A loop ends with the note; a macro that ends on a level plays to its last
 * step first, so a decay cut short still runs out.
 */
function volumeIsOver(table: Macro, note: VoiceNote): boolean {
  if (note.releaseTick === null) return false;
  const { steps, loopStart, releaseStart } = table;
  if (releaseStart !== null && releaseStart < steps.length) return false;
  const loops = loopStart !== null && loopStart >= 0 && loopStart < steps.length;
  return loops || note.tick >= steps.length;
}

/** Highest MIDI note a SID can reach at a given clock, before the register wraps. */
export function sidHighestPitch(clockHz: number): number {
  const highestHz = (0xffff * clockHz) / 2 ** 24;
  return highestHz;
}

/** A note's attack/decay and sustain/release register bytes. */
function envelopeRegisters(instrument: SidInstrument, note: VoiceNote): [attackDecay: number, sustainRelease: number] {
  const { attack, decay, sustain, release } = instrument.adsr;
  // Velocity scales sustain, which is the only level control a SID voice has
  // short of the chip-wide master volume.
  const scaledSustain = Math.max(0, Math.min(15, Math.round(sustain * note.velocity)));
  return [((attack & 0x0f) << 4) | (decay & 0x0f), (scaledSustain << 4) | (release & 0x0f)];
}

/**
 * Whether a note's gate is up. It stays up past the end of a note whose
 * instrument does not release there: the voice holds until another note
 * takes it, or the renderer retires it.
 */
function gateIsUp(instrument: SidInstrument, note: VoiceNote): boolean {
  return note.releaseTick === null || !instrument.gateOffOnNoteEnd;
}

/**
 * Driver for the 6581/8580.
 *
 * Uses the chip's per-voice hardware ADSR rather than a volume macro, and gates
 * notes off so the release stage runs. Filter routing is collected across all
 * three voices into the single routing register, since there is only one filter.
 */
export class SidDriver implements ChipDriver {
  private frameWarnings: DriverWarning[] = [];
  private readonly previousControl = new Uint8Array(3);
  /**
   * Whether each voice's last note went through the filter.
   *
   * A voice with no note, or one being prepared for its next, still sounds
   * while its envelope falls, since its waveform is left on. It stays where
   * its note put it: only a voice with a note used to be routed, so the tail
   * of every filtered note jumped out of the filter.
   */
  private readonly filtered = [false, false, false];

  constructor(
    private readonly chip: RegisterSink,
    private readonly config: SidConfig,
  ) {}

  get warnings(): readonly DriverWarning[] {
    return this.frameWarnings;
  }

  reset(): void {
    this.frameWarnings = [];
    this.previousControl.fill(0);
    this.filtered.fill(false);
    this.chip.reset();
  }

  /**
   * Put each voice's envelope where its note has brought it.
   *
   * A voice's level is in its envelope, and a seek leaves that at nothing.
   * The next tick then raised the gate on it: a held note was struck again,
   * one that had died away sounded again, and the tail of one that had been
   * let go was silent. Here the envelope is given the note's rates and worked
   * forward by the time the gate has been up and, if it has fallen, down; the
   * gate is left as the note has it, so the tick that follows starts nothing.
   */
  restore(voices: readonly (VoiceNote | null)[], frameRate: number): void {
    const cyclesPerTick = this.config.clockHz / frameRate;

    for (let voice = 0; voice < 3; voice++) {
      const base = voice * 7;
      const note = voices[voice] ?? null;

      if (note === null || isAyInstrument(note.instrument)) {
        // No note: whatever sounded here has run out. Down, and at nothing.
        this.chip.fastForwardEnvelope?.(voice, 0, 0);
        this.previousControl[voice] &= ~CONTROL_GATE;
        continue;
      }

      const instrument = note.instrument as SidInstrument;
      const [attackDecay, sustainRelease] = envelopeRegisters(instrument, note);
      this.chip.write(base + 5, attackDecay);
      this.chip.write(base + 6, sustainRelease);

      const gateUp = gateIsUp(instrument, note);
      const downFor = gateUp ? null : (note.releaseTick ?? 0);
      const upFor = Math.max(0, note.tick - (downFor ?? 0));
      this.chip.fastForwardEnvelope?.(voice, upFor * cyclesPerTick, downFor === null ? null : downFor * cyclesPerTick);
      this.previousControl[voice] = gateUp ? this.previousControl[voice] | CONTROL_GATE : this.previousControl[voice] & ~CONTROL_GATE;
    }
  }

  applyFrame(voices: readonly (VoiceNote | null)[], frameRate: number, preparing?: readonly boolean[]): void {
    this.frameWarnings = [];

    let routing = (this.config.filter.resonance & 0x0f) << 4;
    const maxFrequency = 0xffff;

    for (let voice = 0; voice < 3; voice++) {
      const base = voice * 7;
      const note = voices[voice] ?? null;

      /*
       * Hard restart, as players on the machine do it.
       *
       * The envelope counts its steps with a counter that nothing resets. An
       * attack started while that counter is past the attack's short period
       * does not begin until the counter has wrapped, up to 33 ms later, and
       * after a release, which counts in long periods, that is nearly always
       * the case. So for the ticks before a note the gate is down and the
       * rates are the fastest there are: the counter is brought round to the
       * bottom, and the note starts on its tick. Whatever was still sounding
       * on the voice ends here, a little early.
       */
      if (preparing?.[voice]) {
        this.chip.write(base + 5, 0);
        this.chip.write(base + 6, 0);
        const held = this.previousControl[voice] & ~CONTROL_GATE;
        this.chip.write(base + 4, held);
        this.previousControl[voice] = held;
        if (this.filtered[voice]) routing |= 1 << voice;
        continue;
      }

      if (note === null || isAyInstrument(note.instrument)) {
        // Clearing the gate leaves the rest of the control byte intact so the
        // release stage runs to completion.
        const held = this.previousControl[voice] & ~CONTROL_GATE;
        this.chip.write(base + 4, held);
        this.previousControl[voice] = held;
        if (this.filtered[voice]) routing |= 1 << voice;
        continue;
      }

      const instrument = note.instrument as SidInstrument;
      const pitch = effectivePitch(note, frameRate);
      const hertz = midiToFrequency(pitch);
      const raw = Math.round((hertz * 2 ** 24) / this.config.clockHz);

      if (raw > maxFrequency) {
        this.frameWarnings.push({
          kind: "pitch-out-of-range",
          voice,
          detail: `A SID tops out near ${Math.round(sidHighestPitch(this.config.clockHz))} Hz; this note is ${Math.round(hertz)} Hz.`,
        });
      }
      const frequency = Math.max(0, Math.min(maxFrequency, raw));
      this.chip.write(base, frequency & 0xff);
      this.chip.write(base + 1, (frequency >> 8) & 0xff);

      // A macro with no steps is no macro, as for the AY's noise: it reads 0
      // at every tick, and a pulse of width 0 never rises.
      const pulseWidth =
        instrument.pulseWidthMacro && instrument.pulseWidthMacro.steps.length > 0
          ? macroValueAt(instrument.pulseWidthMacro, note.tick, note.releaseTick)
          : instrument.pulseWidth;
      const clampedWidth = Math.max(0, Math.min(0xfff, Math.round(pulseWidth)));
      this.chip.write(base + 2, clampedWidth & 0xff);
      this.chip.write(base + 3, (clampedWidth >> 8) & 0x0f);

      const [attackDecay, sustainRelease] = envelopeRegisters(instrument, note);
      this.chip.write(base + 5, attackDecay);
      this.chip.write(base + 6, sustainRelease);

      let control = 0;
      if (instrument.waveform.triangle) control |= CONTROL_TRIANGLE;
      if (instrument.waveform.sawtooth) control |= CONTROL_SAWTOOTH;
      if (instrument.waveform.pulse) control |= CONTROL_PULSE;
      if (instrument.waveform.noise) control |= CONTROL_NOISE;
      if (instrument.ringMod) control |= CONTROL_RING;
      if (instrument.hardSync) control |= CONTROL_SYNC;
      if (gateIsUp(instrument, note)) control |= CONTROL_GATE;

      // An envelope starts again only on the gate's rise. A note taking over a
      // voice whose gate is still up - the next note of a run, a loop's next
      // pass - would write the gate up again, which is no rise, and play on
      // whatever level the last note had decayed to. So the gate is lowered
      // first, with nothing else changed.
      if (note.tick === 0 && this.previousControl[voice] & CONTROL_GATE) {
        this.chip.write(base + 4, control & ~CONTROL_GATE);
      }
      this.chip.write(base + 4, control);
      this.previousControl[voice] = control;

      this.filtered[voice] = instrument.routeThroughFilter;
      if (instrument.routeThroughFilter) routing |= 1 << voice;
    }

    this.chip.write(0x15, this.config.filter.cutoff & 0x07);
    this.chip.write(0x16, (this.config.filter.cutoff >> 3) & 0xff);
    this.chip.write(0x17, routing);

    let mode = this.config.volume & 0x0f;
    if (this.config.filter.lowpass) mode |= 0x10;
    if (this.config.filter.bandpass) mode |= 0x20;
    if (this.config.filter.highpass) mode |= 0x40;
    this.chip.write(0x18, mode);
  }
}
