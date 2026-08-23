import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import type {
  PeripheralPort,
  AnyPortHandler,
  AudioPortHandler,
  PortProvider,
  OutputProvider,
  PeripheralOutput,
} from "@/tools/ide/lib/types/peripheral-port";

/**
 * Orchestra-85 Sound Generator.
 *
 * A simple two-channel 8-bit DAC for the TRS-80, providing stereo sound.
 * Each channel accepts a raw 8-bit sample value at its I/O port.
 *
 * I/O ports (configurable):
 *   Left channel:  default port (e.g. 0x75)
 *   Right channel: default port + 1 (e.g. 0x79)
 *
 * The component buffers DAC writes per frame. The worker posts audio sample
 * events to the main thread for Web Audio playback each frame.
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

  /** Sample buffers for the current frame */
  private leftSamples: number[] = [];
  private rightSamples: number[] = [];

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.portLeft = (config.portLeft as number) ?? 0x75;
    this.portRight = (config.portRight as number) ?? 0x79;
    const lo = Math.min(this.portLeft, this.portRight);
    const hi = Math.max(this.portLeft, this.portRight);
    this.ioPortRange = { start: lo, end: hi };
  }

  ioRead(port: number): number | undefined {
    if (port === this.portLeft) return this.leftLevel;
    if (port === this.portRight) return this.rightLevel;
    return undefined;
  }

  ioWrite(port: number, value: number): boolean {
    if (port === this.portLeft) {
      this.leftLevel = value & 0xff;
      this.leftSamples.push(this.leftLevel);
      return true;
    }
    if (port === this.portRight) {
      this.rightLevel = value & 0xff;
      this.rightSamples.push(this.rightLevel);
      return true;
    }
    return false;
  }

  reset(): void {
    this.leftLevel = 128;
    this.rightLevel = 128;
    this.leftSamples = [];
    this.rightSamples = [];
  }

  getState(): Record<string, unknown> {
    return {
      leftLevel: this.leftLevel,
      rightLevel: this.rightLevel,
      leftSampleCount: this.leftSamples.length,
      rightSampleCount: this.rightSamples.length,
    };
  }

  /** This frame's samples; the worker drains every OutputProvider once per frame. */
  drainPeripheralOutput(): PeripheralOutput | null {
    const left = this.leftSamples.splice(0);
    const right = this.rightSamples.splice(0);
    return left.length > 0 || right.length > 0 ? { kind: "audio", left, right } : null;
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
