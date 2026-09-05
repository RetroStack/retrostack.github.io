/**
 * The Intel 8085 core.
 *
 * It was the only CPU in the tool without a suite of its own. Everything it
 * shares with the 8080 - registers, arithmetic, the Intel syntax profile - is
 * covered by `i8080.test.ts`; what is asserted here is only what the 8085 adds:
 * RIM and SIM, the four extra interrupt lines with their priority order, the
 * SID/SOD serial pins, and the state that has to survive a savestate.
 *
 * `handleInterrupts()` is driven directly rather than through a machine loop.
 * It is the seam the emulator calls between instructions, and calling it is the
 * only way to assert priority without booting a machine that needs a ROM.
 */
import { I8085 } from "@/tools/ide/lib/cpu/i8085/emulator";
import { I8085OpcodeTable } from "@/tools/ide/lib/cpu/i8085/assembler";
import { cpuDefinition } from "@/tools/ide/lib/cpu/i8085";
import type { Bus } from "@/tools/ide/lib/types/emulator";

type TestBus = Bus & { memory: Uint8Array; setInterrupt(): void };

/**
 * A memory-only bus. Deliberately a local copy rather than a shared helper:
 * `i8080.test.ts` has its own, and the two suites should be able to diverge.
 */
function createTestBus(): TestBus {
  const memory = new Uint8Array(65536);
  const io = new Uint8Array(256);
  let intPending = false;
  return {
    memory,
    readByte: (addr: number) => memory[addr & 0xffff],
    writeByte: (addr: number, val: number) => {
      memory[addr & 0xffff] = val & 0xff;
    },
    readWord: (addr: number) => memory[addr & 0xffff] | (memory[(addr + 1) & 0xffff] << 8),
    writeWord: (addr: number, val: number) => {
      memory[addr & 0xffff] = val & 0xff;
      memory[(addr + 1) & 0xffff] = (val >> 8) & 0xff;
    },
    ioRead: (port: number) => io[port & 0xff],
    ioWrite: (port: number, val: number) => {
      io[port & 0xff] = val & 0xff;
    },
    checkInterrupts: () => {
      const pending = intPending;
      intPending = false;
      return pending;
    },
    checkNmi: () => false,
    setInterrupt: () => {
      intPending = true;
    },
    getComponent: () => undefined,
    getComponents: () => [],
    tick: () => {},
  };
}

let bus: TestBus;
let cpu: I8085;

beforeEach(() => {
  bus = createTestBus();
  cpu = new I8085("cpu", bus);
  cpu.reset();
});

/** Assemble a program at address 0 and run `count` instructions. */
function run(bytes: number[], count = bytes.length) {
  bytes.forEach((byte, i) => {
    bus.memory[i] = byte;
  });
  cpu.regs.pc = 0;
  for (let i = 0; i < count; i += 1) cpu.step();
}

/** Enable interrupts through EI, which takes effect one instruction later. */
function enableInterrupts() {
  run([0xfb, 0x00]); // EI, NOP
}

/**
 * Re-enable interrupts after a handler entry has cleared them.
 *
 * `interruptEnabled` is protected, and running EI would advance the PC that the
 * next assertion is about - so this goes through the savestate seam, which is
 * public and is where the flag is named `inte`.
 */
function reenableInterrupts() {
  cpu.setState({ inte: true });
}

describe("the opcode table", () => {
  it("assembles RIM and SIM, which the 8080 table does not have", () => {
    const table = new I8085OpcodeTable();
    expect(table.lookup("RIM", [])).toEqual({ bytes: [0x20], cycles: 4 });
    expect(table.lookup("SIM", [])).toEqual({ bytes: [0x30], cycles: 4 });
  });

  it("is case-insensitive, as the rest of the assembler is", () => {
    const table = new I8085OpcodeTable();
    expect(table.lookup("rim", [])?.bytes).toEqual([0x20]);
  });

  it("does not claim RIM when it is given operands", () => {
    // `RIM` takes none. With one it must fall through to the 8080 table, which
    // rejects it - rather than silently assembling 0x20 and dropping the
    // operand.
    const table = new I8085OpcodeTable();
    expect(table.lookup("RIM", [{ type: "register", value: "A" }])).toBeNull();
  });

  it("still assembles the whole 8080 instruction set", () => {
    const table = new I8085OpcodeTable();
    expect(table.lookup("NOP", [])?.bytes).toEqual([0x00]);
    expect(table.lookup("HLT", [])?.bytes).toEqual([0x76]);
  });
});

