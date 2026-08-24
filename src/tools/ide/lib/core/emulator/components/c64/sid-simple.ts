import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

/**
 * Simplified SID (Sound Interface Device) for C64.
 * 3 voices with basic waveform generation.
 */
export class SIDSimple implements BusComponent {
  readonly id: string;
  readonly type = "sid-simple";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;

  private registers = new Uint8Array(0x20);

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config, { size: 0x400 });
    this.start = range.start;
    this.size = range.size;
  }

  read(address: number): number | undefined {
    // 29 registers behind 5 address lines: they repeat every 32 bytes through $D400-$D7FF.
    const offset = (address - this.start) & 0x1f;
    if (address < this.start || address >= this.start + this.size) return undefined;

    // Most SID registers are write-only
    // Readable registers: 0x19 (paddle X), 0x1A (paddle Y), 0x1B (osc3), 0x1C (env3)
    switch (offset) {
      case 0x1b: return Math.random() * 256 | 0; // Random for noise
      case 0x1c: return 0;
      default: return 0;
    }
  }

  write(address: number, value: number): boolean {
    const offset = (address - this.start) & 0x1f;
    if (address < this.start || address >= this.start + this.size) return false;
    this.registers[offset] = value;
    return true;
  }

  reset(): void {
    this.registers.fill(0);
  }

  getState(): Record<string, unknown> {
    return {
      voice1: { freq: this.registers[0] | (this.registers[1] << 8), waveform: this.registers[4] },
      voice2: { freq: this.registers[7] | (this.registers[8] << 8), waveform: this.registers[11] },
      voice3: { freq: this.registers[14] | (this.registers[15] << 8), waveform: this.registers[18] },
      volume: this.registers[0x18] & 0x0f,
    };
  }
}
