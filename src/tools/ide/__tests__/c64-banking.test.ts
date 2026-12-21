/**
 * C64 memory banking.
 *
 * Before the PLA existed, the C64 did not work at all: c64.json declares 64KB of RAM as
 * one component, SystemBus resolves an address to the lowest-indexed component covering
 * it, and RAM is index 1 — so every ROM, the VIC, the SID and both CIAs were shadowed.
 * Writing to the KERNAL image and reading $E000 gave you RAM.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { RomLoadable } from "@/tools/ide/lib/types/emulator";

registerAllPlugins();

const CONFIG = JSON.parse(
  readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/c64.json"), "utf8"),
) as MachineConfig;

/** Fill a ROM component with a recognisable pattern so its bytes cannot be mistaken. */
function fillRom(machine: Machine, id: string, size: number, byte: number) {
  const rom = machine.getComponent(id) as unknown as RomLoadable;
  rom.loadFromBuffer(new Uint8Array(size).fill(byte));
}

const BASIC_BYTE = 0xb1;
const KERNAL_BYTE = 0xe1;
const CHAR_BYTE = 0xc1;

let machine: Machine;

/** The KERNAL's own sequence: make P0-P2 outputs, then drive them. */
function setPort(value: number) {
  machine.bus.writeByte(0x00, 0x2f);
  machine.bus.writeByte(0x01, value);
}

beforeEach(() => {
  machine = new Machine(CONFIG);
  fillRom(machine, "basic", 0x2000, BASIC_BYTE);
  fillRom(machine, "kernal", 0x2000, KERNAL_BYTE);
  fillRom(machine, "charrom", 0x1000, CHAR_BYTE);
});

describe("default bank configuration", () => {
  it("comes up with BASIC, KERNAL and I/O visible", () => {
    // Power-on: the direction register is all-input and the C64 pulls P0-P2 high, so the
    // machine starts in mode 7 without anyone writing to $01.
    expect(machine.bus.readByte(0xa000)).toBe(BASIC_BYTE);
    expect(machine.bus.readByte(0xe000)).toBe(KERNAL_BYTE);
    expect(machine.bus.readByte(0xfffc)).toBe(KERNAL_BYTE); // the reset vector lives here
  });

  it("reads RAM everywhere the ROMs are not", () => {
    machine.bus.writeByte(0x0400, 0x42); // screen RAM
    machine.bus.writeByte(0x9fff, 0x43); // last byte below BASIC
    machine.bus.writeByte(0xc000, 0x44); // the 4K gap between BASIC and I/O
    expect(machine.bus.readByte(0x0400)).toBe(0x42);
    expect(machine.bus.readByte(0x9fff)).toBe(0x43);
    expect(machine.bus.readByte(0xc000)).toBe(0x44);
  });
});

describe("banking the ROMs out", () => {
  it("exposes the RAM under the KERNAL when HIRAM goes low", () => {
    machine.bus.writeByte(0xe000, 0x5a); // writes always land in RAM
    expect(machine.bus.readByte(0xe000)).toBe(KERNAL_BYTE);

    setPort(0x35); // LORAM=1, HIRAM=0, CHAREN=1
    expect(machine.bus.readByte(0xe000)).toBe(0x5a);

    setPort(0x37);
    expect(machine.bus.readByte(0xe000)).toBe(KERNAL_BYTE);
  });

  it("exposes the RAM under BASIC when LORAM goes low", () => {
    machine.bus.writeByte(0xa000, 0x5b);
    expect(machine.bus.readByte(0xa000)).toBe(BASIC_BYTE);

    setPort(0x36); // LORAM=0, HIRAM=1
    expect(machine.bus.readByte(0xa000)).toBe(0x5b);
    // KERNAL is unaffected — the two lines are independent.
    expect(machine.bus.readByte(0xe000)).toBe(KERNAL_BYTE);
  });

  it("goes all-RAM at $30", () => {
    // $A000 and $E000 reach RAM whatever is banked in; $D000 does not, because I/O is
    // still visible until the lines drop — so it is written after the switch.
    machine.bus.writeByte(0xa000, 0x01);
    machine.bus.writeByte(0xe000, 0x03);

    setPort(0x30);
    machine.bus.writeByte(0xd000, 0x02);
    expect(machine.bus.readByte(0xa000)).toBe(0x01);
    expect(machine.bus.readByte(0xd000)).toBe(0x02);
    expect(machine.bus.readByte(0xe000)).toBe(0x03);
  });

  it("writes to RAM under ROM regardless of what is banked in", () => {
    // This is why reordering the components would not have been a fix: a C64 program's
    // screen buffer and sprite data live under ROM, and every write goes to RAM.
    machine.bus.writeByte(0xe000, 0x77);
    expect(machine.bus.readByte(0xe000)).toBe(KERNAL_BYTE);
    setPort(0x35);
    expect(machine.bus.readByte(0xe000)).toBe(0x77);
  });
});

