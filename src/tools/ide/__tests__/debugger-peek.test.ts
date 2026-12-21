/**
 * Looking at a machine is not the program reading it.
 *
 * Some registers change by being read: an interrupt flag drops, a received
 * byte is taken, a key is used up. The memory view, a watch, a search and a
 * saved state all read through the chip's own read, so each of them used
 * these up: a state saved on the Apple I lost the key that was waiting, and
 * a memory view open on DC00 took the CIA's interrupts from the C64.
 *
 * A chip whose read changes something now has a `peek` beside it, and the
 * bus's raw reads go by that. For each such chip: looking changes nothing,
 * the program then reads what the debugger saw, and it is the program's read
 * that uses it up.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import { Apple1IO } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-io";
import { Apple1ACI } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-aci";
import { CIA6526 } from "@/tools/ide/lib/core/emulator/components/c64/cia-6526";
import { ACIA6850 } from "@/tools/ide/lib/core/emulator/components/chips/acia-6850";
import { PIA6821 } from "@/tools/ide/lib/core/emulator/components/chips/pia-6821";
import { RIOT6530 } from "@/tools/ide/lib/core/emulator/components/chips/riot-6530";
import { Chip8155 } from "@/tools/ide/lib/core/emulator/components/chips/chip-8155";
import { Chip8279 } from "@/tools/ide/lib/core/emulator/components/chips/chip-8279";
import { StringyFloppy } from "@/tools/ide/lib/core/emulator/components/peripherals/stringy-floppy";
import { Trs80EI } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-ei";
import { Trs80UART } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-uart";
import { WD1771 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1771";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { SystemBus } from "@/tools/ide/lib/core/emulator/bus";

registerAllPlugins();

interface Case {
  /** The debugger's look at the register. */
  look: () => unknown;
  /** The program's read of it. */
  read: () => unknown;
  /** What is waiting in the chip, by a way that changes nothing. Where there is none, the look itself. */
  waiting?: () => unknown;
}

const CASES: [string, () => Case][] = [
  [
    "the Apple I's keyboard: a key that is waiting",
    () => {
      const io = new Apple1IO("pia", { start: 0xd010, size: 4 });
      io.write(0xd011, 0xa7);
      io.keyDown(0, 0xc1);
      return { look: () => io.peek(0xd010), read: () => io.read(0xd010), waiting: () => io.read(0xd011) };
    },
  ],
  [
    "the Apple I's cassette card: the output it flips at every access",
    () => {
      const aci = new Apple1ACI("aci", { start: 0xc000, size: 0x100 });
      return { look: () => aci.peek(0xc000), read: () => aci.read(0xc000), waiting: () => aci.getState().flipLevel };
    },
  ],
  [
    "the C64's CIA: its interrupt flags",
    () => {
      const cia = new CIA6526("cia1", { start: 0xdc00, size: 0x100 });
      cia.write(0xdc04, 0x10);
      cia.write(0xdc05, 0x00);
      cia.write(0xdc0d, 0x81);
      cia.write(0xdc0e, 0x11);
      cia.tick(0x20);
      return { look: () => cia.peek(0xdc0d), read: () => cia.read(0xdc0d), waiting: () => cia.interruptRequest?.() ?? false };
    },
  ],
  [
    "a 6850: the byte it has received",
    () => {
      const acia = new ACIA6850("acia", { start: 0x8000, size: 2 });
      acia.receiveFromExternal(0x41);
      return { look: () => acia.peek(0x8001), read: () => acia.read(0x8001), waiting: () => acia.read(0x8000) };
    },
  ],
  [
    "a 6821: the flag of an edge on its control line",
    () => {
      const pia = new PIA6821("pia", { start: 0x8000, size: 4 });
      pia.write(0x8001, 0x04);
      pia.assertIrqA();
      return { look: () => pia.peek(0x8000), read: () => pia.read(0x8000), waiting: () => pia.read(0x8001) };
    },
  ],
  [
    "a 6530: the flag of a timer that has run out",
    () => {
      const riot = new RIOT6530("riot", { start: 0x1700, size: 0x10 });
      riot.write(0x1704, 0x02);
      riot.tick(10);
      return { look: () => riot.peek(0x1704), read: () => riot.read(0x1704), waiting: () => riot.read(0x1705) };
    },
  ],
  [
    "an 8155: the timer flag in its status",
    () => {
      const chip = new Chip8155("8155", { start: 0x2000, size: 0x100, ioPortBase: 0x20 });
      chip.ioWrite(0x24, 0x05);
      chip.ioWrite(0x25, 0x80);
      chip.ioWrite(0x20, 0xc0);
      chip.tick(100);
      return { look: () => chip.ioPeek(0x20), read: () => chip.ioRead(0x20) };
    },
  ],
  [
    "an 8279: a key in its queue",
    () => {
      const chip = new Chip8279("8279", { start: 0x1800, size: 0x200 });
      chip.keyDown(0, 0x05);
      return { look: () => chip.peek(0x1800), read: () => chip.read(0x1800), waiting: () => chip.read(0x1900) };
    },
  ],
  [
    "an 8279 on ports: the same key",
    () => {
      const chip = new Chip8279("8279", { ioPortStart: 0x40, ioPortEnd: 0x41 });
      chip.keyDown(0, 0x05);
      return { look: () => chip.ioPeek(0x40), read: () => chip.ioRead(0x40), waiting: () => chip.ioRead(0x41) };
    },
  ],
  [
    "the stringy floppy: the byte that has come off the wafer",
    () => {
      const drive = new StringyFloppy("esf", {});
      drive.loadWafer(new Uint8Array([0x11, 0x22, 0x33]));
      drive.ioWrite(0xf8, 0x11);
      drive.tick(6000);
      return { look: () => drive.ioPeek(0xf9), read: () => drive.ioRead(0xf9), waiting: () => drive.ioRead(0xf8) };
    },
  ],
  [
    "the TRS-80 expansion interface: its heartbeat",
    () => {
      const ei = new Trs80EI("ei", {});
      ei.tick(44_500);
      return { look: () => ei.ioPeek(0xe0), read: () => ei.ioRead(0xe0) };
    },
  ],
  [
    "the TRS-80 serial board: the byte it has received",
    () => {
      const uart = new Trs80UART("uart", {});
      uart.putInputByte(0x41);
      return { look: () => uart.ioPeek(0xe8), read: () => uart.ioRead(0xe8), waiting: () => uart.ioRead(0xe9) };
    },
  ],
  [
    "the TRS-80 disk controller: the next byte of the sector being read",
    () => {
      const fdc = new WD1771("fdc", { start: 0x37e0, size: 0x10 });
      fdc.loadDisk(0, Uint8Array.from({ length: 35 * 10 * 256 }, (_, index) => (index + 0x10) & 0xff), "jv1");
      fdc.write(0x37e0, 0x01);
      fdc.write(0x37ee, 0x00);
      fdc.write(0x37ec, 0x88);
      // The sector is under the head a little later.
      fdc.tick(100_000);
      return { look: () => fdc.peek(0x37ef), read: () => fdc.read(0x37ef) };
    },
  ],
];

