import type { BusComponent } from "@/tools/ide/lib/types/emulator";

/**
 * Character-mapped video RAM.
 * Configurable dimensions — specify cols/rows in config.
 */
export class VideoRAM implements BusComponent {
  readonly id: string;
  readonly type = "video-ram";
  readonly category = "video" as const;
  readonly start: number;
  readonly size: number;
  readonly cols: number;
  readonly rows: number;
  private data: Uint8Array;
  private dirty = true;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const startVal = (config.start ?? config.startAddress) as string | number;
    this.start = typeof startVal === "string" ? parseInt(startVal, startVal.startsWith("0x") ? 16 : 10) : (startVal as number);
    this.cols = (config.cols as number) ?? 80;
    this.rows = (config.rows as number) ?? 25;
    this.size = (config.size as number) ?? this.cols * this.rows;
    this.data = new Uint8Array(this.size);
    this.data.fill(0x20); // spaces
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
      this.dirty = true;
      return true;
    }
    return false;
  }

  reset(): void {
    this.data.fill(0x20);
    this.dirty = true;
  }

  getState(): Record<string, unknown> {
    return {
      start: this.start,
      size: this.size,
      cols: this.cols,
      rows: this.rows,
      dirty: this.dirty,
    };
  }

  /** Get display buffer for rendering */
  getDisplayBuffer(): Uint8Array {
    this.dirty = false;
    return this.data;
  }

  isDirty(): boolean {
    return this.dirty;
  }
}
