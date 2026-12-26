import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import type {
  PeripheralPort,
  AnyPortHandler,
  AudioPortHandler,
  PortProvider,
  OutputProvider,
  PeripheralOutput,
} from "@/tools/ide/lib/types/peripheral-port";
import { EMULATOR_AUDIO_RATE, SampleClock } from "@/tools/ide/lib/core/emulator/audio/sample-clock";

/** How many frames the output goes on after the last write: the level is held, and soon there is nothing to hear. */
const QUIET_AFTER_FRAMES = 6;

/**
 * Orchestra-85 Sound Generator.
 *
 * Two 8-bit DACs for the TRS-80 Model I, one a channel: what a program
 * writes to a channel's port is the level its output stands at until the
 * next write. 80H is the middle.
 *
 * I/O ports (configurable): B5H and B9H on a Model I, as trs-80.com's list of
 * ports has it. (75H and 79H are the Orchestra-90's, on a Model III.) Which of
 * the two is the left channel is not from a source: the lower one, here.
 *
 * Each frame the worker is handed the sound the two outputs made: the level
 * each stood at, sample by sample. Nothing is handed over while the program
 * has left the DACs alone for a while.
 */
export class Orchestra85 implements BusComponent, PortProvider, OutputProvider {
  readonly id: string;
  readonly type = "orchestra-85";
  readonly category = "io" as const;
  readonly ioPortRange: { start: number; end: number };

  private portLeft: number;
  private portRight: number;

  /** Current DAC output levels (0-255) */
  private leftLevel = 128;  // center / silence
  private rightLevel = 128;

  private readonly clock: SampleClock;
  /** Whether sound is being handed over: from a write until the DACs have been left alone for a while. */
  private sounding = false;
  /** Ticks of the machine's clock since the last frame was handed over. */
  private elapsed = 0;
  /** The levels as the frame began, and each change since with when it came. */
  private levelsAtStart = { left: 128, right: 128 };
  private changes: { at: number; left: number; right: number }[] = [];
  private quietFrames = 0;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.portLeft = (config.portLeft as number) ?? 0xb5;
    this.portRight = (config.portRight as number) ?? 0xb9;
    const lo = Math.min(this.portLeft, this.portRight);
    const hi = Math.max(this.portLeft, this.portRight);
    this.ioPortRange = { start: lo, end: hi };
    this.clock = new SampleClock((config.clockHz as number) ?? 1780000);
  }

  ioRead(port: number): number | undefined {
    if (port === this.portLeft) return this.leftLevel;
    if (port === this.portRight) return this.rightLevel;
    return undefined;
  }

  ioWrite(port: number, value: number): boolean {
    if (port !== this.portLeft && port !== this.portRight) return false;
    if (!this.sounding) {
      // Sound begins here: the time the DACs were left alone is not played.
      this.sounding = true;
      this.elapsed = 0;
      this.clock.restart();
      this.levelsAtStart = { left: this.leftLevel, right: this.rightLevel };
    }
    if (port === this.portLeft) this.leftLevel = value & 0xff;
    else this.rightLevel = value & 0xff;
    this.changes.push({ at: this.elapsed, left: this.leftLevel, right: this.rightLevel });
    this.quietFrames = 0;
    return true;
  }

  tick(tStates: number): void {
    if (this.sounding) this.elapsed += tStates;
  }

  reset(): void {
    this.leftLevel = 128;
    this.rightLevel = 128;
    this.sounding = false;
    this.elapsed = 0;
    this.changes = [];
    this.quietFrames = 0;
  }

  getState(): Record<string, unknown> {
    return {
      leftLevel: this.leftLevel,
      rightLevel: this.rightLevel,
      sounding: this.sounding,
    };
  }

  /** This frame's sound; the worker drains every OutputProvider once per frame. */
  drainPeripheralOutput(): PeripheralOutput | null {
    if (!this.sounding) return null;
    const at = this.clock.advance(this.elapsed);
    const left = new Float32Array(at.length);
    const right = new Float32Array(at.length);
    // Each sample is the level its channel stood at when the sample began.
    let level = this.levelsAtStart;
    let next = 0;
    for (let n = 0; n < at.length; n++) {
      while (next < this.changes.length && this.changes[next]!.at <= at[n]!) level = this.changes[next++]!;
      left[n] = (level.left - 128) / 128;
      right[n] = (level.right - 128) / 128;
    }

    if (this.changes.length === 0 && ++this.quietFrames > QUIET_AFTER_FRAMES) this.sounding = false;
    this.levelsAtStart = { left: this.leftLevel, right: this.rightLevel };
    this.changes = [];
    this.elapsed = 0;
    return at.length > 0 ? { kind: "audio", sampleRate: EMULATOR_AUDIO_RATE, left, right } : null;
  }

  // --- PortProvider ---

  getPorts(): PeripheralPort[] {
    return [
      {
        id: "audio-left",
        label: "Left Channel",
        type: "audio",
        direction: "out",
        componentId: this.id,
      },
      {
        id: "audio-right",
        label: "Right Channel",
        type: "audio",
        direction: "out",
        componentId: this.id,
      },
    ];
  }

  getPortHandler(portId: string): AnyPortHandler | null {
    if (portId === "audio-left" || portId === "audio-right") {
      return {
        sendSamples() {},
        receiveSamples() {},
      } satisfies AudioPortHandler;
    }
    return null;
  }
}
