/**
 * Writing a CPU register by name, and restoring a whole register file.
 *
 * Neither worked. The worker did both by reflection over the emulator object —
 * `if (key in cpu) cpu[key] = value` — and every one of these CPUs keeps its register file
 * in a sub-object, so `key in cpu` was false for every register name. handleWriteRegister
 * was a no-op for anything but `pc`, and a savestate restored the program counter and
 * nothing else: every other register came back as whatever the machine happened to hold.
 *
 * The reflection also had a trapdoor. `private setReg16` on the Z80 is private only at
 * compile time, so the probe `typeof cpu["setReg16"] === "function"` found it and called it
 * with a register NAME against a numeric switch, which matched nothing and returned
 * silently. Any properly named setter added later would have been shadowed by it.
 */
import { SystemBus } from "@/tools/ide/lib/core/emulator/bus";
import { GenericRAM } from "@/tools/ide/lib/core/emulator/components/generic/ram";
import { Z80 } from "@/tools/ide/lib/cpu/z80/emulator";
import { I8080 } from "@/tools/ide/lib/cpu/i8080/emulator";
import { I8085 } from "@/tools/ide/lib/cpu/i8085/emulator";
import { M6502 } from "@/tools/ide/lib/cpu/m6502/emulator";
import { M6800CPU } from "@/tools/ide/lib/cpu/m6800/emulator";
import type { CpuComponent } from "@/tools/ide/lib/types/emulator";

function bus() {
  const b = new SystemBus();
  b.addComponent(new GenericRAM("ram", { start: 0x0000, size: 0x10000 }));
  return b;
}

const CPUS: { name: string; make: () => CpuComponent; registers: string[] }[] = [
  { name: "Z80", make: () => new Z80("cpu", bus()), registers: ["a", "b", "c", "h", "l", "ix", "iy", "sp", "pc", "i"] },
  { name: "8080", make: () => new I8080("cpu", bus()), registers: ["a", "b", "c", "d", "e", "h", "l", "sp", "pc"] },
  { name: "8085", make: () => new I8085("cpu", bus()), registers: ["a", "b", "c", "d", "e", "h", "l", "sp", "pc"] },
  { name: "6502", make: () => new M6502("cpu", bus()), registers: ["a", "x", "y", "sp", "p", "pc"] },
  { name: "6800", make: () => new M6800CPU("cpu", bus()), registers: ["a", "b", "ix", "sp", "pc", "ccr"] },
];

describe.each(CPUS)("$name register access", ({ make, registers }) => {
  it("writes every register it reports", () => {
    const cpu = make();
    for (const name of registers) {
      expect(cpu.setRegister(name, 0x12)).toBe(true); // name
      expect(cpu.getState()[name]).toBe(0x12); // name
    }
  });

  it("accepts a register name in any case", () => {
    const cpu = make();
    expect(cpu.setRegister(registers[0].toUpperCase(), 0x34)).toBe(true);
    expect(cpu.getState()[registers[0]]).toBe(0x34);
  });

  it("reports an unknown register instead of silently doing nothing", () => {
    // The old chain had no way to say "there is no such register" — every path ended in a
    // silent return, so a typo in the debugger looked exactly like a successful write.
    expect(make().setRegister("zz", 1)).toBe(false);
  });

  it("round-trips its whole state", () => {
    const cpu = make();
    for (const [i, name] of registers.entries()) cpu.setRegister(name, 0x10 + i);
    const saved = cpu.getState();

    const restored = make();
    restored.setState(saved);
    expect(restored.getState()).toEqual(saved);
  });

  it("masks a value to the register's width", () => {
    const cpu = make();
    cpu.setRegister("pc", 0x12345);
    expect(cpu.getState().pc).toBe(0x2345);
  });
});

describe("Z80 register pairs", () => {
  it("writes a pair through to its component bytes", () => {
    // setReg16 existed but took a numeric index; the worker called it with the string
    // "bc", so the switch matched nothing at all.
    const cpu = new Z80("cpu", bus());
    expect(cpu.setRegister("bc", 0x1234)).toBe(true);
    expect(cpu.getState().b).toBe(0x12);
    expect(cpu.getState().c).toBe(0x34);
  });

  it("writes the index-register halves", () => {
    const cpu = new Z80("cpu", bus());
    cpu.setRegister("ix", 0x0000);
    cpu.setRegister("ixh", 0xab);
    expect(cpu.getState().ix).toBe(0xab00);
  });

  it("restores the shadow set and the interrupt flip-flops", () => {
    const cpu = new Z80("cpu", bus());
    cpu.setRegister("a_", 0x5a);
    cpu.setRegister("iff1", 1);
    cpu.setRegister("im", 2);
    const saved = cpu.getState();

    const restored = new Z80("cpu", bus());
    restored.setState(saved);
    expect(restored.getState().a_).toBe(0x5a);
    expect(restored.getState().iff1).toBe(true);
    expect(restored.getState().im).toBe(2);
  });
});

describe("8085 interrupt state", () => {
  it("survives a state round-trip", () => {
    // The 8085 inherits the 8080's setState; without an override its masks and serial pins
    // came back at their reset values.
    const cpu = new I8085("cpu", bus());
    cpu.setRst55(true);
    cpu.setRst75(true);
    cpu.mask65 = false;
    cpu.sid = true;
    const saved = cpu.getState();

    const restored = new I8085("cpu", bus());
    restored.setState(saved);
    expect(restored.getState()).toEqual(saved);
  });
});

describe("6510 port", () => {
  it("is writable as a register and survives a round-trip", () => {
    const cpu = new M6502("cpu", bus(), "6510");
    expect(cpu.setRegister("ioDirection", 0x2f)).toBe(true);
    expect(cpu.setRegister("ioPort", 0x35)).toBe(true);
    expect(cpu.getPortLines() & 0x07).toBe(0x05);

    const restored = new M6502("cpu", bus(), "6510");
    restored.setState(cpu.getState());
    expect(restored.getPortLines()).toBe(cpu.getPortLines());
  });
});
