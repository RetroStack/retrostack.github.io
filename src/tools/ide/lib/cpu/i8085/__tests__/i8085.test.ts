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
import { disassemble8080 } from "@/tools/ide/lib/cpu/i8080/disassembler";
import { I8085 } from "@/tools/ide/lib/cpu/i8085/emulator";
import { OPCODES_8085 } from "@/tools/ide/lib/cpu/i8085/decoder";
import { I8085OpcodeTable } from "@/tools/ide/lib/cpu/i8085/assembler";
import { cpuDefinition } from "@/tools/ide/lib/cpu/i8085";
import type { Bus } from "@/tools/ide/lib/types/emulator";

type TestBus = Bus & { memory: Uint8Array; setInterrupt(): void; lines: Record<string, boolean>; pulseNmi(): void };

/**
 * A memory-only bus. Deliberately a local copy rather than a shared helper:
 * `i8080.test.ts` has its own, and the two suites should be able to diverge.
 */
function createTestBus(): TestBus {
  const memory = new Uint8Array(65536);
  const io = new Uint8Array(256);
  let intPending = false;
  let nmiEdge = false;
  const lines: Record<string, boolean> = {};
  return {
    memory,
    // The CPU's named inputs, as the chips wired to them hold them, and an edge on the bus's NMI.
    lines,
    checkInterruptLine: (line: string) => lines[line] === true,
    pulseNmi: () => {
      nmiEdge = true;
    },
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
    checkNmi: () => {
      const edge = nmiEdge;
      nmiEdge = false;
      return edge;
    },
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

  it("leaves CBH a byte of data, which is no jump on an 8085 as it is on an 8080", () => {
    const bytes = [0xcb, 0x00, 0x10];
    const read = (address: number) => bytes[address] ?? 0x76;
    const text = (list: { mnemonic: string; operands: string; bytes: number[] }[]) => list.map((line) => `${line.mnemonic} ${line.operands}`.trim().toUpperCase() + ` (${line.bytes.length})`);

    // On the 8080 the core runs it as JMP a16, and the listing follows the core.
    expect(text(disassemble8080(0, 2, read, false))).toEqual(["JMP 1000H (3)", "HLT (1)"]);
    expect(text(cpuDefinition.disassemble(0, 1, read))).toEqual(["DB 0CBH (1)"]);
  });

  it("disassembles RIM rather than showing the 8080's undocumented NOP", () => {
    // `disassemble8080` takes an `is8085` flag; the definition must pass it,
    // or 0x20 renders as NOP on a machine that can execute it.
    const [first] = cpuDefinition.disassemble(0, 1, () => 0x20);
    expect(first.mnemonic.toUpperCase()).toBe("RIM");
  });
});

describe("the auxiliary carry after an AND", () => {
  // An 8080 leaves in AC the OR of the operands' bit 3. An 8085 sets it,
  // whatever the operands (MAME's i8085 op_ana, fetched: HF is set outright
  // when the chip is an 8085). The core took the 8080's rule with the rest.
  const AC = 0x10;
  /** The flags after `bytes` run from 0100H with A as given. */
  function flagsAfter(a: number, bytes: number[], b = 0): number {
    bus.memory.set(bytes, 0x0100);
    cpu.regs.pc = 0x0100;
    cpu.regs.a = a;
    cpu.regs.b = b;
    cpu.regs.f = 0;
    for (let at = 0x0100; cpu.regs.pc < 0x0100 + bytes.length && at < 0x0110; at++) cpu.step();
    return cpu.regs.f;
  }

  it("is set by ANI and by ANA, with no bit 3 in either operand", () => {
    expect(flagsAfter(0x00, [0xe6, 0x00]) & AC).toBe(AC); // ANI 00H
    expect(flagsAfter(0x01, [0xa0], 0x01) & AC).toBe(AC); // ANA B
    expect(flagsAfter(0xf7, [0xe6, 0xf7]) & AC).toBe(AC);
  });

  it("is what DAA then works from: 00H and ANI 00H is 06H after it", () => {
    flagsAfter(0x00, [0xe6, 0x00, 0x27]); // ANI 00H : DAA

    expect(cpu.regs.a).toBe(0x06);
  });

  it("leaves the other flags as an AND leaves them: carry clear, and S, Z and P from the result", () => {
    // 00H: zero, even parity and AC, of the five that are flags.
    expect(flagsAfter(0xff, [0xe6, 0x00]) & 0xd5).toBe(0x40 | 0x04 | AC);
    // 80H: sign and AC.
    expect(flagsAfter(0xff, [0xe6, 0x80]) & 0xd5).toBe(0x80 | AC);
  });
});

