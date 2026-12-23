/**
 * AY-3-8910 (General Instrument) and YM2149 (Yamaha) emulation.
 *
 * The PSG behind the ZX Spectrum 128, Amstrad CPC, MSX and Atari ST. Three
 * square-wave tone generators, one noise generator and one envelope generator —
 * and the fact that there is only *one* noise generator and *one* envelope
 * generator, shared by all three channels, is why chip-wide settings live on the
 * track rather than on each note.
 *
 * Timing, all derived from the datasheet's stated relationships:
 *
 * - Internal clock is the master clock divided by 8.
 * - A tone counter toggles its output when it reaches the 12-bit period, so the
 *   square wave runs at `clock / (16 * period)`.
 * - The noise LFSR shifts every second time its counter reaches the 5-bit
 *   period, giving `clock / (16 * period)`.
 * - The envelope advances one of 32 steps every `period` internal ticks, so a
 *   full cycle takes `clock / (256 * period)`.
 *
 * The DAC is **unipolar**: a channel's output swings between zero and its level,
 * never negative. The DC blocker in the mix bus is what removes the resulting
 * offset, exactly as the output capacitor does on a real board.
 *
 * Volume tables are derived from the datasheet's stated logarithmic law of
 * roughly 1.5 dB per step rather than transcribed from another emulator. Real
 * chips deviate from that law at the very bottom of the range; sampling a
 * physical part is on the follow-ups ledger.
 */

import type { AyConfig, AyVariant } from "@/tools/chiptune/lib/types";
import type { ChipCore, VoiceLevels } from "@/tools/chiptune/lib/audio/chips/types";
import { toByte } from "@/tools/chiptune/lib/audio/chips/types";

/** The chip divides its master clock by 8 to drive every internal counter. */
export const AY_CLOCK_DIVIDER = 8;

/** Register indices. 14 and 15 are the I/O ports and carry no audio. */
export const AY_REGISTER_COUNT = 16;

/** The envelope generator runs on 32 steps internally on both variants. */
const ENVELOPE_STEPS = 32;

/** Common master clocks, by machine. */
export const AY_CLOCKS = {
  /** ZX Spectrum 128, +2, +3. */
  zxSpectrum: 1773400,
  /** Amstrad CPC. */
  amstradCpc: 1000000,
  /** MSX. */
  msx: 1789773,
  /** Atari ST. */
  atariSt: 2000000,
} as const;

/**
 * Build a logarithmic volume table.
 *
 * The datasheet specifies the amplitude control as logarithmic at approximately
 * 1.5 dB per step over 16 steps. The YM2149 spreads the same range over 32
 * steps, so its step is half as large.
 *
 * Level 0 is true silence rather than the bottom of the curve, which is what the
 * hardware does — the DAC is switched off, not merely turned down.
 */
export function buildVolumeTable(steps: number, dbPerStep: number): Float64Array {
  const table = new Float64Array(steps);
  const top = steps - 1;
  for (let level = 1; level < steps; level++) {
    table[level] = 10 ** (((level - top) * dbPerStep) / 20);
  }
  return table;
}

/** 16 levels, ~1.5 dB apart. */
export const AY_VOLUME_TABLE = buildVolumeTable(16, 1.5);

/** 32 levels over the same range, so ~0.75 dB apart. */
export const YM_VOLUME_TABLE = buildVolumeTable(32, 0.75);

export function volumeTableFor(variant: AyVariant): Float64Array {
  return variant === "ym2149" ? YM_VOLUME_TABLE : AY_VOLUME_TABLE;
}

interface EnvelopeShapeFlags {
  attacking: boolean;
  alternate: boolean;
  hold: boolean;
}

/**
 * Decode an envelope shape register into its behaviour.
 *
 * When CONT is clear the envelope runs one ramp and stops, which the hardware
 * achieves by behaving as though ALT equalled ATT and HOLD were set. Applying
 * that substitution here collapses all sixteen shapes into one ramp engine.
 */
export function decodeEnvelopeShape(shape: number): EnvelopeShapeFlags {
  const value = shape & 0x0f;
  const cont = (value & 0x08) !== 0;
  const attacking = (value & 0x04) !== 0;

  if (!cont) {
    return { attacking, alternate: attacking, hold: true };
  }
  return { attacking, alternate: (value & 0x02) !== 0, hold: (value & 0x01) !== 0 };
}

