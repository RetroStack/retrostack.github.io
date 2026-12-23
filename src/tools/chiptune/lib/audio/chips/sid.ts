/**
 * MOS 6581/8580 (SID) — the complete chip.
 *
 * Assembles three oscillator/envelope pairs, the shared filter, and the output
 * stage. Runs at the full ø2 clock, which is what makes the oscillators' edges
 * land where the hardware puts them; the decimator does the band-limiting.
 *
 * ## Register map
 *
 * Voices occupy seven registers each from `$00`: frequency low and high, pulse
 * width low and high, control, attack/decay and sustain/release. Then the chip
 * globals: `$15`/`$16` cutoff, `$17` resonance and filter routing, `$18` mode
 * and master volume. `$1B` and `$1C` read back voice 3's oscillator and envelope,
 * which drivers use as a random source and for envelope-following effects.
 *
 * ## Output stage
 *
 * The waveform output is unipolar 0..4095, so it is centred before the envelope
 * scales it. Voices route either through the filter or straight to the output,
 * selected per voice by `$17`, and voice 3 can be disconnected entirely by bit 7
 * of `$18` — the standard way to use it as a modulation source without hearing it.
 *
 * The 6581's master volume path is nonlinear: an R-2R ladder whose arms do not
 * match, which both colours the timbre and carries the DC offset that made 4-bit
 * sample playback possible at all. Modelled with a stated resistor mismatch. The
 * 8580 redesigned this to be linear, and is modelled as such.
 */

import type { SidConfig, SidFilterConfig, SidModel } from "@/tools/chiptune/lib/types";
import type { ChipCore, VoiceLevels } from "@/tools/chiptune/lib/audio/chips/types";
import { toByte } from "@/tools/chiptune/lib/audio/chips/types";
import { CONTROL_GATE, ringSourceIndex, SidOscillator, WAVEFORM_MAX } from "@/tools/chiptune/lib/audio/chips/sidOscillator";
import { SidEnvelope } from "@/tools/chiptune/lib/audio/chips/sidEnvelope";
import { SidFilter } from "@/tools/chiptune/lib/audio/chips/sidFilter";

export const SID_REGISTER_COUNT = 0x20;
export const SID_VOICE_COUNT = 3;

/** Common master clocks. */
export const SID_CLOCKS = {
  /** PAL C64. */
  pal: 985248,
  /** NTSC C64. */
  ntsc: 1022727,
} as const;

/** Registers per voice. */
const VOICE_STRIDE = 7;

/** Global register indices. */
const REG_FC_LO = 0x15;
const REG_FC_HI = 0x16;
const REG_RES_FILT = 0x17;
const REG_MODE_VOL = 0x18;
const REG_OSC3 = 0x1b;
const REG_ENV3 = 0x1c;

/**
 * Ratio of the R-2R ladder's arms on a 6581.
 *
 * A perfect ladder would be exactly 2. The 6581's is not, and the resulting
 * bowed transfer curve is audible as timbre rather than merely as level.
 */
const SID6581_LADDER_RATIO = 2.2;

/**
 * Build the master volume transfer curve for a model.
 *
 * The 8580 is linear. The 6581 is evaluated as an R-2R ladder with mismatched
 * arms, normalised so full volume still reaches unity.
 */
export function buildVolumeCurve(model: SidModel): Float64Array {
  const curve = new Float64Array(16);
  for (let level = 0; level < 16; level++) {
    if (model === "8580") {
      curve[level] = level / 15;
      continue;
    }
    // Weighted sum of the nibble's bits down a ladder whose ratio is not 2.
    let value = 0;
    let weight = 1;
    for (let bit = 3; bit >= 0; bit--) {
      if ((level >> bit) & 1) value += weight;
      weight /= SID6581_LADDER_RATIO;
    }
    curve[level] = value;
  }
  const top = curve[15];
  if (top > 0) {
    for (let level = 0; level < 16; level++) curve[level] /= top;
  }
  return curve;
}

export class SidChip implements ChipCore {
  readonly internalRate: number;
  readonly voiceCount = SID_VOICE_COUNT;

  private readonly registers = new Uint8Array(SID_REGISTER_COUNT);
  private readonly oscillators: SidOscillator[] = [];
  private readonly envelopes: SidEnvelope[] = [];
  private readonly filter: SidFilter;
  private volumeCurve: Float64Array;
  private model: SidModel;
  private filterConfig: SidFilterConfig = {
    cutoff: 0,
    resonance: 0,
    lowpass: false,
    bandpass: false,
    highpass: false,
  };

  constructor(config: SidConfig) {
    this.internalRate = config.clockHz;
    this.model = config.model;
    this.volumeCurve = buildVolumeCurve(config.model);
    this.filter = new SidFilter(config.clockHz, config.filterCharacter);

    for (let voice = 0; voice < SID_VOICE_COUNT; voice++) {
      this.oscillators.push(new SidOscillator());
      this.envelopes.push(new SidEnvelope());
    }
    this.reset();
  }

  reset(): void {
    this.registers.fill(0);
    for (const oscillator of this.oscillators) oscillator.reset();
    for (const envelope of this.envelopes) envelope.reset();
    this.filter.reset();
    this.refreshFilterConfig();
  }

  /** Switch model at runtime; the volume curve and filter character follow. */
  setModel(model: SidModel, filterCharacter: SidConfig["filterCharacter"]): void {
    this.model = model;
    this.volumeCurve = buildVolumeCurve(model);
    this.filter.setCharacter(filterCharacter);
  }

