import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import type { OutputProvider, PeripheralOutput } from "@/tools/ide/lib/types/peripheral-port";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";
import { EMULATOR_AUDIO_RATE, SampleClock } from "@/tools/ide/lib/core/emulator/audio/sample-clock";

/**
 * Simplified SID (Sound Interface Device) for the C64: three voices that
 * sound, each with the chip's four waveforms and its envelope, mixed at the
 * master volume.
 *
 * As the 6581's data sheet and the general description of the chip have it. A
 * voice is a 24-bit accumulator stepped by its frequency register on every
 * cycle. The sawtooth is the accumulator's top 12 bits; the triangle folds
 * them about the top bit; the pulse is full scale while they are at or above
 * the pulse width; noise is a 23-bit shift register, fed back from bits 22
 * and 17 and shifted as accumulator bit 19 rises. More than one waveform at
 * once is roughly their AND. The envelope climbs in the data sheet's attack
 * times and falls three times as slowly, slower still as it gets low.
 *
 * What it leaves out: the filter (a voice routed to it is heard unfiltered),
 * ring modulation and hard sync, the 6581's uneven volume steps, and the
 * envelope's timing quirks. Sound is made a sample at a time, not a cycle at
 * a time, so what a program reads at 1BH and 1CH is right to within a sample.
 * Nothing here is taken from another emulator's source.
 */

const GATE = 0x01;
const TEST = 0x08;
const TRIANGLE = 0x10;
const SAWTOOTH = 0x20;
const PULSE = 0x40;
const NOISE = 0x80;

const ACCUMULATOR = 0x1000000;
/** What the noise register holds at power on and while TEST holds a voice: not zero, which would never change. */
const NOISE_SEED = 0x7ffff8;

/** The data sheet's attack times in milliseconds, for rates 0 to 15. Decay and release take three times as long. */
const ATTACK_MS = [2, 8, 16, 24, 38, 56, 68, 80, 100, 250, 500, 800, 1000, 3000, 5000, 8000];
/** Cycles to one step of the envelope's 256 at each rate, at the 1 MHz the data sheet's times are given for. */
const CYCLES_PER_STEP = ATTACK_MS.map((ms) => (ms * 1000) / 256);

/** How many frames sound goes on being handed over after the last of it has died away. */
const QUIET_AFTER_FRAMES = 6;

/** A falling envelope slows as it gets low: this many times slower below each level. */
function fallDivisor(level: number): number {
  if (level > 93) return 1;
  if (level > 54) return 2;
  if (level > 26) return 4;
  if (level > 14) return 8;
  if (level > 6) return 16;
  return 30;
}

class Voice {
  accumulator = 0;
  noise = NOISE_SEED;
  /** 0 to 255. */
  envelope = 0;
  private stage: "attack" | "decay" | "release" = "release";

  /** The gate bit of the control register changed: on starts the attack from where the envelope is, off the release. */
  gate(on: boolean): void {
    this.stage = on ? "attack" : "release";
  }

  /** One sample's worth of the machine's clock. `registers` are this voice's seven. */
  step(registers: Uint8Array, base: number, cycles: number): void {
    const control = registers[base + 4]!;
    if (control & TEST) {
      // TEST holds the oscillator at nothing and reloads the noise register.
      this.accumulator = 0;
      this.noise = NOISE_SEED;
    } else {
      const frequency = registers[base]! | (registers[base + 1]! << 8);
      const before = this.accumulator;
      const after = before + frequency * cycles;
      // The noise register shifts each time accumulator bit 19 rises.
      for (let shifts = Math.floor((after - 0x80000) / 0x100000) - Math.floor((before - 0x80000) / 0x100000); shifts > 0; shifts--) {
        this.noise = ((this.noise << 1) | (((this.noise >> 22) ^ (this.noise >> 17)) & 1)) & 0x7fffff;
      }
      this.accumulator = after % ACCUMULATOR;
    }

    const attackDecay = registers[base + 5]!;
    const sustainRelease = registers[base + 6]!;
    const steps = (rate: number) => cycles / CYCLES_PER_STEP[rate]!;
    if (this.stage === "attack") {
      this.envelope += steps(attackDecay >> 4);
      if (this.envelope >= 255) {
        this.envelope = 255;
        this.stage = "decay";
      }
    } else {
      const floor = this.stage === "decay" ? (sustainRelease >> 4) * 17 : 0;
      const rate = this.stage === "decay" ? attackDecay & 0x0f : sustainRelease & 0x0f;
      if (this.envelope > floor) this.envelope = Math.max(floor, this.envelope - steps(rate) / fallDivisor(this.envelope));
    }
  }

  /** The waveform's 12 bits, 0 to 4095. Null with no waveform selected: the voice then adds nothing. */
  waveform(registers: Uint8Array, base: number): number | null {
    const control = registers[base + 4]!;
    const top12 = Math.floor(this.accumulator) >> 12;
    let out: number | null = null;
    const and = (value: number) => {
      out = out === null ? value : out & value;
    };
    if (control & SAWTOOTH) and(top12);
    if (control & TRIANGLE) and(((top12 & 0x800 ? ~top12 : top12) << 1) & 0xfff);
    if (control & PULSE) and(top12 >= (registers[base + 2]! | ((registers[base + 3]! & 0x0f) << 8)) ? 0xfff : 0);
    if (control & NOISE) {
      const n = this.noise;
      // Eight of the register's bits, spread into the top of the word.
      and(((n >> 11) & 0x800) | ((n >> 10) & 0x400) | ((n >> 7) & 0x200) | ((n >> 5) & 0x100) | ((n >> 4) & 0x080) | ((n >> 1) & 0x040) | ((n << 1) & 0x020) | ((n << 2) & 0x010));
    }
    return out;
  }
}