/**
 * Whether an envelope shape runs out by itself: its ramps done, held at silence.
 *
 * The others repeat for ever or end held at full level, and a voice on one of
 * those sounds until something takes it off the envelope.
 */
export function envelopeEndsSilent(shape: number): boolean {
  const flags = decodeEnvelopeShape(shape);
  return flags.hold && flags.attacking === flags.alternate;
}

export class AyChip implements ChipCore {
  readonly internalRate: number;
  readonly voiceCount = 3;

  private readonly registers = new Uint8Array(AY_REGISTER_COUNT);
  private readonly volumeTable: Float64Array;
  private readonly envelopeShift: number;

  // Tone generators.
  private readonly toneCounter = new Int32Array(3);
  private readonly toneState = new Uint8Array(3);

  // Noise generator.
  private noiseCounter = 0;
  private noisePrescaler = 0;
  private noiseLfsr = 1;

  // Envelope generator.
  private envelopeCounter = 0;
  private envelopeStep = 0;
  private envelopeAttacking = false;
  private envelopeAlternate = false;
  private envelopeHold = false;
  private envelopeHolding = false;

  constructor(config: AyConfig) {
    this.internalRate = config.clockHz / AY_CLOCK_DIVIDER;
    this.volumeTable = volumeTableFor(config.variant);
    // The AY exposes 16 of the envelope's 32 steps; the YM2149 exposes all 32.
    this.envelopeShift = config.variant === "ym2149" ? 0 : 1;
    this.reset();
  }

  reset(): void {
    this.registers.fill(0);
    // All channels muted at power-on: R7 bits are active-low enables.
    this.registers[7] = 0xff;
    this.toneCounter.fill(0);
    this.toneState.fill(0);
    this.noiseCounter = 0;
    this.noisePrescaler = 0;
    // A zero LFSR would lock up, so it seeds non-zero as the hardware does.
    this.noiseLfsr = 1;
    this.envelopeCounter = 0;
    this.envelopeStep = 0;
    this.envelopeHolding = false;
    this.applyEnvelopeShape(0);
  }

  write(register: number, value: number): void {
    if (register < 0 || register >= AY_REGISTER_COUNT) return;
    const byte = toByte(value);
    this.registers[register] = byte;

    // Writing the shape register restarts the envelope, even with the same value.
    // Re-triggering by rewriting R13 is how a hardware envelope is used per note.
    if (register === 13) {
      this.applyEnvelopeShape(byte);
    }
  }

  read(register: number): number {
    if (register < 0 || register >= AY_REGISTER_COUNT) return 0;
    return this.registers[register];
  }

  private applyEnvelopeShape(shape: number): void {
    const flags = decodeEnvelopeShape(shape);
    this.envelopeAttacking = flags.attacking;
    this.envelopeAlternate = flags.alternate;
    this.envelopeHold = flags.hold;
    this.envelopeStep = 0;
    this.envelopeCounter = 0;
    this.envelopeHolding = false;
  }

  /** 12-bit tone period for a channel. Period 0 behaves as 1, as on hardware. */
  private tonePeriod(channel: number): number {
    const fine = this.registers[channel * 2];
    const coarse = this.registers[channel * 2 + 1] & 0x0f;
    return ((coarse << 8) | fine) || 1;
  }

  private noisePeriod(): number {
    return (this.registers[6] & 0x1f) || 1;
  }

  private envelopePeriod(): number {
    return ((this.registers[12] << 8) | this.registers[11]) || 1;
  }

  /**
   * Table index for a 4-bit fixed amplitude.
   *
   * The YM2149's 32 steps subdivide the AY's 16, so AY level `n` is the same
   * amplitude as YM level `2n + 1` — not `2n`, which would sit half a step low
   * and leave level 15 short of full scale.
   *
   * Level 0 is the exception on both: it is off, the table's first entry.
   * Lifted like the others it read the YM table's second entry, 22.5 dB under
   * full scale, so an idle channel held a steady level and a volume macro
   * that had decayed to 0 was still heard.
   */
  private fixedLevelIndex(level: number): number {
    if (level === 0) return 0;
    return this.envelopeShift === 0 ? level * 2 + 1 : level;
  }