describe("the $D000 window", () => {
  it("shows I/O when CHAREN is high", () => {
    machine.bus.writeByte(0xd020, 0x07); // VIC border colour
    expect(machine.bus.readByte(0xd020)).toBe(0x07);
  });

  it("shows the character ROM when CHAREN is low", () => {
    setPort(0x33); // LORAM=1, HIRAM=1, CHAREN=0
    expect(machine.bus.readByte(0xd000)).toBe(CHAR_BYTE);
    expect(machine.bus.readByte(0xdfff)).toBe(CHAR_BYTE);
    // BASIC and KERNAL are untouched by CHAREN.
    expect(machine.bus.readByte(0xa000)).toBe(BASIC_BYTE);
    expect(machine.bus.readByte(0xe000)).toBe(KERNAL_BYTE);
  });

  it("shows RAM when both LORAM and HIRAM are low, whatever CHAREN says", () => {
    setPort(0x34); // CHAREN=1 but no ROM lines
    machine.bus.writeByte(0xd000, 0x64);
    expect(machine.bus.readByte(0xd000)).toBe(0x64);
    // ...and the VIC did not see that write.
    setPort(0x37);
    expect(machine.bus.readByte(0xd000)).not.toBe(0x64);
  });

  it("routes each I/O address to its own chip", () => {
    machine.bus.writeByte(0xd020, 0x0a); // VIC
    machine.bus.writeByte(0xd800, 0x0b); // colour RAM (static RAM, not a chip)
    expect(machine.bus.readByte(0xd020)).toBe(0x0a);
    expect(machine.bus.readByte(0xd800)).toBe(0x0b);
    // $DE00-$DFFF is the cartridge expansion area; nothing is plugged in.
    expect(machine.bus.readByte(0xde00)).toBe(0xff);
  });
});

describe("the colour RAM", () => {
  // A chip of its own, 1,024 cells of four bits at D800 (C64-Wiki, Color
  // RAM: a 2114, "the color values 0-15 are only used in the lower
  // nibbles"). Here it was the main RAM at those addresses: what a program
  // kept there with the I/O banked out was written over when it set a
  // colour, and a colour was a whole byte.
  it("is not the RAM that is under it", () => {
    setPort(0x34); // all RAM
    machine.bus.writeByte(0xd800, 0xe7);
    setPort(0x37); // the I/O back
    machine.bus.writeByte(0xd800, 0x05);

    expect(machine.bus.readByte(0xd800)).toBe(0x05);
    setPort(0x34);
    expect(machine.bus.readByte(0xd800)).toBe(0xe7);
  });

  it("holds four bits", () => {
    machine.bus.writeByte(0xdbff, 0xfe);

    expect(machine.bus.readByte(0xdbff)).toBe(0x0e);
  });

  it("is in a saved state with the rest of the machine's memory", () => {
    const pla = machine.bus.getComponent("pla") as unknown as { getData(): Uint8Array; loadData(data: Uint8Array): void };
    machine.bus.writeByte(0xd801, 0x07);
    const saved = Uint8Array.from(pla.getData());
    machine.bus.writeByte(0xd801, 0x02);
    pla.loadData(saved);

    expect(machine.bus.readByte(0xd801)).toBe(0x07);
  });
});