export class SIDSimple implements BusComponent, OutputProvider {
  readonly id: string;
  readonly type = "sid-simple";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;

  private registers = new Uint8Array(0x20);
  private voices = [new Voice(), new Voice(), new Voice()];

  private readonly clock: SampleClock;
  /** Cycles of the machine's clock to a sample. */
  private readonly cyclesPerSample: number;
  /** Cycles gone by that no sound has been made for yet. */
  private pending = 0;
  /** The sound made since the last frame was handed over. */
  private made: number[] = [];
  /** Frames since anything was to be heard. Past a few, nothing is handed over. */
  private quietFrames = QUIET_AFTER_FRAMES + 1;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config, { size: 0x400 });
    this.start = range.start;
    this.size = range.size;
    // The C64 here is the NTSC one.
    const clockHz = (config.clockHz as number) ?? 1022727;
    this.clock = new SampleClock(clockHz);
    this.cyclesPerSample = clockHz / EMULATOR_AUDIO_RATE;
  }

  read(address: number): number | undefined {
    // 29 registers behind 5 address lines: they repeat every 32 bytes through $D400-$D7FF.
    const offset = (address - this.start) & 0x1f;
    if (address < this.start || address >= this.start + this.size) return undefined;

    // The registers are write-only, but for the paddles (19H, 1AH: none here) and the
    // third voice's oscillator and envelope, which programs read for random numbers and for effects.
    switch (offset) {
      case 0x1b:
        this.catchUp();
        return (this.voices[2]!.waveform(this.registers, 14) ?? 0) >> 4;
      case 0x1c:
        this.catchUp();
        return Math.floor(this.voices[2]!.envelope);
      default:
        return 0;
    }
  }

  write(address: number, value: number): boolean {
    const offset = (address - this.start) & 0x1f;
    if (address < this.start || address >= this.start + this.size) return false;
    // What was set before sounds until now; the new value from here on.
    this.catchUp();
    const before = this.registers[offset]!;
    this.registers[offset] = value;
    // A voice's control register is the fifth of its seven.
    if (offset < 21 && offset % 7 === 4 && ((before ^ value) & GATE)) this.voices[(offset - 4) / 7]!.gate((value & GATE) !== 0);
    return true;
  }

  tick(cycles: number): void {
    this.pending += cycles;
  }

  reset(): void {
    this.registers.fill(0);
    this.voices = [new Voice(), new Voice(), new Voice()];
    this.pending = 0;
    this.made = [];
    this.quietFrames = QUIET_AFTER_FRAMES + 1;
    this.clock.restart();
  }

  getState(): Record<string, unknown> {
    return {
      voice1: { freq: this.registers[0] | (this.registers[1] << 8), waveform: this.registers[4] },
      voice2: { freq: this.registers[7] | (this.registers[8] << 8), waveform: this.registers[11] },
      voice3: { freq: this.registers[14] | (this.registers[15] << 8), waveform: this.registers[18] },
      volume: this.registers[0x18] & 0x0f,
    };
  }

  /** This frame's sound; the worker drains every OutputProvider once per frame. Nothing while there is nothing to hear. */
  drainPeripheralOutput(): PeripheralOutput | null {
    this.catchUp();
    const samples = Float32Array.from(this.made);
    this.made = [];
    if (this.audible()) this.quietFrames = 0;
    else if (this.quietFrames <= QUIET_AFTER_FRAMES) this.quietFrames++;
    if (this.quietFrames > QUIET_AFTER_FRAMES || samples.length === 0) return null;
    // One output, on both sides.
    return { kind: "audio", sampleRate: EMULATOR_AUDIO_RATE, left: samples, right: samples };
  }

  /** Whether the third voice is disconnected from the output: bit 7 of the volume register. */
  private get thirdVoiceOff(): boolean {
    return (this.registers[0x18]! & 0x80) !== 0;
  }

  private audible(): boolean {
    return (this.registers[0x18]! & 0x0f) > 0 && this.voices.some((voice, n) => voice.envelope > 0 && !(n === 2 && this.thirdVoiceOff));
  }

  /** Make the sound of the cycles gone by, with the registers as they have stood. */
  private catchUp(): void {
    const count = this.clock.count(this.pending);
    this.pending = 0;
    const volume = (this.registers[0x18]! & 0x0f) / 15;
    for (let n = 0; n < count; n++) {
      let mix = 0;
      this.voices.forEach((voice, v) => {
        voice.step(this.registers, v * 7, this.cyclesPerSample);
        const wave = voice.waveform(this.registers, v * 7);
        if (wave !== null && !(v === 2 && this.thirdVoiceOff)) mix += ((wave - 2048) / 2048) * (voice.envelope / 255);
      });
      // A third of full scale a voice, so that three at once are within it.
      this.made.push((mix * volume) / 3);
    }
  }
}
