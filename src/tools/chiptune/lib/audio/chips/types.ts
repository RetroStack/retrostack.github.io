/**
 * The interface every sound chip implements.
 *
 * Chips are driven by **register writes**, not by note events. That is how the
 * hardware works, and it is what makes VGM export nearly free — a VGM file is a
 * log of register writes with waits between them, so the same stream that drives
 * the emulation can be written straight out.
 *
 * A chip runs at its own internal rate, well above audio rate, and the caller
 * decimates. `VOICE_COUNT` voices are exposed separately rather than pre-mixed,
 * because panning happens at the mix bus.
 */

/** Channel outputs, one per voice, in [0, 1]. Both chips' DACs are unipolar. */
export type VoiceLevels = Float32Array;

export interface ChipCore {
  /** Internal tick rate in Hz. The decimator is built against this. */
  readonly internalRate: number;

  /** Number of independent voices. Three on both chips modelled here. */
  readonly voiceCount: number;

  /** Return every register to power-on state. */
  reset(): void;

  /** Write a register. Out-of-range registers are ignored, as on hardware. */
  write(register: number, value: number): void;

  /** Read a register back. Needed by the SID's oscillator/envelope read ports. */
  read(register: number): number;

  /**
   * Advance one internal tick, writing each voice's output level into `out`.
   *
   * `out` must have at least `voiceCount` entries and is overwritten.
   */
  tick(out: VoiceLevels): void;
}

/** Clamp a register write to a byte, matching an 8-bit data bus. */
export function toByte(value: number): number {
  return value & 0xff;
}
