/**
 * Two peripherals that were built, registered, and never connected to anything.
 *
 * SerialTerminal.receiveByte() had zero callers anywhere in the repo, so the SWTPC's
 * serial output went nowhere and its screen stayed blank. And the TRS-80 EI's printer
 * could not be reached at all, because the floppy controller answered for its address.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import { EpsonMX80 } from "@/tools/ide/lib/core/emulator/components/peripherals/epson-mx80";
import { Trs80UART } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-uart";
import { SERIAL_RECEIVE_QUEUE } from "@/tools/ide/lib/types/peripheral-port";
import { WD1771 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1771";
import { SystemBus } from "@/tools/ide/lib/core/emulator/bus";
import { GenericRAM } from "@/tools/ide/lib/core/emulator/components/generic/ram";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

registerAllPlugins();

function loadConfig(id: string): MachineConfig {
  return JSON.parse(
    readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines", `${id}.json`), "utf8"),
  ) as MachineConfig;
}

const ACIA_STATUS = 0x8004;
const ACIA_DATA = 0x8005;

describe("SWTPC serial terminal", () => {
  it("shows what the ACIA transmits", () => {
    const machine = new Machine(loadConfig("swtpc6800"));
    const terminal = machine.getComponent("terminal")!;

    for (const ch of "HI") machine.bus.writeByte(ACIA_DATA, ch.charCodeAt(0));

    const screen = (terminal as unknown as { getDisplayBuffer(): Uint8Array }).getDisplayBuffer();
    expect(screen[0]).toBe("H".charCodeAt(0));
    expect(screen[1]).toBe("I".charCodeAt(0));
  });

  it("advances the cursor as bytes arrive", () => {
    const machine = new Machine(loadConfig("swtpc6800"));
    const terminal = machine.getComponent("terminal") as unknown as {
      getCursor(): { x: number; y: number };
    };
    expect(terminal.getCursor()).toEqual({ x: 0, y: 0 });

    machine.bus.writeByte(ACIA_DATA, 0x41);
    expect(terminal.getCursor().x).toBe(1);
  });

  it("feeds keyboard bytes back into the ACIA", () => {
    const machine = new Machine(loadConfig("swtpc6800"));
    const terminal = machine.getComponent("terminal") as unknown as {
      sendByte(byte: number): void;
    };

    expect(machine.bus.readByte(ACIA_STATUS) & 0x01).toBe(0); // no receive data yet
    terminal.sendByte(0x5a);
    expect(machine.bus.readByte(ACIA_STATUS) & 0x01).toBe(0x01);
    expect(machine.bus.readByte(ACIA_DATA)).toBe(0x5a);
    expect(machine.bus.readByte(ACIA_STATUS) & 0x01).toBe(0); // consumed
  });

  it("buffers locally when no UART is configured", () => {
    // The 8085 SBC declares a terminal with no `uart`, so the byte has nowhere to go but
    // the terminal's own receive buffer.
    const machine = new Machine(loadConfig("sbc85"));
    const terminal = machine.getComponent("terminal") as unknown as {
      sendByte(byte: number): void;
      hasRxData(): boolean;
      readRxByte(): number;
    };
    terminal.sendByte(0x37);
    expect(terminal.hasRxData()).toBe(true);
    expect(terminal.readRxByte()).toBe(0x37);
  });
});

describe("the SBC-85's terminal on its ports", () => {
  const board = () => {
    const machine = new Machine(loadConfig("sbc85"));
    const terminal = machine.getComponent("terminal") as unknown as { sendByte(byte: number): void; getDisplayBuffer(): Uint8Array };
    return { bus: machine.bus, terminal };
  };
  const STATUS = 0x00;
  const DATA = 0x01;

  it("shows a byte written to its data port", () => {
    const { bus, terminal } = board();

    bus.ioWrite(DATA, 0x48);

    expect(terminal.getDisplayBuffer()[0]).toBe(0x48);
  });

  it("is always ready to be sent to, and says when a key waits to be read", () => {
    const { bus, terminal } = board();
    // Bit 1: room to send. Bit 0: a byte received.
    expect(bus.ioRead(STATUS) & 0x03).toBe(0x02);

    terminal.sendByte(0x41);
    terminal.sendByte(0x42);

    expect(bus.ioRead(STATUS) & 0x03).toBe(0x03);
    expect([bus.ioRead(DATA), bus.ioRead(DATA)]).toEqual([0x41, 0x42]);
    expect(bus.ioRead(STATUS) & 0x03).toBe(0x02);
  });

  it("holds 4,096 keys nobody has read, and loses what is typed after", () => {
    const { bus, terminal } = board();
    for (let n = 0; n < 6000; n++) terminal.sendByte(n & 0xff);

    // Read until the status says nothing waits; no further than everything typed, should it never say so.
    let read = 0;
    while (read < 6000 && (bus.ioRead(STATUS) & 0x01) !== 0) {
      bus.ioRead(DATA);
      read++;
    }
    expect(read).toBe(SERIAL_RECEIVE_QUEUE);
  });

  it("answers at no port where the machine names none, as on the SWTPC, whose terminal is on its ACIA", () => {
    const swtpc = new Machine(loadConfig("swtpc6800"));
    const terminal = swtpc.getComponent("terminal") as unknown as { ioRead(port: number): number | undefined; ioWrite(port: number, value: number): boolean };

    expect([terminal.ioRead(0x00), terminal.ioRead(0x01), terminal.ioWrite(0x01, 0x48)]).toEqual([undefined, undefined, false]);
  });
});

describe("TRS-80 EI printer port at $37E8", () => {
  /** The EI's FDC covers $37E0-$37EF; a printer is added later, so it sits behind it. */
  function makeBus() {
    const bus = new SystemBus();
    bus.addComponent(new WD1771("fdc", { start: "0x37E0", size: "0x10" }));
    const printer = new EpsonMX80("printer", { start: "0x37E8" });
    bus.addComponent(printer);
    return { bus, printer };
  }

  it("delivers a printed byte past the floppy controller", () => {
    // `case 0x08: return true` in the FDC accepted the write and discarded it, and
    // writeByte stops at the first component that returns true.
    const { bus, printer } = makeBus();
    bus.writeByte(0x37e8, "A".charCodeAt(0));
    expect(printer.drainPeripheralOutput()).toEqual({ kind: "printer", bytes: [0x41] });
  });

  it("reads the printer's own status", () => {
    const { bus } = makeBus();
    expect(bus.readByte(0x37e8)).toBe(0x30);
  });

  it("reads open bus at $37E8 when no printer is attached", () => {
    // The FDC used to answer 0x30 here unconditionally — a hardcoded "printer ready" for
    // a printer that was not there. Same value as a real one, which is exactly why the
    // test above cannot tell the two apart on its own.
    const bus = new SystemBus();
    bus.addComponent(new WD1771("fdc", { start: "0x37E0", size: "0x10" }));
    expect(bus.readByte(0x37e8)).toBe(0xff);
  });

  it("still owns its own registers", () => {
    const { bus, printer } = makeBus();
    bus.writeByte(0x37ed, 0x11); // track register
    expect(bus.readByte(0x37ed)).toBe(0x11);
    expect(printer.drainPeripheralOutput()).toBeNull();
  });
});