describe("how long an instruction takes", () => {
  /*
   * The 8085 is not an 8080 that runs faster: a good third of its
   * instructions take a different number of T-states, and a delay loop is
   * made of exactly those. The core took every count from the 8080's table,
   * so a loop tuned for the 3 MHz SDK-85 ran at 8080 timing.
   *
   * The counts are the 8085A's, as its datasheet and MAME's i8085 core
   * (lut_cycles_8085, with the conditional ones' extra cycles) have them.
   */

  /** One instruction at 0100H with the flags as given; what it took. */
  function time(bytes: number[], flags = 0): number {
    bus.memory.set(bytes, 0x0100);
    cpu.regs.pc = 0x0100;
    cpu.regs.sp = 0x8000;
    cpu.regs.f = flags;
    return cpu.step();
  }
  const ZERO = 0x40;

  it.each([
    ["MOV B,C", [0x41], 4, 5],
    ["MOV A,M, which is unchanged", [0x7e], 7, 7],
    ["INR B", [0x04], 4, 5],
    ["DCR C", [0x0d], 4, 5],
    ["INR M, which is unchanged", [0x34], 10, 10],
    ["INX H", [0x23], 6, 5],
    ["DCX SP", [0x3b], 6, 5],
    ["PUSH B", [0xc5], 12, 11],
    ["CALL", [0xcd, 0x00, 0x20], 18, 17],
    ["RST 1", [0xcf], 12, 11],
    ["XTHL", [0xe3], 16, 18],
    ["PCHL", [0xe9], 6, 5],
    ["SPHL", [0xf9], 6, 5],
    ["HLT", [0x76], 5, 7],
  ] as const)("%s takes %i T-states, where the 8080 takes %i", (_name, bytes, tStates, _on8080) => {
    expect(time([...bytes])).toBe(tStates);
  });

  it.each([
    ["JNZ, not taken", [0xc2, 0x00, 0x20], ZERO, 7],
    ["JNZ, taken", [0xc2, 0x00, 0x20], 0, 10],
    ["CNZ, not taken", [0xc4, 0x00, 0x20], ZERO, 9],
    ["CNZ, taken", [0xc4, 0x00, 0x20], 0, 18],
    ["RNZ, not taken", [0xc0], ZERO, 6],
    ["RNZ, taken", [0xc0], 0, 12],
  ] as const)("%s takes %i", (_name, bytes, flags, tStates) => {
    expect(time([...bytes], flags)).toBe(tStates);
  });

  it("has the whole of the 8085's table, opcode for opcode", () => {
    // What an opcode takes when its condition fails, or always; and what a
    // taken conditional adds: 3 for a jump, 9 for a call, 6 for a return.
    const BASE = [
      /* 0 */ 4, 10, 7, 6, 4, 4, 7, 4, 10, 10, 7, 6, 4, 4, 7, 4,
      /* 1 */ 7, 10, 7, 6, 4, 4, 7, 4, 10, 10, 7, 6, 4, 4, 7, 4,
      /* 2 */ 4, 10, 16, 6, 4, 4, 7, 4, 10, 10, 16, 6, 4, 4, 7, 4,
      /* 3 */ 4, 10, 13, 6, 10, 10, 10, 4, 10, 10, 13, 6, 4, 4, 7, 4,
      /* 4 */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* 5 */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* 6 */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* 7 */ 7, 7, 7, 7, 7, 7, 5, 7, 4, 4, 4, 4, 4, 4, 7, 4,
      /* 8 */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* 9 */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* A */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* B */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* C */ 6, 10, 7, 7, 9, 12, 7, 12, 6, 10, 7, 6, 9, 9, 7, 12,
      /* D */ 6, 10, 7, 10, 9, 12, 7, 12, 6, 10, 7, 10, 9, 7, 7, 12,
      /* E */ 6, 10, 7, 16, 9, 12, 7, 12, 6, 6, 7, 4, 9, 10, 7, 12,
      /* F */ 6, 10, 7, 4, 9, 12, 7, 12, 6, 6, 7, 4, 9, 7, 7, 12,
    ];
    // Ten opcodes Intel left out of the manual do something of their own on
    // an 8085. This core still runs them as the 8080 does - a NOP, a JMP, a
    // RET or a CALL - and they take what that takes.
    const UNDOCUMENTED = new Map([[0x08, 4], [0x10, 4], [0x18, 4], [0x28, 4], [0x38, 4], [0xcb, 10], [0xd9, 10], [0xdd, 18], [0xed, 18], [0xfd, 18]]);
    // JMP and CALL are never "not taken": the table holds their base, and they always add.
    const taken = (opcode: number) => ((opcode & 0xc7) === 0xc2 || opcode === 0xc3 ? 3 : (opcode & 0xc7) === 0xc4 || opcode === 0xcd ? 9 : (opcode & 0xc7) === 0xc0 ? 6 : 0);
    const conditional = (opcode: number) => [0xc0, 0xc2, 0xc4].includes(opcode & 0xc7);

    const expected: Record<string, number[]> = {};
    const actual: Record<string, number[]> = {};
    for (let opcode = 0; opcode < 256; opcode++) {
      const name = opcode.toString(16).padStart(2, "0");
      const always = UNDOCUMENTED.get(opcode);
      expected[name] = always !== undefined ? [always, always] : conditional(opcode) ? [BASE[opcode]!, BASE[opcode]! + taken(opcode)] : [BASE[opcode]! + taken(opcode), BASE[opcode]! + taken(opcode)];
      const entry = OPCODES_8085[opcode]!;
      actual[name] = [entry.tStatesNotTaken ?? entry.tStates, entry.tStates];
    }

    expect(actual).toEqual(expected);
  });
});

