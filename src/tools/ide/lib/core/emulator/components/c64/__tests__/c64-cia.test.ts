/**
 * The 6526's timers and registers, and which of the 6510's lines each of a
 * C64's two pulls.
 *
 * From C64-Wiki's CIA page (fetched): "CIA1 is connected to the IRQ-Line"
 * and "CIA2 is connected to the NMI-Line"; a read of the interrupt register
 * has bit 7 set when "at least one bit of INT MASK and INT DATA is set in
 * both registers"; control bit 3 is "Timer stops after underflow"; bit 4 is
 * "Load latch into the timer once"; and timer B counts "underflow of timer
 * A" when control B's bits 6 and 5 are 10. That the control registers read
 * back, with bit 4 as 0, is the 6526's data sheet, from memory.
 *
 * Both chips here asked for an IRQ. The control registers read 0. A timer
 * ran on after it had run out whatever bit 3 said, counted only the clock,
 * and with a latch shorter than an instruction fell further behind zero on
 * every one.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { CIA6526 } from "@/tools/ide/lib/core/emulator/components/c64/cia-6526";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { RomLoadable } from "@/tools/ide/lib/types/emulator";

registerAllPlugins();

const BASE = 0xdc00;
const TA_LO = BASE + 4;
const TA_HI = BASE + 5;
const TB_LO = BASE + 6;
const TB_HI = BASE + 7;
const ICR = BASE + 0x0d;
const CRA = BASE + 0x0e;
const CRB = BASE + 0x0f;

const cia = (config: Record<string, unknown> = {}) => new CIA6526("cia", { start: BASE, size: 0x100, ...config });
const timerA = (chip: CIA6526) => chip.read(TA_LO)! | (chip.read(TA_HI)! << 8);
const timerB = (chip: CIA6526) => chip.read(TB_LO)! | (chip.read(TB_HI)! << 8);
function loadA(chip: CIA6526, latch: number): void {
  chip.write(TA_LO, latch & 0xff);
  chip.write(TA_HI, latch >> 8);
}

describe("a 6526's control registers", () => {
  it("read back what was written, but for the bit that loads the timer", () => {
    // They read 0: INC $DC0E, or any read, change and write back, cleared the rest.
    const chip = cia();
    chip.write(CRA, 0x19);
    chip.write(CRB, 0x51);

    expect([chip.read(CRA), chip.read(CRB)]).toEqual([0x09, 0x41]);
  });
});

describe("a 6526's interrupt register", () => {
  it("has bit 7 with a source that is enabled, and not with one that is not", () => {
    const enabled = cia();
    enabled.write(ICR, 0x81);
    loadA(enabled, 10);
    enabled.write(CRA, 0x01);
    enabled.tick(20);
    expect(enabled.read(ICR)).toBe(0x81);

    const masked = cia();
    loadA(masked, 10);
    masked.write(CRA, 0x01);
    masked.tick(20);
    expect(masked.read(ICR)).toBe(0x01);
  });

  it("is cleared by the read, and not by a debugger's look", () => {
    const chip = cia();
    chip.write(ICR, 0x81);
    loadA(chip, 10);
    chip.write(CRA, 0x01);
    chip.tick(20);

    expect(chip.peek(ICR)).toBe(0x81);
    expect(chip.read(ICR)).toBe(0x81);
    expect(chip.read(ICR)).toBe(0x00);
  });
});

describe("a 6526 timer", () => {
  it("takes its latch when the high byte is written while it is stopped", () => {
    // The counter kept what it had until the timer was forced to load.
    const chip = cia();
    loadA(chip, 0x1234);

    expect(timerA(chip)).toBe(0x1234);
  });

  it("keeps counting from where it is when the latch is written while it runs", () => {
    const chip = cia();
    loadA(chip, 1000);
    chip.write(CRA, 0x01);
    chip.tick(100);
    loadA(chip, 5000);

    expect(timerA(chip)).toBe(900);
  });

  it("stops when it runs out in one-shot mode, with its latch loaded and its start bit clear", () => {
    const chip = cia();
    loadA(chip, 100);
    chip.write(CRA, 0x09);
    chip.tick(150);

    expect([timerA(chip), chip.read(CRA), chip.read(ICR)! & 0x01]).toEqual([100, 0x08, 1]);
    chip.tick(1000);
    expect([timerA(chip), chip.read(ICR)! & 0x01]).toEqual([100, 0]);
  });

  it("starts again from its latch when it runs out in continuous mode", () => {
    const chip = cia();
    loadA(chip, 100);
    chip.write(CRA, 0x01);
    chip.tick(130);

    expect([timerA(chip), chip.read(CRA)]).toEqual([70, 0x01]);
  });

  it("is within its latch after a tick longer than several of its periods", () => {
    // The latch was added once: with one of 2 and an instruction of 7 cycles the counter fell below zero and stayed there.
    const chip = cia();
    loadA(chip, 2);
    chip.write(CRA, 0x01);
    for (let i = 0; i < 50; i++) chip.tick(7);

    expect(timerA(chip)).toBeGreaterThan(0);
    expect(timerA(chip)).toBeLessThanOrEqual(2);
  });

  it("counts the other one running out, as timer B set to", () => {
    const chip = cia();
    loadA(chip, 100);
    chip.write(TB_LO, 3);
    chip.write(TB_HI, 0);
    chip.write(CRB, 0x41); // count timer A's underflows
    chip.write(CRA, 0x01);

    chip.tick(100);
    chip.tick(100);
    expect([timerB(chip), chip.read(ICR)! & 0x02]).toEqual([1, 0]);
    chip.tick(100);
    expect(chip.read(ICR)! & 0x02).toBe(0x02);
  });

  it("does not count the clock while it is set to count the CNT pin, which nothing here moves", () => {
    const chip = cia();
    loadA(chip, 100);
    chip.write(CRA, 0x21);
    chip.tick(500);

    expect(timerA(chip)).toBe(100);
  });
});

describe("which line a 6526 pulls", () => {
  it("is IRQ unless its config says NMI, and never both", () => {
    const one = cia();
    const two = cia({ irqLine: "nmi" });

    expect([typeof one.interruptRequest, typeof one.nmiRequest]).toEqual(["function", "undefined"]);
    expect([typeof two.interruptRequest, typeof two.nmiRequest]).toEqual(["undefined", "function"]);
  });

  describe("on a C64", () => {
    const CONFIG = JSON.parse(readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/c64.json"), "utf8")) as MachineConfig;
    const PROGRAM = 0xc000;
    const NMI = 0xc100;
    const IRQ = 0xc200;

    /** A C64 whose KERNAL is only its vectors, running `program` with interrupts held off. */
    function c64(program: number[]): Machine {
      const machine = new Machine(CONFIG);
      const kernal = new Uint8Array(0x2000).fill(0xea);
      kernal.set([NMI & 0xff, NMI >> 8, PROGRAM & 0xff, PROGRAM >> 8, IRQ & 0xff, IRQ >> 8], 0x1ffa);
      (machine.getComponent("kernal") as unknown as RomLoadable).loadFromBuffer(kernal);
      machine.reset();
      program.forEach((byte, offset) => machine.bus.writeByte(PROGRAM + offset, byte));
      // Each handler stays where it is entered.
      machine.bus.writeByte(NMI, 0x4c);
      machine.bus.writeByte(NMI + 1, NMI & 0xff);
      machine.bus.writeByte(NMI + 2, NMI >> 8);
      machine.bus.writeByte(IRQ, 0x4c);
      machine.bus.writeByte(IRQ + 1, IRQ & 0xff);
      machine.bus.writeByte(IRQ + 2, IRQ >> 8);
      machine.getCpu().setRegister("pc", PROGRAM);
      return machine;
    }
    /** SEI, a timer A of 64 cycles on the CIA at `base`, its interrupt on, and a loop. */
    const timerOn = (base: number) => [
      0x78, //                                   SEI
      0xa9, 0x40, 0x8d, 0x04, base, //           LDA #$40 : STA base+4
      0xa9, 0x00, 0x8d, 0x05, base, //           LDA #0   : STA base+5
      0xa9, 0x81, 0x8d, 0x0d, base, //           LDA #$81 : STA base+13
      0xa9, 0x01, 0x8d, 0x0e, base, //           LDA #1   : STA base+14
      0x4c, 0x15, 0xc0, //                       loop: JMP loop
    ];
    const whereAfter = (machine: Machine, steps: number) => {
      for (let i = 0; i < steps; i++) machine.step();
      return (machine.getCpu().getState().pc as number) & 0xff00;
    };

    it("is NMI for CIA 2: its timer gets through with interrupts held off, to the vector at FFFA", () => {
      expect(whereAfter(c64(timerOn(0xdd)), 60)).toBe(NMI);
    });

    it("is IRQ for CIA 1: with interrupts held off its timer waits", () => {
      expect(whereAfter(c64(timerOn(0xdc)), 60)).toBe(PROGRAM);
    });
  });
});
