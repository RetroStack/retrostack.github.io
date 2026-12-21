import { isDebugWritable } from "@/tools/ide/lib/types/emulator";
import type { Bus, BusComponent } from "@/tools/ide/lib/types/emulator";

/**
 * C64 PLA (82S100) — the chip that decides who answers each address.
 *
 * Without it the C64 does not work at all. c64.json declares 64KB of RAM as one
 * component, and SystemBus resolves an address to the LOWEST-indexed component covering
 * it, so RAM shadowed the BASIC and KERNAL ROMs, the VIC, the SID and both CIAs. Reading
 * $E000 returned RAM, not the KERNAL reset vector.
 *
 * Reordering the components would trade that for the opposite bug: the ROMs would win and
 * the RAM underneath them would become unreachable. That RAM is load-bearing — a C64
 * program's screen buffer, sprite data and BASIC text all live under ROM, and every write
 * to $A000-$FFFF goes to RAM no matter what is banked in for reading.
 *
 * So this component owns the whole address space and routes each access the way the real
 * PLA does, from the 6510's own port lines:
 *
 *   LORAM  (P0)  $A000-$BFFF reads BASIC ROM when LORAM and HIRAM are both high
 *   HIRAM  (P1)  $E000-$FFFF reads KERNAL ROM when HIRAM is high
 *   CHAREN (P2)  $D000-$DFFF reads I/O when high, character ROM when low —
 *                and plain RAM when both LORAM and LORAM are low
 *
 * Cartridge lines (GAME/EXROM) are not modelled; this machine has no expansion port.
 */

/** The 6510's built-in port, as the PLA sees it. The CPU intercepts its own accesses to
 *  $00/$01 before they reach the bus, exactly as the real chip does; readPort/writePort
 *  exist so a debugger reading through the bus sees the same registers. */
interface CpuPort {
  getPortLines(): number;
  readPort(address: number): number | undefined;
  writePort(address: number, value: number): boolean;
}

function hasCpuPort(c: BusComponent | undefined): c is BusComponent & CpuPort {
  return !!c && typeof (c as Partial<CpuPort>).getPortLines === "function";
}

const LORAM = 0x01;
const HIRAM = 0x02;
const CHAREN = 0x04;

/** Component ids the PLA routes to. Overridable so the config stays the source of truth. */
interface PlaIds {
  cpu: string;
  ram: string;
  basic: string;
  kernal: string;
  charrom: string;
  vic: string;
  sid: string;
  cia1: string;
  cia2: string;
}

const DEFAULT_IDS: PlaIds = {
  cpu: "cpu",
  ram: "ram",
  basic: "basic",
  kernal: "kernal",
  charrom: "charrom",
  vic: "vic",
  sid: "sid",
  cia1: "cia1",
  cia2: "cia2",
};

export class C64Pla implements BusComponent {
  readonly id: string;
  readonly type = "c64-pla";
  readonly category = "other" as const;
  readonly start = 0x0000;
  readonly size = 0x10000;

  private readonly ids: PlaIds;

  private port: (BusComponent & CpuPort) | null = null;
  private ram: BusComponent | null = null;
  private basic: BusComponent | null = null;
  private kernal: BusComponent | null = null;
  private charrom: BusComponent | null = null;
  private vic: BusComponent | null = null;
  private sid: BusComponent | null = null;
  private cia1: BusComponent | null = null;
  private cia2: BusComponent | null = null;

