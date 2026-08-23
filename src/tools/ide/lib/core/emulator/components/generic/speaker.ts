import type { BusComponent } from "@/tools/ide/lib/types/emulator";

/**
 * Simple speaker output.
 * Used by: MPF-1
 */
export class Speaker implements BusComponent {
  readonly id: string;
  readonly type = "speaker";
  readonly category = "other" as const;

  private state = false;
  private toggleCount = 0;
  private sampleBuffer: boolean[] = [];

  constructor(id: string, _config: Record<string, unknown>) {
    this.id = id;
  }

  reset(): void {
    this.state = false;
    this.toggleCount = 0;
    this.sampleBuffer = [];
  }

  getState(): Record<string, unknown> {
    return {
      state: this.state,
      toggleCount: this.toggleCount,
    };
  }

  /** Toggle speaker state (generates square wave) */
  toggle(): void {
    this.state = !this.state;
    this.toggleCount++;
    this.sampleBuffer.push(this.state);
    if (this.sampleBuffer.length > 4096) {
      this.sampleBuffer.splice(0, 2048);
    }
  }

  /** Set speaker state directly */
  setState(on: boolean): void {
    if (on !== this.state) {
      this.state = on;
      this.toggleCount++;
    }
    this.sampleBuffer.push(this.state);
    if (this.sampleBuffer.length > 4096) {
      this.sampleBuffer.splice(0, 2048);
    }
  }

  /** Get and clear sample buffer for audio rendering */
  drainSamples(): boolean[] {
    const samples = this.sampleBuffer;
    this.sampleBuffer = [];
    return samples;
  }

  isOn(): boolean {
    return this.state;
  }
}