  private refreshFilterConfig(): void {
    const mode = this.registers[REG_MODE_VOL];
    this.filterConfig = {
      cutoff: ((this.registers[REG_FC_HI] << 3) | (this.registers[REG_FC_LO] & 0x07)) & 0x7ff,
      resonance: (this.registers[REG_RES_FILT] >> 4) & 0x0f,
      lowpass: (mode & 0x10) !== 0,
      bandpass: (mode & 0x20) !== 0,
      highpass: (mode & 0x40) !== 0,
    };
  }

  write(register: number, value: number): void {
    if (register < 0 || register >= SID_REGISTER_COUNT) return;
    const byte = toByte(value);
    this.registers[register] = byte;

    const voice = Math.floor(register / VOICE_STRIDE);
    const offset = register % VOICE_STRIDE;

    if (voice < SID_VOICE_COUNT) {
      const oscillator = this.oscillators[voice];
      const envelope = this.envelopes[voice];
      switch (offset) {
        case 0:
        case 1:
          oscillator.frequency =
            (this.registers[voice * VOICE_STRIDE + 1] << 8) | this.registers[voice * VOICE_STRIDE];
          return;
        case 2:
        case 3:
          oscillator.pulseWidth =
            (((this.registers[voice * VOICE_STRIDE + 3] & 0x0f) << 8) |
              this.registers[voice * VOICE_STRIDE + 2]) &
            WAVEFORM_MAX;
          return;
        case 4:
          oscillator.control = byte;
          envelope.setGate((byte & CONTROL_GATE) !== 0);
          return;
        case 5:
          envelope.attack = (byte >> 4) & 0x0f;
          envelope.decay = byte & 0x0f;
          // A rate change mid-envelope can strand the free-running counter.
          envelope.noteRateChange();
          return;
        case 6:
          envelope.sustain = (byte >> 4) & 0x0f;
          envelope.release = byte & 0x0f;
          envelope.noteRateChange();
          return;
      }
      return;
    }

    if (register >= REG_FC_LO && register <= REG_MODE_VOL) {
      this.refreshFilterConfig();
    }
  }

  /**
   * Put a voice's envelope where a note has brought it, with the rates now in
   * its registers. See `SidEnvelope.fastForward`.
   */
  fastForwardEnvelope(voice: number, heldCycles: number, releasedCycles: number | null): void {
    this.envelopes[voice]?.fastForward(heldCycles, releasedCycles);
  }

  read(register: number): number {
    if (register < 0 || register >= SID_REGISTER_COUNT) return 0;
    // Voice 3's oscillator and envelope read back; drivers use the oscillator as
    // a random source and the envelope to follow a note's shape.
    if (register === REG_OSC3) {
      const source = this.oscillators[ringSourceIndex(2)];
      return (this.oscillators[2].output(source.accumulator & 0x800000) >> 4) & 0xff;
    }
    if (register === REG_ENV3) {
      return this.envelopes[2].output;
    }
    return this.registers[register];
  }

  /** Signed voice output before filtering, in roughly [-1, 1]. */
  private voiceOutput(voice: number): number {
    const source = this.oscillators[ringSourceIndex(voice)];
    const waveform = this.oscillators[voice].output(source.accumulator & 0x800000);
    // The waveform is unipolar; centre it before the envelope scales it.
    const centred = (waveform - (WAVEFORM_MAX + 1) / 2) / ((WAVEFORM_MAX + 1) / 2);
    return centred * (this.envelopes[voice].output / 255);
  }

  tick(out: VoiceLevels): void {
    // Sync and ring modulation read the previous voice's state, so every
    // oscillator's wrap flag has to be sampled before any of them advances.
    const wrapped = [
      this.oscillators[0].wrapped,
      this.oscillators[1].wrapped,
      this.oscillators[2].wrapped,
    ];

    for (let voice = 0; voice < SID_VOICE_COUNT; voice++) {
      this.oscillators[voice].clock(wrapped[ringSourceIndex(voice)]);
      this.envelopes[voice].clock();
    }

    const routing = this.registers[REG_RES_FILT];
    const mode = this.registers[REG_MODE_VOL];
    const voice3Off = (mode & 0x80) !== 0;
    const volume = this.volumeCurve[mode & 0x0f];

    let filtered = 0;
    for (let voice = 0; voice < SID_VOICE_COUNT; voice++) {
      // Voice 3 disconnected is how a driver uses it purely as a modulator.
      if (voice === 2 && voice3Off) {
        out[voice] = 0;
        continue;
      }

      const raw = this.voiceOutput(voice);
      if ((routing >> voice) & 1) {
        filtered += raw;
        out[voice] = 0;
      } else {
        out[voice] = raw * volume;
      }
    }

    if (filtered !== 0 || this.filterConfig.lowpass || this.filterConfig.bandpass || this.filterConfig.highpass) {
      const filterOut = this.filter.process(filtered, this.filterConfig) * volume;
      // The filter is chip-wide, so its output is attributed to the voices that
      // fed it — split evenly, which keeps the stereo matrix meaningful.
      let routed = 0;
      for (let voice = 0; voice < SID_VOICE_COUNT; voice++) {
        if ((routing >> voice) & 1 && !(voice === 2 && voice3Off)) routed++;
      }
      if (routed > 0) {
        const share = filterOut / routed;
        for (let voice = 0; voice < SID_VOICE_COUNT; voice++) {
          if ((routing >> voice) & 1 && !(voice === 2 && voice3Off)) out[voice] = share;
        }
      }
    }
  }
}