describe("RIM", () => {
  it("reports every mask as set after reset", () => {
    // Reset masks all three RSTs, so bits 2..0 are 1 and nothing is pending.
    run([0x20]);
    expect(cpu.regs.a).toBe(0x07);
  });

  it("reports the SID pin in bit 7", () => {
    cpu.sid = true;
    run([0x20]);
    expect(cpu.regs.a & 0x80).toBe(0x80);
  });

  it("reports each pending line in its own bit", () => {
    cpu.setRst75(true);
    cpu.setRst65(true);
    cpu.setRst55(true);
    run([0x20]);
    expect(cpu.regs.a & 0x70).toBe(0x70);
  });

  it("reports the interrupt-enable flag in bit 3", () => {
    enableInterrupts();
    run([0x20]);
    expect(cpu.regs.a & 0x08).toBe(0x08);
  });

  it("takes four cycles", () => {
    bus.memory[0] = 0x20;
    cpu.regs.pc = 0;
    expect(cpu.step()).toBe(4);
  });
});

describe("SIM", () => {
  /** Put `value` in A, then execute SIM. */
  function sim(value: number) {
    run([0x3e, value, 0x30]); // MVI A, value ; SIM
  }

  it("loads the masks only when the mask-set-enable bit is set", () => {
    // Bit 3 clear: the mask bits in A are ignored entirely.
    sim(0x00);
    expect([cpu.mask55, cpu.mask65, cpu.mask75]).toEqual([true, true, true]);
  });

  it("unmasks the lines whose bits are clear once MSE is set", () => {
    sim(0x08);
    expect([cpu.mask55, cpu.mask65, cpu.mask75]).toEqual([false, false, false]);
  });

  it("masks individually", () => {
    // MSE plus M5.5 only.
    sim(0x09);
    expect([cpu.mask55, cpu.mask65, cpu.mask75]).toEqual([true, false, false]);
  });

  it("resets the RST 7.5 latch when bit 4 is set", () => {
    cpu.setRst75(true);
    expect(cpu.latch75).toBe(true);

    sim(0x10);

    expect(cpu.latch75).toBe(false);
  });

  it("leaves the latch alone when bit 4 is clear", () => {
    cpu.setRst75(true);
    sim(0x00);
    expect(cpu.latch75).toBe(true);
  });

  it("latches SOD from bit 7 only when the serial-data-enable bit is set", () => {
    sim(0xc0); // SDE + SOD high
    expect(cpu.sod).toBe(true);

    sim(0x80); // SOD high, but SDE clear
    expect(cpu.sod).toBe(true);

    sim(0x40); // SDE set, SOD low
    expect(cpu.sod).toBe(false);
  });
});

describe("the interrupt lines", () => {
  it("does nothing while interrupts are disabled", () => {
    cpu.setRst55(true);
    cpu.mask55 = false;

    expect(cpu.handleInterrupts()).toBe(0);
    expect(cpu.regs.pc).toBe(0);
  });

  it("does nothing while a line is masked, even with interrupts enabled", () => {
    enableInterrupts();
    cpu.setRst65(true);

    expect(cpu.handleInterrupts()).toBe(0);
  });

  it.each([
    ["RST 5.5", 0x002c, (c: I8085) => c.setRst55(true), "mask55"],
    ["RST 6.5", 0x0034, (c: I8085) => c.setRst65(true), "mask65"],
    ["RST 7.5", 0x003c, (c: I8085) => c.setRst75(true), "mask75"],
  ] as const)("vectors %s to its own address", (_name, vector, assert, mask) => {
    enableInterrupts();
    (cpu as unknown as Record<string, boolean>)[mask] = false;
    assert(cpu);

    expect(cpu.handleInterrupts()).toBe(12);
    expect(cpu.regs.pc).toBe(vector);
  });

  it("pushes the return address so RET comes back", () => {
    enableInterrupts();
    cpu.regs.sp = 0x8000;
    cpu.mask55 = false;
    cpu.setRst55(true);
    const resumeAt = cpu.regs.pc;

    cpu.handleInterrupts();

    expect(bus.readWord(cpu.regs.sp)).toBe(resumeAt);
  });

  it("disables further interrupts on entry, as the hardware does", () => {
    enableInterrupts();
    cpu.mask55 = false;
    cpu.setRst55(true);

    cpu.handleInterrupts();
    cpu.setRst55(true);

    // Still asserted, but interrupts are off until the handler runs EI.
    expect(cpu.handleInterrupts()).toBe(0);
  });

  it("wakes the CPU out of HALT", () => {
    run([0xfb, 0x00, 0x76]); // EI, NOP, HLT
    expect(cpu.halted).toBe(true);
    cpu.mask65 = false;
    cpu.setRst65(true);

    cpu.handleInterrupts();

    expect(cpu.halted).toBe(false);
  });

  it("clears the RST 7.5 latch when it fires, because it is edge-triggered", () => {
    enableInterrupts();
    cpu.mask75 = false;
    cpu.setRst75(true);

    cpu.handleInterrupts();

    expect(cpu.latch75).toBe(false);
  });

  it("keeps a level-triggered line asserted after it fires", () => {
    enableInterrupts();
    cpu.mask65 = false;
    cpu.setRst65(true);

    cpu.handleInterrupts();

    // RST 6.5 is a level, not an edge: the source is still pulling it low.
    expect(cpu.pending65).toBe(true);
  });

  it("falls back to the 8080's INTR vector at 0x0038", () => {
    enableInterrupts();
    bus.setInterrupt();

    expect(cpu.handleInterrupts()).toBe(11);
    expect(cpu.regs.pc).toBe(0x38);
  });
});

