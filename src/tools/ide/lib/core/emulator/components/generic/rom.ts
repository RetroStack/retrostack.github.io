import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

export interface RomConfig {
  start: string | number;
  size: string | number;
}

export class GenericROM implements BusComponent {
  readonly id: string;
  readonly type = "generic-rom";
  readonly category = "rom" as const;
  readonly start: number;
  readonly size: number;
  private data: Uint8Array;
  private loaded = false;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config);
    this.start = range.start;
    this.size = range.size;
    this.data = new Uint8Array(this.size);
    this.data.fill(0xff); // unprogrammed EPROM reads as 0xFF
  }

  read(address: number): number | undefined {
    const offset = address - this.start;
    if (offset >= 0 && offset < this.size) {
      return this.data[offset];
    }
    return undefined;
  }

  private shadow: Uint8Array | null = null;

  write(_address: number, _value: number): boolean {
    // ROM is read-only — ignore writes but claim the address range
    const offset = _address - this.start;
    if (offset >= 0 && offset < this.size) {
      return true; // address is in ROM range, write is silently ignored
    }
    return false;
  }

  /** Debugger-only write: creates a shadow overlay so ROM bytes can be patched */
  debugWrite(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;
    if (!this.shadow) {
      this.shadow = new Uint8Array(this.data);
    }
    this.data[offset] = value & 0xff;
    return true;
  }

  /** Restore original ROM data, discarding shadow patches */
  discardShadow(): void {
    if (this.shadow) {
      this.data.set(this.shadow);
      this.shadow = null;
    }
  }

  /** Check if ROM has been patched */
  hasShadow(): boolean {
    return this.shadow !== null;
  }

  reset(): void {
    // ROM contents persist across resets
  }

  getState(): Record<string, unknown> {
    return {
      start: this.start,
      size: this.size,
      loaded: this.loaded,
    };
  }

  /** Load ROM data from a Uint8Array */
  loadFromBuffer(buffer: Uint8Array): void {
    this.shadow = null; // discard stale debug patches
    const copyLength = Math.min(buffer.length, this.size);
    this.data.set(buffer.subarray(0, copyLength));
    this.loaded = true;
  }

  /** Load ROM data from a BASE64-encoded string */
  loadFromBase64(base64: string): void {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    this.loadFromBuffer(bytes);
  }

  /** Check if ROM data has been loaded */
  isLoaded(): boolean {
    return this.loaded;
  }

  /** Direct data access for debugger */
  getData(): Uint8Array {
    return this.data;
  }
}
