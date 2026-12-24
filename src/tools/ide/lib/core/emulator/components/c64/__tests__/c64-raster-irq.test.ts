/**
 * The VIC's raster interrupt, and how a program answers it.
 *
 * The line that asks the 6502 for an interrupt is held until the program
 * says it has seen it. Here it was dropped the moment anything looked:
 *
 * - The processor asked every source after every instruction, its I flag set
 *   or not, and the VIC forgot its match on being asked. A match while
 *   interrupts were held off, inside another handler say, was gone.
 * - The same asking cleared the bit a program reads at D019, so one that
 *   waits on that bit never saw it.
 * - Writing D019 acknowledged nothing.
 *
 * A match is now latched until D019 is written with its bit set. The usual
 * ways to do that in one instruction, ASL, LSR, INC or DEC D019, work by an
 * accident of the processor: before it writes the new value it writes the
 * old one back, and it is that first write, with the bit still set, that
 * acknowledges. The 6502 here now writes twice, as the NMOS part does.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import { M6502 } from "@/tools/ide/lib/cpu/m6502/emulator";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { VicIISimple } from "@/tools/ide/lib/core/emulator/components/c64/vic-ii-simple";
import type { Bus, RomLoadable } from "@/tools/ide/lib/types/emulator";

registerAllPlugins();

const CONFIG = JSON.parse(readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/c64.json"), "utf8")) as MachineConfig;
const PROGRAM = 0xc000;
const HANDLER = 0xc100;
/** Where the handler counts its calls. */
const CALLS = 0x02;
/** One frame of the NTSC machine, which is the clock this C64 has: 263 lines of 65 cycles. */
const FRAME = 263 * 65;

/** A C64 whose KERNAL is only its vectors: reset to the program, IRQ to the handler. */
function c64(program: number[], handler: number[] = [0x40]): Machine {
  const machine = new Machine(CONFIG);
  const kernal = new Uint8Array(0x2000).fill(0xea);
  kernal.set([PROGRAM & 0xff, PROGRAM >> 8, HANDLER & 0xff, HANDLER >> 8], 0x1ffc);
  (machine.getComponent("kernal") as unknown as RomLoadable).loadFromBuffer(kernal);
  machine.reset();
  program.forEach((byte, offset) => machine.bus.writeByte(PROGRAM + offset, byte));
  handler.forEach((byte, offset) => machine.bus.writeByte(HANDLER + offset, byte));
  machine.getCpu().setRegister("pc", PROGRAM);
  return machine;
}
const pcOf = (machine: Machine) => machine.getCpu().getState().pc as number;
/** Step until the program is at `address`, for a frame and a half at most. */
function runTo(machine: Machine, address: number): boolean {
  for (let cycles = 0; cycles < FRAME * 1.5; cycles += machine.step()) if (pcOf(machine) === address) return true;
  return pcOf(machine) === address;
}
const steps = (machine: Machine, count: number) => {
  for (let i = 0; i < count; i++) machine.step();
};

// Interrupts held off, the raster interrupt asked for at line 32, and then a wait until line 40.
const SETUP_AND_WAIT = [
  0x78, //             SEI
  0xa9, 0x01, 0x8d, 0x1a, 0xd0, // LDA #1 : STA $D01A   the raster interrupt, on
  0xa9, 0x20, 0x8d, 0x12, 0xd0, // LDA #32 : STA $D012  at line 32
  0xa9, 0x1b, 0x8d, 0x11, 0xd0, // LDA #$1B : STA $D011 (the line's ninth bit clear)
  0xad, 0x12, 0xd0, // wait: LDA $D012
  0xc9, 0x28, //             CMP #40
  0xd0, 0xf9, //             BNE wait
];
const CLI_AT = PROGRAM + SETUP_AND_WAIT.length;
const THEN_IDLE = [0x58, 0xea, 0xea, 0x4c, (CLI_AT + 3) & 0xff, (CLI_AT + 3) >> 8]; // CLI : NOP : NOP : idle: JMP idle
/** A handler that counts its call, acknowledges with `acknowledge`, and returns. */
const counting = (acknowledge: number[]) => [0xe6, CALLS, ...acknowledge, 0x40]; // INC $02 : … : RTI
const STA_D019 = [0xa9, 0x01, 0x8d, 0x19, 0xd0]; // LDA #1 : STA $D019

describe("a raster match while interrupts are held off", () => {
  it("is still asked for when they are let through", () => {
    const machine = c64([...SETUP_AND_WAIT, ...THEN_IDLE], counting(STA_D019));
    expect(runTo(machine, CLI_AT)).toBe(true);
    expect(machine.bus.readByte(CALLS)).toBe(0);

    // The CLI, and the handler's four instructions.
    steps(machine, 6);

    expect(machine.bus.readByte(CALLS)).toBe(1);
  });

  it("is answered once: the handler's write to D019 lets the line go", () => {
    const machine = c64([...SETUP_AND_WAIT, ...THEN_IDLE], counting(STA_D019));
    runTo(machine, CLI_AT);

    // A few lines' worth, and no new match in them.
    steps(machine, 200);

    expect(machine.bus.readByte(CALLS)).toBe(1);
    expect(machine.bus.readByte(0xd019) & 0x01).toBe(0);
  });

  it("goes on asking a handler that never says it has seen it", () => {
    const machine = c64([...SETUP_AND_WAIT, ...THEN_IDLE], counting([]));
    runTo(machine, CLI_AT);

    steps(machine, 60);

    expect(machine.bus.readByte(CALLS)).toBeGreaterThan(10);
  });
});

