import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

/**
 * Seven-segment display controller.
 * Used by: ET-3400
 *
 * Given an address range, it is a display written one segment at a time, as
 * the Heathkit ET-3400's is: every segment of every digit is a latch with an
 * address of its own, and bit 0 of what is written there lights it. Within
 * the range, address lines A4-A6 name the digit and A0-A2 the segment's
 * latch; `digitNumbers` says which number each digit has, the leftmost
 * first, and `segmentLatches` which latch each segment is, a first.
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

  readonly start?: number;
  readonly size?: number;
  private readonly digitNumbers: number[];
  private readonly segmentLatches: number[];

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.digitCount = (config.digits as number) ?? 6;
    this.digits = new Uint8Array(this.digitCount);
    if (config.start !== undefined) {
      const range = parseComponentRange(config, { size: 256 });
      this.start = range.start;
      this.size = range.size;
    }
    this.digitNumbers = (config.digitNumbers as number[] | undefined) ?? [];
    this.segmentLatches = (config.segmentLatches as number[] | undefined) ?? [0, 1, 2, 3, 4, 5, 6, 7];
  }

  /** A write to a segment's latch. The latches cannot be read back. */
  write(address: number, value: number): boolean {
    if (this.start === undefined || this.size === undefined) return false;
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;
    const digit = this.digitNumbers.indexOf((offset >> 4) & 7);
    const segment = this.segmentLatches.indexOf(offset & 7);
    if (digit >= 0 && segment >= 0) {
      if (value & 1) this.digits[digit] |= 1 << segment;
      else this.digits[digit] &= ~(1 << segment);
    }
    return true;
  }

  getFrameState(): Record<string, unknown> {
    return this.start === undefined ? {} : { displayDigits: Array.from(this.digits) };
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