describe("TRAP", () => {
  it("fires on a rising edge only", () => {
    cpu.setTrap(true);
    expect(cpu.trapPending).toBe(true);

    cpu.handleInterrupts();
    cpu.setTrap(true); // still held high - no new edge

    expect(cpu.trapPending).toBe(false);
  });

  it("fires again once the line has gone low and back up", () => {
    cpu.setTrap(true);
    cpu.handleInterrupts();
    cpu.setTrap(false);
    cpu.setTrap(true);

    expect(cpu.trapPending).toBe(true);
  });

  it("is non-maskable: it fires with interrupts disabled", () => {
    cpu.setTrap(true);

    expect(cpu.handleInterrupts()).toBe(12);
    expect(cpu.regs.pc).toBe(0x0024);
  });

  it("outranks every other line", () => {
    enableInterrupts();
    cpu.mask55 = false;
    cpu.mask65 = false;
    cpu.mask75 = false;
    cpu.setRst55(true);
    cpu.setRst65(true);
    cpu.setRst75(true);
    cpu.setTrap(true);

    cpu.handleInterrupts();

    expect(cpu.regs.pc).toBe(0x0024);
  });

  it("orders the remaining three 7.5, 6.5, 5.5", () => {
    enableInterrupts();
    cpu.mask55 = false;
    cpu.mask65 = false;
    cpu.mask75 = false;
    cpu.setRst55(true);
    cpu.setRst65(true);
    cpu.setRst75(true);

    cpu.handleInterrupts();
    expect(cpu.regs.pc).toBe(0x003c);

    // 7.5 is edge-triggered and cleared itself. The other two are levels, so
    // the source has to drop them - without that, 6.5 wins again forever and
    // 5.5 is never reached.
    reenableInterrupts();
    cpu.handleInterrupts();
    expect(cpu.regs.pc).toBe(0x0034);

    reenableInterrupts();
    cpu.setRst65(false);
    cpu.handleInterrupts();
    expect(cpu.regs.pc).toBe(0x002c);
  });
});

describe("savestates", () => {
  it("carries the masks, the pending lines and the serial pins", () => {
    cpu.mask55 = false;
    cpu.mask65 = false;
    cpu.setRst65(true);
    cpu.setRst75(true);
    cpu.sid = true;
    cpu.sod = true;

    const restored = new I8085("cpu", createTestBus());
    restored.setState(cpu.getState());

    expect({
      mask55: restored.mask55,
      mask65: restored.mask65,
      mask75: restored.mask75,
      pending65: restored.pending65,
      latch75: restored.latch75,
      sid: restored.sid,
      sod: restored.sod,
    }).toEqual({
      mask55: false,
      mask65: false,
      mask75: true,
      pending65: true,
      latch75: true,
      sid: true,
      sod: true,
    });
  });

  it("restores the 8080 half of the state too", () => {
    cpu.regs.a = 0x42;
    cpu.regs.sp = 0x1234;

    const restored = new I8085("cpu", createTestBus());
    restored.setState(cpu.getState());

    expect([restored.regs.a, restored.regs.sp]).toEqual([0x42, 0x1234]);
  });

  it("puts every 8085 flag back to its reset value", () => {
    cpu.mask55 = false;
    cpu.setRst75(true);
    cpu.sod = true;
    cpu.setTrap(true);

    cpu.reset();

    expect([cpu.mask55, cpu.latch75, cpu.sod, cpu.trapPending]).toEqual([true, false, false, false]);
  });
});

describe("the CPU definition", () => {
  it("is registered as i8085 and builds an I8085", () => {
    expect(cpuDefinition.id).toBe("i8085");
    expect(cpuDefinition.createEmulator("cpu", createTestBus())).toBeInstanceOf(I8085);
  });

  it("builds an opcode table that knows RIM", () => {
    expect(cpuDefinition.createOpcodeTable().lookup("RIM", [])?.bytes).toEqual([0x20]);
  });

  it("reuses the 8080's Intel syntax profile", () => {
    expect(cpuDefinition.syntaxProfiles).toHaveLength(1);
    expect(cpuDefinition.defaultSyntax).toBe(cpuDefinition.syntaxProfiles[0]);
  });

  it("disassembles RIM rather than showing the 8080's undocumented NOP", () => {
    // `disassemble8080` takes an `is8085` flag; the definition must pass it,
    // or 0x20 renders as NOP on a machine that can execute it.
    const [first] = cpuDefinition.disassemble(0, 1, () => 0x20);
    expect(first.mnemonic.toUpperCase()).toBe("RIM");
  });
});
