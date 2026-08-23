import type { BusComponent } from "@/tools/ide/lib/types/emulator";

/**
 * Memory-mapped keyboard matrix.
 * Configurable address range and row count — specify in config.
 */
export class KeyboardMatrix implements BusComponent {
  readonly id: string;
  readonly type = "keyboard-matrix";
  readonly category = "other" as const;
  readonly start: number;
  readonly size: number;
  readonly rows: number;
  private keyState: Uint8Array;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const startVal = (config.start ?? config.startAddress) as string | number;
    this.start = typeof startVal === "string" ? parseInt(startVal, startVal.startsWith("0x") ? 16 : 10) : (startVal as number ?? 0);
    this.size = (config.size as number) ?? 256;
    this.rows = (config.rows as number) ?? 8;
    this.keyState = new Uint8Array(this.rows);
  }

  read(address: number): number | undefined {
    const offset = address - this.start;
    if (offset >= 0 && offset < this.size) {
      // Each row is mirrored across the address range
      // Address bit pattern selects which row(s) to read
      let result = 0;
      for (let row = 0; row < this.rows; row++) {
        if (offset & (1 << row)) {
          result |= this.keyState[row];
        }
      }
      // Offset 0 (no row-select bits set): return OR of all rows so
      // software can do a single read to detect "any key pressed".
      if (result === 0 && offset === 0) {
        for (let row = 0; row < this.rows; row++) {
          result |= this.keyState[row];
        }
      }
      return result;
    }
    return undefined;
  }

  write(): boolean {
    return false; // keyboard is read-only
  }

  reset(): void {
    this.keyState.fill(0);
  }

  getState(): Record<string, unknown> {
    return {
      keyState: Array.from(this.keyState),
    };
  }

  /** Press a key: set bit in the appropriate row */
  keyDown(row: number, bit: number): void {
    if (row >= 0 && row < this.rows) {
      this.keyState[row] |= (1 << bit);
    }
  }

  /** Release a key: clear bit in the appropriate row */
  keyUp(row: number, bit: number): void {
    if (row >= 0 && row < this.rows) {
      this.keyState[row] &= ~(1 << bit);
    }
  }
}
