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
    // A value a flags register can hold whole: the 6800's has its top two bits always set.
    const cpu = make();
    for (const name of registers) {
      expect(cpu.setRegister(name, 0xd2)).toBe(true); // name
      expect(cpu.getState()[name]).toBe(0xd2); // name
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

  it.each(["constructor", "__proto__", "toString", "hasOwnProperty"])("has no register called %s, which every object has", (name) => {
    // The name was looked up on a plain object, and a plain object has
    // these. The write was let through: a 0 was stored on the register file
    // under that name, and the caller was told the register was set.
    const cpu = make();
    const before = cpu.getState();
    const file = (cpu as unknown as { regs?: object; registers?: object }).regs ?? (cpu as unknown as { registers: object }).registers;

    expect(cpu.setRegister(name, 1)).toBe(false);
    expect(Object.hasOwn(file, name)).toBe(false);
    expect(cpu.getState()).toEqual(before);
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

describe("the bits of a flags register that are not flags", () => {
  // In the 8080's F, bit 1 is always 1 and bits 3 and 5 always 0; in the
  // 6800's CCR, bits 6 and 7 are always 1. PUSH PSW and TPA keep to that. A
  // register written by name, or a state put back, stored the byte as given.
  it.each([["8080", () => new I8080("cpu", bus())], ["8085", () => new I8085("cpu", bus())]] as const)("are kept in the %s's F, written by name or restored", (_name, make) => {
    const cpu = make();

    cpu.setRegister("f", 0x00);
    expect(cpu.getState().f).toBe(0x02);
    cpu.setRegister("f", 0xff);
    expect(cpu.getState().f).toBe(0xd7);
    cpu.setState({ f: 0x28 });
    expect(cpu.getState().f).toBe(0x02);
  });

  it("are kept in the 6800's CCR, written by name or restored", () => {
    const cpu = new M6800CPU("cpu", bus());

    cpu.setRegister("ccr", 0x00);
    expect(cpu.getState().ccr).toBe(0xc0);
    cpu.setRegister("ccr", 0x15);
    expect(cpu.getState().ccr).toBe(0xd5);
    cpu.setState({ ccr: 0x01 });
    expect(cpu.getState().ccr).toBe(0xc1);
  });
});

describe("an 8080 state saved just after EI", () => {
  // EI takes effect after the instruction that follows it, and what was
  // waiting was no part of the state: saved between the two, the state came
  // back with interrupts off for good, and `EI; HLT` never woke.
  const EI = 0xfb;
  const NOP = 0x00;
  function afterEi(make: () => I8080) {
    const memory = bus();
    memory.writeByte(0, EI);
    memory.writeByte(1, NOP);
    const cpu = make();
    cpu.setBus(memory);
    cpu.step();
    return { cpu, memory };
  }

  it.each([["8080", () => new I8080("cpu", bus())], ["8085", () => new I8085("cpu", bus())]] as const)("enables interrupts after the next instruction, on the %s it is put back into", (_name, make) => {
    const { cpu, memory } = afterEi(make);
    expect(cpu.getState().inte).toBe(false);

    const restored = make();
    restored.setBus(memory);
    restored.setState(cpu.getState());
    restored.step();

    expect(restored.getState().inte).toBe(true);
  });

  it("does not leave its EI behind in a machine that then loads a state with interrupts off", () => {
    // The state is of a machine that had not run EI: what this one was waiting to do is not its.
    const { cpu } = afterEi(() => new I8080("cpu", bus()));
    const quiet = new I8080("cpu", bus()).getState();

    cpu.setState({ ...quiet, pc: 1 });
    cpu.step();

    expect(cpu.getState().inte).toBe(false);
  });

  it("is not left waiting by a state from before this was saved, which has no word of it", () => {
    const { cpu } = afterEi(() => new I8080("cpu", bus()));
    const old: Record<string, unknown> = { ...new I8080("cpu", bus()).getState(), pc: 1 };
    delete old.eiPending;

    cpu.setState(old);
    cpu.step();

    expect(cpu.getState().inte).toBe(false);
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
