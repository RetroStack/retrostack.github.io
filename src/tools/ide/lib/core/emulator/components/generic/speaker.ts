import type { Bus, BusComponent } from "@/tools/ide/lib/types/emulator";
import type { OutputProvider, PeripheralOutput } from "@/tools/ide/lib/types/peripheral-port";
import { EMULATOR_AUDIO_RATE, SampleClock } from "@/tools/ide/lib/core/emulator/audio/sample-clock";

/** How far the cone swings either way, of full scale: a beeper beside a machine's other sound, not over it. */
const LEVEL = 0.25;
/**
 * How much of the cone's place carries from one sample to the next while its
 * line is held. A speaker sounds as its cone moves, and a level that is held
 * is soon no sound at all: without this a tone that ends with the line high
 * would end in a click, when the sound stops being handed over.
 */
const SETTLE = 0.998;
/** How many frames the sound goes on after the line last moved: by then it has settled to nothing. */
const QUIET_AFTER_FRAMES = 6;

/** A chip with a port C that something can be wired to a line of: the 8255. */
interface PortCSource {
  onWritePortC(listener: (value: number) => void): void;
  portCPins(): number;
}

const isPortCSource = (component: unknown): component is PortCSource =>
  typeof component === "object" &&
  component !== null &&
  typeof (component as PortCSource).onWritePortC === "function" &&
  typeof (component as PortCSource).portCPins === "function";

/**
 * A speaker driven by one line of a port: the program makes the wave, by
 * moving the line.
 * Used by: MPF-1
 *
 * `source` names the chip and `bit` the line of its port C. On the MPF-1
 * that is bit 7 of the 8255's: its monitor's TONE routine writes port 02H and
 * toggles the bit with XOR 80H (the reconstructed monitor listing at
 * electrickery.nl). The cassette output is the same line, so a save is heard,
 * as it is on the board.
 *
 * Each frame the worker is handed the sound the line made: where the cone
 * stood, sample by sample. Nothing is handed over while the line is at rest.
 */
export class Speaker implements BusComponent, OutputProvider {
  readonly id: string;
  readonly type = "speaker";
  readonly category = "other" as const;

  private readonly source: string | null;
  private readonly bit: number;
  private readonly clock: SampleClock;
  /** The line as the chip it is wired to has it; null until it is wired. */
  private line: (() => boolean) | null = null;

  private state = false;
  private toggleCount = 0;
  /** Whether sound is being handed over: from the line moving until it has been at rest for a while. */
  private sounding = false;
  /** Ticks of the machine's clock since the last frame was handed over. */
  private elapsed = 0;
  /** The line as the frame began, and each change since with when it came. */
  private stateAtStart = false;
  private changes: { at: number; on: boolean }[] = [];
  private quietFrames = 0;
  /** The last level given to the cone, and where that left it. */
  private levelBefore = 0;
  private cone = 0;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.source = typeof config.source === "string" ? config.source : null;
    this.bit = (config.bit as number) ?? 7;
    this.clock = new SampleClock((config.clockHz as number) ?? 1780000);
  }

  /** Wire the speaker to its line, once the chip can be found by its id. */
  attach(bus: Bus): void {
    const chip = this.source ? bus.getComponent(this.source) : undefined;
    if (!isPortCSource(chip)) return;
    this.line = () => (chip.portCPins() & (1 << this.bit)) !== 0;
    chip.onWritePortC(() => this.setState(this.line!()));
    // As the line stands: that is where the cone rests, and no sound.
    this.state = this.line();
  }

  tick(tStates: number): void {
    if (this.sounding) this.elapsed += tStates;
  }

  reset(): void {
    this.state = this.line ? this.line() : false;
    this.toggleCount = 0;
    this.sounding = false;
    this.elapsed = 0;
    this.changes = [];
    this.quietFrames = 0;
    this.cone = 0;
  }

  getState(): Record<string, unknown> {
    return {
      state: this.state,
      toggleCount: this.toggleCount,
      sounding: this.sounding,
    };
  }

  /** Move the line to the other level. */
  toggle(): void {
    this.setState(!this.state);
  }

  /** Put the line at a level. One it is already at moves nothing. */
  setState(on: boolean): void {
    if (on === this.state) return;
    if (!this.sounding) {
      // Sound begins here, with the cone at rest where the line held it: the time it was at rest is not played.
      this.sounding = true;
      this.elapsed = 0;
      this.clock.restart();
      this.stateAtStart = this.state;
      this.levelBefore = this.state ? LEVEL : -LEVEL;
      this.cone = 0;
    }
    this.state = on;
    this.toggleCount++;
    this.changes.push({ at: this.elapsed, on });
    this.quietFrames = 0;
  }

  isOn(): boolean {
    return this.state;
  }

  /** This frame's sound; the worker drains every OutputProvider once per frame. */
  drainPeripheralOutput(): PeripheralOutput | null {
    if (!this.sounding) return null;
    const at = this.clock.advance(this.elapsed);
    const left = new Float32Array(at.length);
    // Each sample is where the line stood when the sample began, with what a held level loses.
    let on = this.stateAtStart;
    let next = 0;
    for (let n = 0; n < at.length; n++) {
      while (next < this.changes.length && this.changes[next]!.at <= at[n]!) on = this.changes[next++]!.on;
      const level = on ? LEVEL : -LEVEL;
      this.cone = level - this.levelBefore + SETTLE * this.cone;
      this.levelBefore = level;
      left[n] = this.cone;
    }

    if (this.changes.length === 0 && ++this.quietFrames > QUIET_AFTER_FRAMES) this.sounding = false;
    this.stateAtStart = this.state;
    this.changes = [];
    this.elapsed = 0;
    // One cone, on both sides: a buffer each, so that either can be handed on by itself.
    return at.length > 0 ? { kind: "audio", sampleRate: EMULATOR_AUDIO_RATE, left, right: left.slice() } : null;
  }
}
