/**
 * The SDK-85's chips on the 8085's interrupt lines.
 *
 * The board wires the 8279's interrupt request to RST 5.5, which is how its
 * monitor waits for a key, and the 8155's TIMER OUT to TRAP, which is how it
 * single-steps. Neither chip could reach the CPU: the 8279 asked for nothing,
 * and the timer ran out with no output.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import { Chip8155 } from "@/tools/ide/lib/core/emulator/components/chips/chip-8155";
import { Chip8279 } from "@/tools/ide/lib/core/emulator/components/chips/chip-8279";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

registerAllPlugins();

const sdk85 = () => new Machine(JSON.parse(readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/sdk85.json"), "utf8")) as MachineConfig);

/** A program in the board's RAM at 2000H, with the CPU at its start. */
function load(machine: Machine, bytes: number[]) {
  bytes.forEach((byte, offset) => machine.bus.writeByte(0x2000 + offset, byte));
  machine.getCpu().pc = 0x2000;
}
/** Run until the CPU takes an interrupt, or `limit` instructions have gone by with none. */
function runToInterrupt(machine: Machine, limit: number): number | null {
  for (let step = 0; step < limit; step++) {
    machine.stepInstruction();
    if (machine.takeInterrupt()) return step + 1;
  }
  return null;
}
type Keys = { keyDown(row: number, code: number): unknown };

describe("a key on the SDK-85's keypad", () => {
  // MVI A,0EH ; SIM ; EI ; HLT: unmask RST 5.5 alone, turn interrupts on, and wait.
  const WAIT_FOR_A_KEY = [0x3e, 0x0e, 0x30, 0xfb, 0x76];

  it("interrupts a program that waits for one, at the RST 5.5 vector", () => {
    const machine = sdk85();
    load(machine, WAIT_FOR_A_KEY);
    // Nothing pressed: the program reaches its HLT and stays there.
    expect(runToInterrupt(machine, 20)).toBeNull();
    expect(machine.getCpu().halted).toBe(true);

    (machine.getComponent("display-ctrl") as unknown as Keys).keyDown(0, 0x05);

    expect(runToInterrupt(machine, 2)).not.toBeNull();
    expect(machine.getCpu().pc).toBe(0x002c);
    expect(machine.getCpu().halted).toBe(false);
  });

  it("stops asking once the key has been read", () => {
    const machine = sdk85();
    const cpu = machine.getCpu() as unknown as { mask55: boolean; setState(state: Record<string, unknown>): void; handleInterrupts(): number };
    (machine.getComponent("display-ctrl") as unknown as Keys).keyDown(0, 0x05);
    cpu.mask55 = false;
    cpu.setState({ inte: true });

    // The 8279's data register, at 1800H on the board: the key is taken.
    expect(machine.bus.readByte(0x1800)).toBe(0x05);

    expect(cpu.handleInterrupts()).toBe(0);
  });

  it("is not the CPU's INTR: a program with RST 5.5 masked is left alone", () => {
    const machine = sdk85();
    // EI ; HLT, with the masks as reset leaves them.
    load(machine, [0xfb, 0x76]);
    (machine.getComponent("display-ctrl") as unknown as Keys).keyDown(0, 0x05);

    expect(runToInterrupt(machine, 20)).toBeNull();
    expect(machine.bus.checkInterrupts()).toBe(false);
  });
});

describe("the SDK-85's timer", () => {
  /** Count 40 clocks in a pulse mode, and start: the 8155's count at ports 24H and 25H, its command at 20H. */
  function startTimer(machine: Machine, mode: number) {
    machine.bus.ioWrite(0x24, 40);
    machine.bus.ioWrite(0x25, mode);
    machine.bus.ioWrite(0x20, 0xc0);
  }

  it("traps the program when it runs out: non-maskable, at 0024H", () => {
    const machine = sdk85();
    load(machine, new Array(64).fill(0x00)); // NOPs, four clocks each
    startTimer(machine, 0x80); // one pulse at the terminal count

    const taken = runToInterrupt(machine, 40);

    // Forty clocks is ten NOPs.
    expect(taken).toBe(10);
    expect(machine.getCpu().pc).toBe(0x0024);
  });

  it("traps once for a count that runs once", () => {
    const machine = sdk85();
    load(machine, new Array(64).fill(0x00));
    startTimer(machine, 0x80);
    runToInterrupt(machine, 40);
    load(machine, new Array(64).fill(0x00));

    expect(runToInterrupt(machine, 40)).toBeNull();
  });

  it("traps again at each terminal count of a count that starts itself again", () => {
    const machine = sdk85();
    load(machine, new Array(64).fill(0x00));
    startTimer(machine, 0xc0); // pulses, reloading

    expect(runToInterrupt(machine, 40)).not.toBeNull();
    load(machine, new Array(64).fill(0x00));
    expect(runToInterrupt(machine, 40)).not.toBeNull();
  });
});

describe("the two chips on a board that wires them to no line", () => {
  it("ask the CPU for nothing", () => {
    const io = new Chip8155("io", { start: "0x2000", size: "0x0100" });
    io.ioWrite(0x24, 4);
    io.ioWrite(0x25, 0x80);
    io.ioWrite(0x20, 0xc0);
    io.tick(8);
    const keys = new Chip8279("keys", { start: "0x1800", size: "0x0800" });
    keys.keyDown(0, 0x05);

    expect([io.interruptLine, io.interruptRequest(), keys.interruptLine, keys.interruptRequest()]).toEqual([undefined, false, undefined, false]);
  });

  it("refuse a line the CPU has not got", () => {
    expect(() => new Chip8279("keys", { start: "0x1800", size: "0x0800", interruptLine: "rst85" })).toThrow(/rst85/);
    expect(() => new Chip8155("io", { start: "0x2000", size: "0x0100", timerOut: "irq" })).toThrow(/irq/);
  });
});
