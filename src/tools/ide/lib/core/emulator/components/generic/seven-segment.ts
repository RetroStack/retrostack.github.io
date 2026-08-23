import type { BusComponent } from "@/tools/ide/lib/types/emulator";

/**
 * Seven-segment display controller.
 * Supports multiplexed display scanning.
 * Used by: MPF-1, SDK-85, KIM-1, ET-3400
 */
export class SevenSegmentDisplay implements BusComponent {
  readonly id: string;
  readonly type = "seven-segment";
  readonly category = "other" as const;

  /** Number of digits */
  readonly digitCount: number;
  /** Current segment data for each digit (bits 0-6 = segments a-g, bit 7 = dp) */
  private digits: Uint8Array;
  /** Currently selected digit for multiplexing */
  private selectedDigit = 0;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.digitCount = (config.digits as number) ?? 6;
    this.digits = new Uint8Array(this.digitCount);
  }

  reset(): void {
    this.digits.fill(0);
    this.selectedDigit = 0;
  }

  getState(): Record<string, unknown> {
    return {
      digits: Array.from(this.digits),
      selectedDigit: this.selectedDigit,
    };
  }

  /** Set segment data for a specific digit */
  setDigit(index: number, segments: number): void {
    if (index >= 0 && index < this.digitCount) {
      this.digits[index] = segments & 0xff;
    }
  }

  /** Select which digit is being driven */
  selectDigit(index: number): void {
    this.selectedDigit = index % this.digitCount;
  }

  /** Set segments on the currently selected digit */
  setCurrentSegments(segments: number): void {
    this.digits[this.selectedDigit] = segments & 0xff;
  }

  /** Get all digit segment data for rendering */
  getDigits(): Uint8Array {
    return this.digits;
  }

  /** Convert a hex value (0-F) to seven-segment pattern */
  static hexToSegments(value: number): number {
    const patterns = [
      0x3f, // 0: a,b,c,d,e,f
      0x06, // 1: b,c
      0x5b, // 2: a,b,d,e,g
      0x4f, // 3: a,b,c,d,g
      0x66, // 4: b,c,f,g
      0x6d, // 5: a,c,d,f,g
      0x7d, // 6: a,c,d,e,f,g
      0x07, // 7: a,b,c
      0x7f, // 8: all segments
      0x6f, // 9: a,b,c,d,f,g
      0x77, // A: a,b,c,e,f,g
      0x7c, // B: c,d,e,f,g
      0x39, // C: a,d,e,f
      0x5e, // D: b,c,d,e,g
      0x79, // E: a,d,e,f,g
      0x71, // F: a,e,f,g
    ];
    return patterns[value & 0x0f];
  }
}