  /** Current envelope amplitude, already reduced to the variant's resolution. */
  envelopeLevel(): number {
    const level = this.envelopeAttacking ? this.envelopeStep : ENVELOPE_STEPS - 1 - this.envelopeStep;
    return level >> this.envelopeShift;
  }

  private advanceEnvelope(): void {
    this.envelopeCounter++;
    if (this.envelopeCounter < this.envelopePeriod()) return;
    this.envelopeCounter = 0;
    if (this.envelopeHolding) return;

    this.envelopeStep++;
    if (this.envelopeStep < ENVELOPE_STEPS) return;

    if (this.envelopeHold) {
      this.envelopeHolding = true;
      if (this.envelopeAlternate) this.envelopeAttacking = !this.envelopeAttacking;
      // Park on the last step so the held level is the end of the ramp:
      // full scale when attacking, silence when decaying.
      this.envelopeStep = ENVELOPE_STEPS - 1;
      return;
    }

    this.envelopeStep = 0;
    if (this.envelopeAlternate) this.envelopeAttacking = !this.envelopeAttacking;
  }

  private advanceNoise(): void {
    this.noiseCounter++;
    if (this.noiseCounter < this.noisePeriod()) return;
    this.noiseCounter = 0;

    // The counter reaching its period only toggles a prescaler; the shift
    // happens every second time, which halves the rate to clock / (16 * period).
    this.noisePrescaler ^= 1;
    if (this.noisePrescaler !== 0) return;

    // 17-bit LFSR, taps at bits 0 and 3, shifting right.
    const feedback = (this.noiseLfsr ^ (this.noiseLfsr >> 3)) & 1;
    this.noiseLfsr = (this.noiseLfsr >> 1) | (feedback << 16);
  }

  private advanceTone(channel: number): void {
    this.toneCounter[channel]++;
    if (this.toneCounter[channel] < this.tonePeriod(channel)) return;
    this.toneCounter[channel] = 0;
    this.toneState[channel] ^= 1;
  }

  tick(out: VoiceLevels): void {
    for (let channel = 0; channel < 3; channel++) {
      this.advanceTone(channel);
    }
    this.advanceNoise();
    this.advanceEnvelope();

    const mixer = this.registers[7];
    const noiseBit = this.noiseLfsr & 1;

    for (let channel = 0; channel < 3; channel++) {
      // R7 bits are active-low enables: a set bit disables that source. A channel
      // with both disabled sits at its level as DC, which is how the AY plays samples.
      const toneDisabled = (mixer >> channel) & 1;
      const noiseDisabled = (mixer >> (channel + 3)) & 1;
      const gate = (this.toneState[channel] | toneDisabled) & (noiseBit | noiseDisabled);

      if (gate === 0) {
        out[channel] = 0;
        continue;
      }

      const amplitude = this.registers[8 + channel];
      // The envelope level already matches the variant's table size; a fixed
      // level is always 4-bit and has to be lifted onto the YM2149's finer scale.
      const index =
        (amplitude & 0x10) !== 0 ? this.envelopeLevel() : this.fixedLevelIndex(amplitude & 0x0f);
      out[channel] = this.volumeTable[Math.min(index, this.volumeTable.length - 1)];
    }
  }
}

/**
 * Channel-to-output weights for the classic AY stereo modes.
 *
 * Returns `[leftA, rightA, leftB, rightB, leftC, rightC]`. ABC puts A hard left
 * and C hard right with B centred, which is the ZX Spectrum 128 convention; ACB
 * swaps the outer pair, which is the Amstrad one.
 */
export function ayStereoMatrix(mode: AyConfig["stereoMode"]): Float64Array {
  const centre = Math.SQRT1_2;
  switch (mode) {
    case "abc":
      return Float64Array.from([1, 0, centre, centre, 0, 1]);
    case "acb":
      return Float64Array.from([1, 0, 0, 1, centre, centre]);
    default:
      return Float64Array.from([centre, centre, centre, centre, centre, centre]);
  }
}