describe("bus read fall-through", () => {
  it("passes a declined read to the components behind the owner", () => {
    // The mirror of writeByte's long-standing fallback. Without it, a component that
    // declines part of its declared range makes that range read as open bus even when
    // something behind it would answer.
    const bus = new SystemBus();
    const picky = {
      id: "picky",
      type: "test",
      start: 0x2000,
      size: 0x100,
      read: (address: number) => (address === 0x2000 ? 0xaa : undefined),
      write: () => false,
      reset() {},
      getState() { return {}; },
    };
    bus.addComponent(picky);
    bus.addComponent(new GenericRAM("ram", { start: 0x2000, size: 0x100 }));

    bus.writeByte(0x2001, 0x5c);
    expect(bus.readByte(0x2000)).toBe(0xaa); // the owner answered
    expect(bus.readByte(0x2001)).toBe(0x5c); // it declined, so the RAM behind it did
  });

  it("still reads open bus when nothing answers", () => {
    const bus = new SystemBus();
    bus.addComponent({
      id: "silent",
      type: "test",
      start: 0x3000,
      size: 0x10,
      read: () => undefined,
      reset() {},
      getState() { return {}; },
    });
    expect(bus.readByte(0x3000)).toBe(0xff);
  });
});

/*
 * What comes in on a serial line waits for the program to read it. The chips
 * hold one byte; the queue behind it is the emulator's, for a paste. Nothing
 * fed it but a key at a time, and it had no end. The Terminal panel and an
 * agent now type into it as fast as they like, whether the machine runs or not.
 */
describe("a serial receiver nobody reads", () => {
  it("holds 4,096 bytes behind the one in the TRS-80's RS-232 board, and loses what comes after", () => {
    const uart = new Trs80UART("uart", {});
    for (let n = 0; n < 6000; n++) uart.putInputByte(n & 0xff);

    const read: number[] = [];
    while ((uart.ioRead(0xe9)! & 0x01) !== 0) read.push(uart.ioRead(0xe8)!);

    expect(read).toHaveLength(1 + SERIAL_RECEIVE_QUEUE);
    // The first to come in are the ones kept, in order.
    expect(read.slice(0, 3)).toEqual([0, 1, 2]);
    expect(read.at(-1)).toBe(SERIAL_RECEIVE_QUEUE & 0xff);
  });

  it("says a byte was lost, as the board does: the overrun bit of its status", () => {
    const uart = new Trs80UART("uart", {});
    for (let n = 0; n < 6000; n++) uart.putInputByte(0x41);

    expect(uart.ioRead(0xe9)! & 0x04).toBe(0x04);
  });

  it("holds as many behind the one in the ACIA", () => {
    const machine = new Machine(loadConfig("swtpc6800"));
    const acia = machine.getComponent("acia") as unknown as { receiveFromExternal(byte: number): void };
    for (let n = 0; n < 6000; n++) acia.receiveFromExternal(n & 0xff);

    const read: number[] = [];
    while ((machine.bus.readByte(ACIA_STATUS) & 0x01) !== 0) read.push(machine.bus.readByte(ACIA_DATA));

    expect(read).toHaveLength(1 + SERIAL_RECEIVE_QUEUE);
    expect(read.slice(0, 3)).toEqual([0, 1, 2]);
  });
});