describe("acknowledging in one instruction", () => {
  it.each([
    ["ASL", 0x0e],
    ["LSR", 0x4e],
    ["INC", 0xee],
    ["DEC", 0xce],
  ])("%s $D019 lets the line go, by the old value it writes back first", (_name, opcode) => {
    const machine = c64([...SETUP_AND_WAIT, ...THEN_IDLE], counting([opcode, 0x19, 0xd0]));
    runTo(machine, CLI_AT);

    steps(machine, 200);

    expect(machine.bus.readByte(CALLS)).toBe(1);
  });
});

describe("a program that waits on D019 with the interrupt off", () => {
  const WAIT = [
    0x58, //                         CLI
    0xa9, 0x20, 0x8d, 0x12, 0xd0, // LDA #32 : STA $D012
    0xad, 0x19, 0xd0, //       wait: LDA $D019
    0x29, 0x01, //                   AND #1
    0xf0, 0xf9, //                   BEQ wait
    0x85, 0x03, //                   STA $03     it was seen
    0x8d, 0x19, 0xd0, //             STA $D019   and is acknowledged
    0xad, 0x19, 0xd0, 0x85, 0x04, // LDA $D019 : STA $04
    0x4c, 0x17, 0xc0, //       done: JMP done
  ];

  it("sees the match, and no interrupt is taken for it", () => {
    const machine = c64(WAIT, counting(STA_D019));

    expect(runTo(machine, PROGRAM + 0x17)).toBe(true);

    expect(machine.bus.readByte(0x03)).toBe(1);
    expect(machine.bus.readByte(0x04) & 0x01).toBe(0);
    expect(machine.bus.readByte(CALLS)).toBe(0);
  });
});

describe("a 6502 instruction that changes a byte of memory", () => {
  // INC, DEC and the four shifts, on memory: read, write the old value, write the new.
  function writesOf(code: number[], before: number): number[] {
    const memory = new Uint8Array(0x10000);
    const writes: number[] = [];
    const bus = {
      readByte: (address: number) => memory[address & 0xffff],
      writeByte: (address: number, value: number) => {
        if ((address & 0xffff) === 0x4000) writes.push(value & 0xff);
        memory[address & 0xffff] = value & 0xff;
      },
      readWord: (address: number) => memory[address & 0xffff] | (memory[(address + 1) & 0xffff] << 8),
      writeWord: () => {},
      ioRead: () => 0xff,
      ioWrite: () => {},
      checkInterrupts: () => false,
      checkNmi: () => false,
      getComponent: () => undefined,
      getComponents: () => [],
      tick: () => {},
    } as unknown as Bus;
    const cpu = new M6502("cpu", bus);
    memory.set(code, 0x0200);
    memory[0x4000] = before;
    cpu.regs.pc = 0x0200;
    cpu.regs.a = 0x07;
    cpu.step();
    return writes;
  }

  it.each([
    ["INC $4000", [0xee, 0x00, 0x40], 0x41, [0x41, 0x42]],
    ["DEC $4000", [0xce, 0x00, 0x40], 0x41, [0x41, 0x40]],
    ["ASL $4000", [0x0e, 0x00, 0x40], 0x41, [0x41, 0x82]],
    ["LSR $4000", [0x4e, 0x00, 0x40], 0x41, [0x41, 0x20]],
    ["ROL $4000", [0x2e, 0x00, 0x40], 0x41, [0x41, 0x82]],
    ["ROR $4000", [0x6e, 0x00, 0x40], 0x40, [0x40, 0x20]],
  ])("%s writes the byte back as it was, and then as it is to be", (_name, code, before, written) => {
    expect(writesOf(code, before)).toEqual(written);
  });

  it("writes once where it only stores", () => {
    expect(writesOf([0x8d, 0x00, 0x40], 0x41)).toEqual([0x07]); // STA $4000
  });
});

describe("what D019 reads", () => {
  /** A VIC that has just matched its raster line. */
  function matched(enabled: boolean): VicIISimple {
    const vic = new VicIISimple("vic", { start: 0xd000, size: 0x400 });
    vic.write(0xd012, 1);
    vic.write(0xd01a, enabled ? 0x01 : 0x00);
    vic.tick(65);
    return vic;
  }

  it("has bit 7 with the match when the raster interrupt is on: the VIC is asking", () => {
    // What a handler shared with the CIA tests, with BIT $D019 and BMI.
    expect(matched(true).read(0xd019)).toBe(0x81);
  });

  it("has the match alone when it is off", () => {
    expect(matched(false).read(0xd019)).toBe(0x01);
  });

  it("has neither once the match is acknowledged", () => {
    const vic = matched(true);
    vic.write(0xd019, 0x01);

    expect(vic.read(0xd019)).toBe(0x00);
  });
});

describe("the raster's count of lines", () => {
  const line = (vic: VicIISimple) => vic.read(0xd012)! | ((vic.read(0xd011)! & 0x80) << 1);

  it("is an NTSC machine's by default, as the clock is: 263 lines of 65 cycles", () => {
    // It was 312 lines of 63, a PAL machine's, on a clock of 1,022,727 Hz.
    const vic = new VicIISimple("vic", { start: 0xd000, size: 0x400 });

    vic.tick(65 * 262);
    expect(line(vic)).toBe(262);
    vic.tick(64);
    expect(line(vic)).toBe(262);
    vic.tick(1);
    expect(line(vic)).toBe(0);
  });

  it("is a PAL machine's where the machine says so", () => {
    const vic = new VicIISimple("vic", { start: 0xd000, size: 0x400, cyclesPerScanline: 63, totalScanlines: 312 });

    vic.tick(63 * 311);
    expect(line(vic)).toBe(311);
    vic.tick(63);
    expect(line(vic)).toBe(0);
  });
});