describe("a register that changes by being read", () => {
  it.each(CASES)("%s", (_name, make) => {
    const { look, read, waiting = look } = make();
    const before = waiting();

    const seen = look();
    look();

    // Looking, twice, has changed nothing.
    expect(waiting()).toEqual(before);
    // The program reads what the debugger saw,
    expect(read()).toEqual(seen);
    // and it is the program's read that has used it up.
    expect(waiting()).not.toEqual(before);
  });
});

describe("the bus's raw reads", () => {
  const config = (name: string) => JSON.parse(readFileSync(path.join(process.cwd(), `src/tools/ide/lib/machines/${name}.json`), "utf8")) as MachineConfig;

  it("go by the chip's peek through the C64's banking: DC0D is looked at and the interrupt still stands", () => {
    const machine = new Machine(config("c64"));
    const bus = machine.bus as SystemBus;
    bus.writeByte(0xdc04, 0x10);
    bus.writeByte(0xdc05, 0x00);
    bus.writeByte(0xdc0d, 0x81);
    bus.writeByte(0xdc0e, 0x11);
    bus.tick(0x20);
    expect(bus.checkInterrupts()).toBe(true);

    const seen = bus.readByteRaw(0xdc0d);

    expect(seen & 0x01).toBe(0x01);
    expect(bus.checkInterrupts()).toBe(true);
    expect(bus.readByte(0xdc0d)).toBe(seen);
    expect(bus.checkInterrupts()).toBe(false);
  });

  it("have one for the ports as well: the SDK-85's 8155 keeps its timer flag", () => {
    const machine = new Machine(config("sdk85"));
    const bus = machine.bus as SystemBus;
    const chip = bus.getComponents().find((component) => component instanceof Chip8155) as Chip8155;
    const base = chip.ioPortRange.start;
    bus.ioWrite(base + 4, 0x05);
    bus.ioWrite(base + 5, 0x80);
    bus.ioWrite(base, 0xc0);
    bus.tick(100);

    const seen = bus.ioReadRaw(base);

    expect(seen & 0x40).toBe(0x40);
    expect(bus.ioReadRaw(base)).toBe(seen);
    expect(bus.ioRead(base)).toBe(seen);
    expect(bus.ioRead(base) & 0x40).toBe(0);
  });
});