/*
 * The four lines could be raised only by calling the CPU's own setters, which
 * nothing but this suite did: no chip on a board could reach them. A chip now
 * names the line it is wired to, and the CPU reads the lines from the bus
 * between instructions.
 *
 * How each line behaves is Intel's: RST 5.5 and 6.5 are levels, RST 7.5 a
 * rising edge that is remembered (set even while masked or disabled), and TRAP
 * an edge that must fall before it counts again.
 */
describe("the lines as a chip on the bus drives them", () => {
  it("takes RST 5.5 while the chip holds it, and not once it lets go", () => {
    enableInterrupts();
    cpu.mask55 = false;
    bus.lines.rst55 = true;

    expect(cpu.handleInterrupts()).toBe(12);
    expect(cpu.regs.pc).toBe(0x002c);

    // A level: still asked for when interrupts are on again.
    reenableInterrupts();
    expect(cpu.handleInterrupts()).toBe(12);

    bus.lines.rst55 = false;
    reenableInterrupts();
    expect(cpu.handleInterrupts()).toBe(0);
  });

  it("takes RST 6.5 the same way, at its own vector", () => {
    enableInterrupts();
    cpu.mask65 = false;
    bus.lines.rst65 = true;

    cpu.handleInterrupts();

    expect(cpu.regs.pc).toBe(0x0034);
  });

  it("leaves a masked line alone, and shows it as pending to RIM", () => {
    enableInterrupts();
    bus.lines.rst55 = true;

    expect(cpu.handleInterrupts()).toBe(0);
    run([0x20]);
    // Bit 4: RST 5.5 is asking. Bit 3: interrupts are on. Bits 2 to 0: all three masked.
    expect(cpu.regs.a).toBe(0x1f);
  });

  it("remembers a rising edge on RST 7.5 once, however long the line stays up", () => {
    bus.lines.rst75 = true;
    // Masked and disabled, as after reset: the request is remembered all the same.
    cpu.handleInterrupts();
    expect(cpu.latch75).toBe(true);

    // Served: the latch is cleared, and the line still being high is no new edge.
    enableInterrupts();
    cpu.mask75 = false;
    expect(cpu.handleInterrupts()).toBe(12);
    expect(cpu.regs.pc).toBe(0x003c);
    reenableInterrupts();
    expect(cpu.handleInterrupts()).toBe(0);
    expect(cpu.latch75).toBe(false);

    // Down and up again is one.
    bus.lines.rst75 = false;
    cpu.handleInterrupts();
    bus.lines.rst75 = true;
    expect(cpu.handleInterrupts()).toBe(12);
  });

  it("takes TRAP on an edge, masked or not, and not again while the line stays up", () => {
    bus.lines.trap = true;

    expect(cpu.handleInterrupts()).toBe(12);
    expect(cpu.regs.pc).toBe(0x0024);
    expect(cpu.handleInterrupts()).toBe(0);

    bus.lines.trap = false;
    cpu.handleInterrupts();
    bus.lines.trap = true;
    expect(cpu.handleInterrupts()).toBe(12);
  });

  it("takes an edge on the bus's NMI as TRAP, which is the 8085's", () => {
    bus.pulseNmi();

    expect(cpu.handleInterrupts()).toBe(12);
    expect(cpu.regs.pc).toBe(0x0024);
    expect(cpu.handleInterrupts()).toBe(0);
  });

  it("still takes INTR from a chip that names no line", () => {
    enableInterrupts();
    bus.setInterrupt();

    expect(cpu.handleInterrupts()).toBe(11);
    expect(cpu.regs.pc).toBe(0x38);
  });

  it("runs as before on a bus that knows no named lines", () => {
    const plain = createTestBus();
    delete (plain as Partial<TestBus>).checkInterruptLine;
    const other = new I8085("cpu", plain);
    other.reset();

    expect(other.handleInterrupts()).toBe(0);
    other.setRst55(true);
    other.mask55 = false;
    other.setState({ inte: true });
    expect(other.handleInterrupts()).toBe(12);
  });
});

