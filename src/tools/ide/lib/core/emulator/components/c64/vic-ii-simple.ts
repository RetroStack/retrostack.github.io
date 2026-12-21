import type { Bus, BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

/**
 * Simplified VIC-II — text mode only for C64.
 * 40x25 characters, 16 colors.
 *
 * It is the machine's display: the frame it gives the page is the thousand
 * bytes of screen memory, read from wherever $D018 puts the screen, with the
 * border and background colours beside them.
 */
export class VicIISimple implements BusComponent {
  readonly id: string;
  readonly type = "vic-ii-simple";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;

  private readonly totalScanlines: number;
  private readonly cyclesPerScanline: number;
  private registers = new Uint8Array(0x40);
  private rasterLine = 0;
  private rasterCycleAccum = 0;
  private rasterIrq = false;

  // Default register values
  private borderColor = 14;     // Light blue
  private backgroundColor = 6;  // Blue
  private screenMemOffset = 0x0400;
  private charMemOffset = 0xd000;

  private bus?: Bus;
  private readonly screen = new Uint8Array(40 * 25);

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config, { size: 0x400 });
    this.start = range.start;
    this.size = range.size;
    // An NTSC machine's lines unless the machine says otherwise: 263 of 65
    // cycles. They were a PAL machine's, 312 of 63, on the NTSC clock the
    // C64 here has.
    this.totalScanlines = (config.totalScanlines as number) ?? 263;
    this.cyclesPerScanline = (config.cyclesPerScanline as number) ?? 65;
  }

  read(address: number): number | undefined {
    // The VIC has 47 registers and decodes only 6 address lines, so they repeat every 64
    // bytes through $D000-$D3FF. Without the mirror the component declared 0x400 bytes and
    // answered only the first 0x40 of them, leaving the rest open bus.
    const offset = (address - this.start) & 0x3f;
    if (address < this.start || address >= this.start + this.size) return undefined;

    switch (offset) {
      case 0x11: return (this.registers[0x11] & 0x7f) | ((this.rasterLine >> 1) & 0x80);
      case 0x12: return this.rasterLine & 0xff;
      // The match, and with it bit 7 when the VIC is asking for an interrupt on its account.
      case 0x19: return this.rasterIrq ? (this.registers[0x1a] & 0x01 ? 0x81 : 0x01) : 0x00;
      case 0x20: return this.borderColor;
      case 0x21: return this.backgroundColor;
      default: return this.registers[offset] ?? 0;
    }
  }

  write(address: number, value: number): boolean {
    const offset = (address - this.start) & 0x3f;
    if (address < this.start || address >= this.start + this.size) return false;

    this.registers[offset] = value;
    switch (offset) {
      case 0x19: // A one written to the raster bit says the match has been seen.
        if (value & 0x01) this.rasterIrq = false;
        break;
      case 0x18: // Memory setup
        this.screenMemOffset = ((value >> 4) & 0x0f) * 0x400;
        this.charMemOffset = ((value >> 1) & 0x07) * 0x800;
        break;
      case 0x20: this.borderColor = value & 0x0f; break;
      case 0x21: this.backgroundColor = value & 0x0f; break;
    }
    return true;
  }

  tick(tStates: number): void {
    this.rasterCycleAccum += tStates;
    while (this.rasterCycleAccum >= this.cyclesPerScanline) {
      this.rasterCycleAccum -= this.cyclesPerScanline;
      this.rasterLine = (this.rasterLine + 1) % this.totalScanlines;
      if (this.rasterLine === (this.registers[0x12] | ((this.registers[0x11] & 0x80) << 1))) {
        this.rasterIrq = true;
      }
    }
  }

  reset(): void {
    this.registers.fill(0);
    this.rasterLine = 0;
    this.rasterCycleAccum = 0;
    this.rasterIrq = false;
    this.borderColor = 14;
    this.backgroundColor = 6;
  }

  getState(): Record<string, unknown> {
    return {
      rasterLine: this.rasterLine,
      borderColor: this.borderColor,
      backgroundColor: this.backgroundColor,
      screenMemOffset: this.screenMemOffset,
    };
  }

  attach(bus: Bus): void {
    this.bus = bus;
  }

  /** The screen's characters. Read past the bus's hooks: looking at the screen is not the program reading memory, and must set off no watchpoint. */
  getDisplayBuffer(): Uint8Array {
    const bus = this.bus;
    if (bus) {
      for (let i = 0; i < this.screen.length; i++) {
        const address = this.screenMemOffset + i;
        this.screen[i] = bus.readByteRaw?.(address) ?? bus.readByte(address);
      }
    }
    return this.screen;
  }

  getFrameState(): Record<string, unknown> {
    return { borderColor: this.borderColor, backgroundColor: this.backgroundColor };
  }

  getBorderColor(): number { return this.borderColor; }
  getBackgroundColor(): number { return this.backgroundColor; }
  getScreenMemOffset(): number { return this.screenMemOffset; }

  /**
   * The line is held from a raster match until D019 is written with its bit
   * set. It used to be let go by being asked, which the processor does after
   * every instruction: a program reading D019 never saw a match.
   */
  interruptRequest(): boolean {
    return this.rasterIrq && !!(this.registers[0x1a] & 0x01);
  }
}