  /**
   * The colour RAM: a chip of its own, 1,024 cells of four bits at D800. It
   * was the main RAM at those addresses, so what a program kept there with
   * the I/O banked out was written over when it set a colour.
   */
  private readonly colourRam = new Uint8Array(0x400);

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.ids = { ...DEFAULT_IDS };
    for (const key of Object.keys(DEFAULT_IDS) as (keyof PlaIds)[]) {
      const override = config[key];
      if (typeof override === "string") this.ids[key] = override;
    }
  }

  /** Second-phase init: every sibling is on the bus by the time this runs. */
  attach(bus: Bus): void {
    const cpu = bus.getComponent(this.ids.cpu);
    this.port = hasCpuPort(cpu) ? cpu : null;
    this.ram = bus.getComponent(this.ids.ram) ?? null;
    this.basic = bus.getComponent(this.ids.basic) ?? null;
    this.kernal = bus.getComponent(this.ids.kernal) ?? null;
    this.charrom = bus.getComponent(this.ids.charrom) ?? null;
    this.vic = bus.getComponent(this.ids.vic) ?? null;
    this.sid = bus.getComponent(this.ids.sid) ?? null;
    this.cia1 = bus.getComponent(this.ids.cia1) ?? null;
    this.cia2 = bus.getComponent(this.ids.cia2) ?? null;
  }

  /** Control lines. Unwritten port bits are inputs, and the C64 pulls them high — which
   *  is why a bare `POKE 1,x` changes nothing until the data direction register at $00
   *  makes those lines outputs, exactly as the KERNAL's `LDA #$2F / STA $00` does. */
  private lines(): number {
    return this.port ? this.port.getPortLines() : LORAM | HIRAM | CHAREN;
  }

  /** Which chip answers $D000-$DFFF right now: "io", "charrom" or "ram". */
  private d000Owner(lines: number): "io" | "charrom" | "ram" {
    if ((lines & (LORAM | HIRAM)) === 0) return "ram";
    return lines & CHAREN ? "io" : "charrom";
  }

  private ioComponentFor(address: number): BusComponent | null {
    if (address < 0xd400) return this.vic;
    if (address < 0xd800) return this.sid;
    if (address < 0xdc00) return null; // the colour RAM, which is read and written here
    if (address < 0xdd00) return this.cia1;
    if (address < 0xde00) return this.cia2;
    return null; // I/O 1 / I/O 2 expansion: nothing plugged in
  }

  read(address: number): number | undefined {
    return this.readAt(address, false);
  }

  /** As `read`, and by the I/O chip's own `peek`: reading DC0D takes a CIA's interrupt flags. */
  peek(address: number): number | undefined {
    return this.readAt(address, true);
  }

  private readAt(address: number, quiet: boolean): number | undefined {
    // The 6510 port itself. Reading $00/$01 never reaches the RAM underneath.
    if (address <= 0x0001) {
      return this.port?.readPort(address);
    }

    if (address >= 0xa000) {
      const lines = this.lines();
      if (address < 0xc000) {
        if ((lines & (LORAM | HIRAM)) === (LORAM | HIRAM)) return this.basic?.read?.(address);
      } else if (address >= 0xd000 && address < 0xe000) {
        switch (this.d000Owner(lines)) {
          // ?? 0xff, not undefined: the PLA owns this window, so an unplugged expansion
          // slot has to read as open bus rather than fall through to the RAM behind it.
          case "io": {
            // Four bits a cell; the upper four, which are whatever the bus last held, read as 0 here.
            if (address >= 0xd800 && address < 0xdc00) return this.colourRam[address - 0xd800];
            const chip = this.ioComponentFor(address);
            return (quiet && chip?.peek ? chip.peek(address) : chip?.read?.(address)) ?? 0xff;
          }
          case "charrom": return this.charrom?.read?.(address);
          case "ram": break;
        }
      } else if (address >= 0xe000) {
        if (lines & HIRAM) return this.kernal?.read?.(address);
      }
    }

    return this.ram?.read?.(address);
  }

  write(address: number, value: number): boolean {
    if (address <= 0x0001) {
      return this.port?.writePort(address, value) ?? false;
    }

    // I/O is the only thing that intercepts a write. Everywhere else — including under
    // BASIC, KERNAL and the character ROM — the write lands in RAM.
    if (address >= 0xd000 && address < 0xe000 && this.d000Owner(this.lines()) === "io") {
      if (address >= 0xd800 && address < 0xdc00) this.colourRam[address - 0xd800] = value & 0x0f;
      else this.ioComponentFor(address)?.write?.(address, value);
      // Taken here whatever is there to take it. A write no chip took was
      // offered on, and landed in the RAM behind the I/O, where a read is
      // open bus.
      return true;
    }

    return this.ram?.write?.(address, value) ?? false;
  }

  /**
   * A debugger's write: it changes what the processor has at the address now.
   * A ROM that is banked in is patched; everything else, the I/O chips and
   * the RAM under a ROM that is banked out, is written as the processor
   * writes it.
   *
   * Without this the write was offered to each chip in turn, and the three
   * ROMs take their whole range whatever the port says: an edit of $D020 went
   * into the character ROM and the border stayed as it was.
   */
  debugWrite(address: number, value: number): boolean {
    let rom: BusComponent | null = null;
    if (address >= 0xa000) {
      const lines = this.lines();
      if (address < 0xc000) {
        if ((lines & (LORAM | HIRAM)) === (LORAM | HIRAM)) rom = this.basic;
      } else if (address >= 0xd000 && address < 0xe000) {
        if (this.d000Owner(lines) === "charrom") rom = this.charrom;
      } else if (address >= 0xe000) {
        if (lines & HIRAM) rom = this.kernal;
      }
    }
    if (rom && isDebugWritable(rom)) return rom.debugWrite(address, value);
    return this.write(address, value);
  }

  /** The colour RAM, for a saved state: it is memory the machine has and no other component holds. */
  getData(): Uint8Array {
    return this.colourRam;
  }

  loadData(data: Uint8Array, offset = 0): void {
    this.colourRam.set(data.subarray(0, this.colourRam.length - offset), offset);
  }

  reset(): void {
    // The control lines live in the 6510's port, and the chips this routes to are reset
    // by the bus in their own right. The colour RAM is cleared as the main RAM is.
    this.colourRam.fill(0);
  }

  getState(): Record<string, unknown> {
    const lines = this.lines();
    return {
      lines,
      basicRom: (lines & (LORAM | HIRAM)) === (LORAM | HIRAM),
      kernalRom: !!(lines & HIRAM),
      d000: this.d000Owner(lines),
    };
  }
}