describe("the setters, called by hand", () => {
  it("remember RST 7.5 on its rising edge only: holding it up is not a second request", () => {
    cpu.setRst75(true);
    run([0x3e, 0x10, 0x30]); // MVI A,10H ; SIM: reset the request
    expect(cpu.latch75).toBe(false);

    cpu.setRst75(true); // still up
    expect(cpu.latch75).toBe(false);

    cpu.setRst75(false);
    cpu.setRst75(true);
    expect(cpu.latch75).toBe(true);
  });
});

describe("RIM after a TRAP", () => {
  // TRAP turns interrupts off, and the routine it enters has to know whether to turn them on again.
  it("says once whether interrupts were on before the TRAP, and after that whether they are on now", () => {
    enableInterrupts();
    cpu.setTrap(true);
    cpu.handleInterrupts();

    // The routine at 0024H: RIM, RIM.
    bus.memory[0x0024] = 0x20;
    bus.memory[0x0025] = 0x20;
    cpu.step();
    expect(cpu.regs.a & 0x08).toBe(0x08);
    cpu.step();
    expect(cpu.regs.a & 0x08).toBe(0x00);
  });

  it("says they were off where they were", () => {
    cpu.setTrap(true);
    cpu.handleInterrupts();
    bus.memory[0x0024] = 0x20;

    cpu.step();

    expect(cpu.regs.a & 0x08).toBe(0x00);
  });

  it("keeps what it has to say across a saved state", () => {
    enableInterrupts();
    cpu.setTrap(true);
    cpu.handleInterrupts();
    const saved = cpu.getState();
    const restored = new I8085("cpu", bus);
    restored.reset();
    restored.setState(saved);
    bus.memory[0x0024] = 0x20;

    restored.step();

    expect(restored.regs.a & 0x08).toBe(0x08);
  });
});
