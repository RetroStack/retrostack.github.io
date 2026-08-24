import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

export interface RamConfig {
  start: string | number;
  size: string | number;
}

export class GenericRAM implements BusComponent {
  readonly id: string;
  readonly type = "generic-ram";
  readonly category = "ram" as const;
  readonly start: number;
  readonly size: number;
  private data: Uint8Array;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config);
    this.start = range.start;
    this.size = range.size;
    this.data = new Uint8Array(this.size);
  }

  read(address: number): number | undefined {
    const offset = address - this.start;
    if (offset >= 0 && offset < this.size) {
      return this.data[offset];
    }
    return undefined;
  }

  write(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset >= 0 && offset < this.size) {
      this.data[offset] = value & 0xff;
      return true;
    }
    return false;
  }

  reset(): void {
    this.data.fill(0);
  }

  getState(): Record<string, unknown> {
    return {
      start: this.start,
      size: this.size,
      data: Array.from(this.data),
    };
  }

  /** Direct access for loading programs */
  loadData(data: Uint8Array, offset = 0): void {
    this.data.set(data, offset);
  }

  /** Direct access for debugger */
  getData(): Uint8Array {
    return this.data;
  }
}