describe("a write to the I/O area that no chip takes", () => {
  it("goes nowhere: DE00 to DFFF, with nothing plugged in", () => {
    // The write was offered on to the RAM behind, though a read there is open bus.
    machine.bus.writeByte(0xde00, 0x5a);
    machine.bus.writeByte(0xdfff, 0xa5);

    setPort(0x34);
    expect([machine.bus.readByte(0xde00), machine.bus.readByte(0xdfff)]).toEqual([0x00, 0x00]);
  });

  it("still lands in the RAM when the I/O is banked out", () => {
    setPort(0x34);
    machine.bus.writeByte(0xde00, 0x5a);

    expect(machine.bus.readByte(0xde00)).toBe(0x5a);
  });
});

describe("register mirroring", () => {
  it("mirrors the VIC's 47 registers across its whole 1K page", () => {
    // The VIC decodes 6 address lines. The component declared 0x400 bytes and answered
    // only the first 0x40, so three quarters of its range read back as open bus.
    machine.bus.writeByte(0xd020, 0x0e);
    expect(machine.bus.readByte(0xd060)).toBe(0x0e);
    expect(machine.bus.readByte(0xd3e0)).toBe(0x0e);
  });

  it("mirrors the CIA's 16 registers across its page", () => {
    const cia1 = machine.getComponent("cia1")!;
    expect(cia1.read!(0xdc0f)).toBe(cia1.read!(0xdcff));
  });

  it("mirrors the SID across its page", () => {
    // SID reads are mostly open-collector junk, so assert the decode rather than a value:
    // an unmirrored SID returned undefined past $D41F, which the bus turns into 0xFF.
    machine.bus.writeByte(0xd400, 0x11);
    expect(machine.getComponent("sid")!.read!(0xd420)).toBeDefined();
  });
});

describe("the 6510 port", () => {
  it("ignores writes to $01 until the direction register makes the lines outputs", () => {
    // A bare POKE 1,53 does nothing on a real C64: P0-P2 are inputs at reset and the
    // machine pulls them high.
    machine.bus.writeByte(0x01, 0x30);
    expect(machine.bus.readByte(0xe000)).toBe(KERNAL_BYTE);

    machine.bus.writeByte(0x00, 0x2f);
    expect(machine.bus.readByte(0xe000)).not.toBe(KERNAL_BYTE);
  });

  it("reads back the port registers rather than the RAM underneath", () => {
    machine.bus.writeByte(0x00, 0x2f);
    machine.bus.writeByte(0x01, 0x35);
    expect(machine.bus.readByte(0x00)).toBe(0x2f);
    expect(machine.bus.readByte(0x01)).toBe(0x35);
  });

  it("banks from code running on the CPU", () => {
    // The end-to-end path: the 6510 intercepts its own $00/$01 accesses before the bus
    // ever sees them, and the PLA reads the resulting pin state.
    const cpu = machine.getCpu();
    const program = [
      0xa9, 0x2f, 0x85, 0x00, // LDA #$2F : STA $00
      0xa9, 0x35, 0x85, 0x01, // LDA #$35 : STA $01
      0xad, 0x00, 0xe0,       // LDA $E000
    ];
    machine.bus.writeByte(0xe000, 0x99);
    for (let i = 0; i < program.length; i++) machine.bus.writeByte(0x0200 + i, program[i]);
    cpu.pc = 0x0200;
    for (let i = 0; i < 5; i++) machine.step();

    expect((cpu.getState() as { a: number }).a).toBe(0x99);
  });
});

describe("reset", () => {
  it("starts from the KERNAL's reset vector, whatever was banked in when it came", () => {
    // RESET makes the 6510's port lines inputs again, and the pull-ups put the
    // KERNAL back before the processor reads $FFFC. The core read the vector
    // first and cleared its port after: with the KERNAL banked out, it started
    // from whatever the RAM under it held.
    setPort(0x35); // HIRAM low: RAM at $E000-$FFFF
    machine.bus.writeByte(0xfffc, 0x34);
    machine.bus.writeByte(0xfffd, 0x12);
    expect(machine.bus.readByte(0xfffc)).toBe(0x34);

    machine.reset();

    expect(machine.getCpu().getState().pc).toBe((KERNAL_BYTE << 8) | KERNAL_BYTE);
    expect(machine.bus.readByte(0xfffc)).toBe(KERNAL_BYTE);
  });
});
