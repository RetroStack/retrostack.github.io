import { I8080 } from "@/tools/ide/lib/cpu/i8080/emulator";
import { I8080Registers, FLAG_CY, FLAG_Z, FLAG_S, FLAG_P, FLAG_AC } from "@/tools/ide/lib/cpu/i8080/registers";
import { I8085 } from "@/tools/ide/lib/cpu/i8085/emulator";
import { OPCODES_8080 } from "@/tools/ide/lib/cpu/i8080/decoder";
import type { Bus } from "@/tools/ide/lib/types/emulator";

function createTestBus(): TestBus {
  const memory = new Uint8Array(65536);
  const io = new Uint8Array(256);
  let intPending = false;
  return {
    memory,
    io,
    readByte: (addr: number) => memory[addr & 0xffff],
    writeByte: (addr: number, val: number) => {
      memory[addr & 0xffff] = val & 0xff;
    },
    readWord: (addr: number) =>
      memory[addr & 0xffff] | (memory[(addr + 1) & 0xffff] << 8),
    writeWord: (addr: number, val: number) => {
      memory[addr & 0xffff] = val & 0xff;
      memory[(addr + 1) & 0xffff] = (val >> 8) & 0xff;
    },
    ioRead: (port: number) => io[port & 0xff],
    ioWrite: (port: number, val: number) => {
      io[port & 0xff] = val & 0xff;
    },
    checkInterrupts: () => {
      const r = intPending;
      intPending = false;
      return r;
    },
    checkNmi: () => false,
    setInterrupt: () => {
      intPending = true;
    },
    // Stubs for Bus interface compatibility
    getComponent: () => undefined,
    getComponents: () => [],
    tick: (_tStates: number) => {},
  };
}

type TestBus = Bus & { memory: Uint8Array; io: Uint8Array; setInterrupt(): void };

/** Load a program into memory at address 0 and reset the CPU */
function loadProgram(bus: TestBus, cpu: I8080, bytes: number[]) {
  cpu.reset();
  for (let i = 0; i < bytes.length; i++) {
    bus.memory[i] = bytes[i];
  }
}

describe("I8080Registers", () => {
  let regs: I8080Registers;

  beforeEach(() => {
    regs = new I8080Registers();
  });

  it("should initialize with correct defaults", () => {
    expect(regs.a).toBe(0);
    expect(regs.f).toBe(0x02); // bit 1 always set
    expect(regs.b).toBe(0);
    expect(regs.sp).toBe(0);
    expect(regs.pc).toBe(0);
  });

  it("should get/set BC pair", () => {
    regs.bc = 0x1234;
    expect(regs.b).toBe(0x12);
    expect(regs.c).toBe(0x34);
    expect(regs.bc).toBe(0x1234);
  });

  it("should get/set DE pair", () => {
    regs.de = 0xabcd;
    expect(regs.d).toBe(0xab);
    expect(regs.e).toBe(0xcd);
    expect(regs.de).toBe(0xabcd);
  });

  it("should get/set HL pair", () => {
    regs.hl = 0x5678;
    expect(regs.h).toBe(0x56);
    expect(regs.l).toBe(0x78);
    expect(regs.hl).toBe(0x5678);
  });

  it("should enforce flag bit pattern on PSW set", () => {
    // Set AF/PSW with all bits
    regs.af = 0xff_ff;
    // Bits 5 and 3 should be cleared, bit 1 should be set
    expect(regs.f & 0x28).toBe(0); // bits 5,3 clear
    expect(regs.f & 0x02).toBe(0x02); // bit 1 set
    expect(regs.a).toBe(0xff);
  });
});

describe("I8080 CPU", () => {
  let bus: TestBus;
  let cpu: I8080;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new I8080("cpu", bus);
    cpu.reset();
  });

  // --- MOV instructions ---

  it("MOV B,C: should copy C to B (5 T-states)", () => {
    loadProgram(bus, cpu, [0x41]); // MOV B,C
    cpu.regs.c = 0x42;
    const t = cpu.step();
    expect(cpu.regs.b).toBe(0x42);
    expect(t).toBe(5);
  });

  it("MOV A,M: should load A from memory at (HL) (7 T-states)", () => {
    cpu.regs.hl = 0x1000;
    bus.memory[0x1000] = 0xab;
    loadProgram(bus, cpu, [0x7e]); // MOV A,M
    cpu.regs.hl = 0x1000; // restore after reset
    bus.memory[0x1000] = 0xab;
    const t = cpu.step();
    expect(cpu.regs.a).toBe(0xab);
    expect(t).toBe(7);
  });

  it("MOV M,A: should store A to memory at (HL) (7 T-states)", () => {
    cpu.regs.a = 0xcd;
    cpu.regs.hl = 0x2000;
    bus.memory[0] = 0x77; // MOV M,A
    const t = cpu.step();
    expect(bus.memory[0x2000]).toBe(0xcd);
    expect(t).toBe(7);
  });

  // --- MVI instructions ---

  it("MVI A,nn: should load immediate byte into A (7 T-states)", () => {
    loadProgram(bus, cpu, [0x3e, 0x55]); // MVI A,0x55
    const t = cpu.step();
    expect(cpu.regs.a).toBe(0x55);
    expect(t).toBe(7);
  });

  it("MVI M,nn: should store immediate to (HL) (10 T-states)", () => {
    cpu.regs.hl = 0x3000;
    bus.memory[0] = 0x36; // MVI M,nn
    bus.memory[1] = 0x99;
    const t = cpu.step();
    expect(bus.memory[0x3000]).toBe(0x99);
    expect(t).toBe(10);
  });

  // --- LDA / STA ---

  it("LDA: should load A from direct address", () => {
    bus.memory[0x5000] = 0x77;
    loadProgram(bus, cpu, [0x3a, 0x00, 0x50]); // LDA 0x5000
    const t = cpu.step();
    expect(cpu.regs.a).toBe(0x77);
    expect(t).toBe(13);
  });

  it("STA: should store A to direct address", () => {
    cpu.regs.a = 0x88;
    bus.memory[0] = 0x32; // STA 0x4000
    bus.memory[1] = 0x00;
    bus.memory[2] = 0x40;
    const t = cpu.step();
    expect(bus.memory[0x4000]).toBe(0x88);
    expect(t).toBe(13);
  });

  // --- LDAX / STAX ---

  it("LDAX B: should load A from (BC)", () => {
    cpu.regs.bc = 0x1234;
    bus.memory[0x1234] = 0xfe;
    bus.memory[0] = 0x0a; // LDAX B
    const t = cpu.step();
    expect(cpu.regs.a).toBe(0xfe);
    expect(t).toBe(7);
  });

  it("STAX D: should store A to (DE)", () => {
    cpu.regs.a = 0x33;
    cpu.regs.de = 0x5678;
    bus.memory[0] = 0x12; // STAX D
    const t = cpu.step();
    expect(bus.memory[0x5678]).toBe(0x33);
    expect(t).toBe(7);
  });

  // --- ADD / SUB / ANA / ORA / XRA / CMP ---

  it("ADD B: should add B to A with correct flags", () => {
    cpu.regs.a = 0x14;
    cpu.regs.b = 0x2a;
    bus.memory[0] = 0x80; // ADD B
    const t = cpu.step();
    expect(cpu.regs.a).toBe(0x3e);
    expect(cpu.regs.flagCY).toBe(false);
    expect(cpu.regs.flagZ).toBe(false);
    expect(t).toBe(4);
  });

  it("ADD should set carry on overflow", () => {
    cpu.regs.a = 0xff;
    cpu.regs.b = 0x01;
    bus.memory[0] = 0x80; // ADD B
    cpu.step();
    expect(cpu.regs.a).toBe(0x00);
    expect(cpu.regs.flagCY).toBe(true);
    expect(cpu.regs.flagZ).toBe(true);
  });

  it("SUB C: should subtract C from A", () => {
    cpu.regs.a = 0x3e;
    cpu.regs.c = 0x3e;
    bus.memory[0] = 0x91; // SUB C
    cpu.step();
    expect(cpu.regs.a).toBe(0);
    expect(cpu.regs.flagZ).toBe(true);
    expect(cpu.regs.flagCY).toBe(false);
  });

  it("SUB should set carry on borrow", () => {
    cpu.regs.a = 0x00;
    cpu.regs.b = 0x01;
    bus.memory[0] = 0x90; // SUB B
    cpu.step();
    expect(cpu.regs.a).toBe(0xff);
    expect(cpu.regs.flagCY).toBe(true);
    expect(cpu.regs.flagS).toBe(true);
  });

  it("ANA D: should AND D with A, set AC based on bit 3", () => {
    cpu.regs.a = 0xfc;
    cpu.regs.d = 0x0f;
    bus.memory[0] = 0xa2; // ANA D
    cpu.step();
    expect(cpu.regs.a).toBe(0x0c);
    expect(cpu.regs.flagCY).toBe(false);
  });

  it("ORA E: should OR E with A", () => {
    cpu.regs.a = 0x33;
    cpu.regs.e = 0x0f;
    bus.memory[0] = 0xb3; // ORA E
    cpu.step();
    expect(cpu.regs.a).toBe(0x3f);
    expect(cpu.regs.flagCY).toBe(false);
    expect(cpu.regs.flagAC).toBe(false);
  });

  it("XRA A: should zero A and set Z flag", () => {
    cpu.regs.a = 0xff;
    bus.memory[0] = 0xaf; // XRA A
    cpu.step();
    expect(cpu.regs.a).toBe(0);
    expect(cpu.regs.flagZ).toBe(true);
    expect(cpu.regs.flagCY).toBe(false);
    expect(cpu.regs.flagP).toBe(true); // 0 has even parity
  });

  it("CMP B: should set flags without modifying A", () => {
    cpu.regs.a = 0x0a;
    cpu.regs.b = 0x05;
    bus.memory[0] = 0xb8; // CMP B
    cpu.step();
    expect(cpu.regs.a).toBe(0x0a); // A unchanged
    expect(cpu.regs.flagZ).toBe(false);
    expect(cpu.regs.flagCY).toBe(false);
  });

  it("CMP should set Z when equal", () => {
    cpu.regs.a = 0x42;
    cpu.regs.b = 0x42;
    bus.memory[0] = 0xb8; // CMP B
    cpu.step();
    expect(cpu.regs.a).toBe(0x42);
    expect(cpu.regs.flagZ).toBe(true);
  });

  // --- Immediate ALU ---

  it("ADI: should add immediate to A", () => {
    loadProgram(bus, cpu, [0xc6, 0x20]); // ADI 0x20
    cpu.regs.a = 0x10;
    cpu.step();
    expect(cpu.regs.a).toBe(0x30);
  });

  it("SUI: should subtract immediate from A", () => {
    loadProgram(bus, cpu, [0xd6, 0x10]); // SUI 0x10
    cpu.regs.a = 0x30;
    cpu.step();
    expect(cpu.regs.a).toBe(0x20);
  });

  it("ANI: should AND immediate with A", () => {
    loadProgram(bus, cpu, [0xe6, 0x0f]); // ANI 0x0F
    cpu.regs.a = 0xff;
    cpu.step();
    expect(cpu.regs.a).toBe(0x0f);
  });

  it("CPI: should compare immediate with A", () => {
    loadProgram(bus, cpu, [0xfe, 0x4a]); // CPI 0x4A
    cpu.regs.a = 0x4a;
    cpu.step();
    expect(cpu.regs.a).toBe(0x4a);
    expect(cpu.regs.flagZ).toBe(true);
  });

  // --- INR / DCR with flags ---

  it("INR B: should increment B and set flags", () => {
    cpu.regs.b = 0xff;
    bus.memory[0] = 0x04; // INR B
    cpu.step();
    expect(cpu.regs.b).toBe(0x00);
    expect(cpu.regs.flagZ).toBe(true);
    expect(cpu.regs.flagAC).toBe(true);
    // CY should NOT be affected
  });

  it("DCR C: should decrement C and set flags", () => {
    cpu.regs.c = 0x01;
    bus.memory[0] = 0x0d; // DCR C
    cpu.step();
    expect(cpu.regs.c).toBe(0x00);
    expect(cpu.regs.flagZ).toBe(true);
  });

  it("DCR should set S flag for negative result", () => {
    cpu.regs.b = 0x00;
    bus.memory[0] = 0x05; // DCR B
    cpu.step();
    expect(cpu.regs.b).toBe(0xff);
    expect(cpu.regs.flagS).toBe(true);
  });

  // --- DAD (16-bit add) ---

  it("DAD B: should add BC to HL", () => {
    cpu.regs.hl = 0x1000;
    cpu.regs.bc = 0x0234;
    bus.memory[0] = 0x09; // DAD B
    const t = cpu.step();
    expect(cpu.regs.hl).toBe(0x1234);
    expect(cpu.regs.flagCY).toBe(false);
    expect(t).toBe(10);
  });

  it("DAD should set carry on 16-bit overflow", () => {
    cpu.regs.hl = 0xffff;
    cpu.regs.de = 0x0001;
    bus.memory[0] = 0x19; // DAD D
    cpu.step();
    expect(cpu.regs.hl).toBe(0x0000);
    expect(cpu.regs.flagCY).toBe(true);
  });

  // --- Rotates ---

  it("RLC: should rotate A left, carry gets bit 7", () => {
    cpu.regs.a = 0x80;
    bus.memory[0] = 0x07; // RLC
    const t = cpu.step();
    expect(cpu.regs.a).toBe(0x01);
    expect(cpu.regs.flagCY).toBe(true);
    expect(t).toBe(4);
  });

  it("RRC: should rotate A right, carry gets bit 0", () => {
    cpu.regs.a = 0x01;
    bus.memory[0] = 0x0f; // RRC
    cpu.step();
    expect(cpu.regs.a).toBe(0x80);
    expect(cpu.regs.flagCY).toBe(true);
  });

  it("RAL: should rotate A left through carry", () => {
    cpu.regs.a = 0x80;
    cpu.regs.flagCY = true;
    bus.memory[0] = 0x17; // RAL
    cpu.step();
    expect(cpu.regs.a).toBe(0x01);
    expect(cpu.regs.flagCY).toBe(true);
  });

  it("RAR: should rotate A right through carry", () => {
    cpu.regs.a = 0x01;
    cpu.regs.flagCY = true;
    bus.memory[0] = 0x1f; // RAR
    cpu.step();
    expect(cpu.regs.a).toBe(0x80);
    expect(cpu.regs.flagCY).toBe(true);
  });

  // --- JMP and conditional jumps ---

  it("JMP: should jump to address (10 T-states)", () => {
    loadProgram(bus, cpu, [0xc3, 0x00, 0x10]); // JMP 0x1000
    const t = cpu.step();
    expect(cpu.pc).toBe(0x1000);
    expect(t).toBe(10);
  });

  it("JZ: should jump when Z is set", () => {
    cpu.regs.flagZ = true;
    loadProgram(bus, cpu, [0xca, 0x00, 0x20]); // JZ 0x2000
    cpu.regs.flagZ = true;
    cpu.step();
    expect(cpu.pc).toBe(0x2000);
  });

  it("JNZ: should not jump when Z is set", () => {
    cpu.regs.flagZ = true;
    loadProgram(bus, cpu, [0xc2, 0x00, 0x20]); // JNZ 0x2000
    cpu.regs.flagZ = true;
    cpu.step();
    expect(cpu.pc).toBe(0x0003); // fell through
  });

  // --- CALL / RET ---

  it("CALL: should push PC and jump (17 T-states)", () => {
    loadProgram(bus, cpu, [0xcd, 0x00, 0x30]); // CALL 0x3000
    cpu.regs.sp = 0xfffe;
    const t = cpu.step();
    expect(cpu.pc).toBe(0x3000);
    expect(cpu.regs.sp).toBe(0xfffc);
    // Return address 0x0003 should be on stack
    expect(bus.readWord(0xfffc)).toBe(0x0003);
    expect(t).toBe(17);
  });

  it("RET: should pop PC from stack (10 T-states)", () => {
    cpu.regs.sp = 0xfffc;
    bus.writeWord(0xfffc, 0x1234);
    bus.memory[0] = 0xc9; // RET
    const t = cpu.step();
    expect(cpu.pc).toBe(0x1234);
    expect(cpu.regs.sp).toBe(0xfffe);
    expect(t).toBe(10);
  });

  it("conditional CALL/RET: CZ should not call when Z clear", () => {
    loadProgram(bus, cpu, [0xcc, 0x00, 0x30]); // CZ 0x3000
    cpu.regs.sp = 0xfffe;
    cpu.regs.flagZ = false;
    const t = cpu.step();
    expect(cpu.pc).toBe(0x0003);
    expect(cpu.regs.sp).toBe(0xfffe); // SP unchanged
    expect(t).toBe(11); // not-taken timing
  });

  // --- PUSH / POP ---

  it("PUSH B / POP B: should round-trip BC via stack", () => {
    // PUSH B, then reset BC, then POP B
    loadProgram(bus, cpu, [0xc5, 0x01, 0x00, 0x00, 0xc1]);
    cpu.regs.sp = 0xfffe;
    cpu.regs.bc = 0xabcd;
    const t1 = cpu.step(); // PUSH B
    expect(t1).toBe(11);
    expect(cpu.regs.sp).toBe(0xfffc);

    cpu.regs.bc = 0x0000;
    cpu.step(); // LXI B, 0x0000 (to clear BC)
    const t2 = cpu.step(); // POP B
    expect(t2).toBe(10);
    expect(cpu.regs.bc).toBe(0xabcd);
  });

  it("PUSH PSW / POP PSW: flag bits 5,3 cleared, bit 1 set", () => {
    cpu.regs.sp = 0xfffe;
    cpu.regs.a = 0x55;
    cpu.regs.f = 0xff; // Set all flag bits
    cpu.regs.sanitizeFlags(); // Should give: S Z 0 AC 0 P 1 CY = 0xD7

    bus.memory[0] = 0xf5; // PUSH PSW
    cpu.step();

    // Read flags from stack
    const pushedFlags = bus.memory[cpu.regs.sp]; // low byte is flags
    expect(pushedFlags & 0x02).toBe(0x02); // bit 1 always set
    expect(pushedFlags & 0x08).toBe(0x00); // bit 3 always clear
    expect(pushedFlags & 0x20).toBe(0x00); // bit 5 always clear

    // Now POP PSW
    cpu.regs.a = 0;
    cpu.regs.f = 0x02;
    bus.memory[cpu.pc] = 0xf1; // POP PSW
    cpu.step();
    expect(cpu.regs.a).toBe(0x55);
    expect(cpu.regs.f & 0x02).toBe(0x02);
    expect(cpu.regs.f & 0x08).toBe(0x00);
    expect(cpu.regs.f & 0x20).toBe(0x00);
  });

  // --- IN / OUT ---

  it("OUT: should write A to I/O port (10 T-states)", () => {
    loadProgram(bus, cpu, [0xd3, 0x10]); // OUT 0x10
    cpu.regs.a = 0x42;
    const t = cpu.step();
    expect(bus.io[0x10]).toBe(0x42);
    expect(t).toBe(10);
  });

  it("IN: should read I/O port into A (10 T-states)", () => {
    bus.io[0x20] = 0xaa;
    loadProgram(bus, cpu, [0xdb, 0x20]); // IN 0x20
    const t = cpu.step();
    expect(cpu.regs.a).toBe(0xaa);
    expect(t).toBe(10);
  });

  // --- Stack operations ---

  it("XTHL: should exchange HL with top of stack", () => {
    cpu.regs.sp = 0xff00;
    cpu.regs.hl = 0x1234;
    bus.writeWord(0xff00, 0x5678);
    bus.memory[0] = 0xe3; // XTHL
    const t = cpu.step();
    expect(cpu.regs.hl).toBe(0x5678);
    expect(bus.readWord(0xff00)).toBe(0x1234);
    expect(t).toBe(18);
  });

  it("SPHL: should copy HL to SP", () => {
    cpu.regs.hl = 0x1234;
    bus.memory[0] = 0xf9; // SPHL
    const t = cpu.step();
    expect(cpu.regs.sp).toBe(0x1234);
    expect(t).toBe(5);
  });

  it("PCHL: should jump to address in HL", () => {
    cpu.regs.hl = 0x4000;
    bus.memory[0] = 0xe9; // PCHL
    const t = cpu.step();
    expect(cpu.pc).toBe(0x4000);
    expect(t).toBe(5);
  });

  // --- XCHG ---

  it("XCHG: should exchange DE and HL", () => {
    cpu.regs.de = 0x1111;
    cpu.regs.hl = 0x2222;
    bus.memory[0] = 0xeb; // XCHG
    cpu.step();
    expect(cpu.regs.de).toBe(0x2222);
    expect(cpu.regs.hl).toBe(0x1111);
  });

  it("XCHG: takes 4 T-states, the one count in the table that was not the 8080's", () => {
    // It had 5. Found by holding the whole table to MAME's lut_cycles_8080, which is otherwise the same.
    bus.memory[0] = 0xeb;
    expect(cpu.step()).toBe(4);
  });

  // --- LXI ---

  it("LXI SP,nn: should load SP with immediate (10 T-states)", () => {
    loadProgram(bus, cpu, [0x31, 0x00, 0xff]); // LXI SP, 0xFF00
    const t = cpu.step();
    expect(cpu.regs.sp).toBe(0xff00);
    expect(t).toBe(10);
  });

  // --- LHLD / SHLD ---

  it("LHLD: should load HL from memory address", () => {
    bus.writeWord(0x1000, 0xabcd);
    loadProgram(bus, cpu, [0x2a, 0x00, 0x10]); // LHLD 0x1000
    const t = cpu.step();
    expect(cpu.regs.hl).toBe(0xabcd);
    expect(t).toBe(16);
  });

  it("SHLD: should store HL to memory address", () => {
    cpu.regs.hl = 0x1234;
    loadProgram(bus, cpu, [0x22, 0x00, 0x20]); // SHLD 0x2000
    cpu.regs.hl = 0x1234;
    const t = cpu.step();
    expect(bus.readWord(0x2000)).toBe(0x1234);
    expect(t).toBe(16);
  });

  // --- INX / DCX ---

  it("INX H: should increment HL without affecting flags", () => {
    cpu.regs.hl = 0xffff;
    cpu.regs.flagCY = false;
    bus.memory[0] = 0x23; // INX H
    cpu.step();
    expect(cpu.regs.hl).toBe(0x0000);
    expect(cpu.regs.flagCY).toBe(false); // flags not affected
  });

  // --- EI / DI and interrupt handling ---

  it("EI: should enable interrupts with one-instruction delay", () => {
    loadProgram(bus, cpu, [0xfb, 0x00]); // EI, NOP
    cpu.step(); // EI
    // Interrupts not yet enabled (one-instruction delay)
    expect(cpu.handleInterrupts()).toBe(0);
    // After executing next instruction, interrupts should be enabled
    bus.setInterrupt();
    cpu.step(); // NOP — EI takes effect after this
    const t = cpu.handleInterrupts();
    expect(t).toBe(11);
  });

  it("DI: should disable interrupts", () => {
    // Enable first
    loadProgram(bus, cpu, [0xfb, 0x00, 0xf3, 0x00]); // EI, NOP, DI, NOP
    cpu.step(); // EI
    cpu.step(); // NOP (interrupts now enabled)
    cpu.step(); // DI
    cpu.step(); // NOP
    bus.setInterrupt();
    expect(cpu.handleInterrupts()).toBe(0);
  });

  // --- HLT ---

  it("HLT: should halt CPU, step returns 4 while halted", () => {
    bus.memory[0] = 0x76; // HLT
    cpu.step();
    expect(cpu.halted).toBe(true);
    const t = cpu.step(); // should return 4 (NOP-equivalent)
    expect(t).toBe(4);
  });

  // --- RST ---

  it("RST 3: should push PC and jump to 0x18", () => {
    cpu.regs.sp = 0xfffe;
    bus.memory[0] = 0xdf; // RST 3
    cpu.step();
    expect(cpu.pc).toBe(0x0018);
    expect(bus.readWord(0xfffc)).toBe(0x0001);
  });

  // --- CMA, STC, CMC ---

  it("CMA: should complement A", () => {
    cpu.regs.a = 0x55;
    bus.memory[0] = 0x2f; // CMA
    cpu.step();
    expect(cpu.regs.a).toBe(0xaa);
  });

  it("STC/CMC: should set then complement carry", () => {
    bus.memory[0] = 0x37; // STC
    bus.memory[1] = 0x3f; // CMC
    cpu.step();
    expect(cpu.regs.flagCY).toBe(true);
    cpu.step();
    expect(cpu.regs.flagCY).toBe(false);
  });

  // --- NOP timing ---

  it("NOP: should take 4 T-states and advance PC by 1", () => {
    bus.memory[0] = 0x00; // NOP
    const t = cpu.step();
    expect(t).toBe(4);
    expect(cpu.pc).toBe(1);
  });

  // --- T-state timing verification ---

  it("MOV r,r timing: 5 T-states for register-to-register", () => {
    bus.memory[0] = 0x40; // MOV B,B
    expect(cpu.step()).toBe(5);
  });

  it("ADD M timing: 7 T-states for memory operand", () => {
    cpu.regs.hl = 0x1000;
    bus.memory[0] = 0x86; // ADD M
    expect(cpu.step()).toBe(7);
  });

  it("PUSH timing: 11 T-states", () => {
    cpu.regs.sp = 0xfffe;
    bus.memory[0] = 0xc5; // PUSH B
    expect(cpu.step()).toBe(11);
  });

  it("POP timing: 10 T-states", () => {
    cpu.regs.sp = 0xfff0;
    bus.memory[0] = 0xc1; // POP B
    expect(cpu.step()).toBe(10);
  });
});

describe("I8085 CPU", () => {
  let bus: TestBus;
  let cpu: I8085;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new I8085("cpu85", bus);
    cpu.reset();
  });

  // --- RIM instruction ---

  it("RIM: should read interrupt mask and pending status into A", () => {
    // Set up state
    cpu.sid = true;
    cpu.latch75 = true;
    cpu.pending65 = false;
    cpu.pending55 = true;
    cpu.mask75 = true;
    cpu.mask65 = false;
    cpu.mask55 = true;
    // Enable interrupts via EI + NOP
    loadProgram(bus, cpu, [0xfb, 0x00, 0x20]); // EI, NOP, RIM
    cpu.sid = true;
    cpu.latch75 = true;
    cpu.pending65 = false;
    cpu.pending55 = true;
    cpu.mask75 = true;
    cpu.mask65 = false;
    cpu.mask55 = true;

    cpu.step(); // EI
    cpu.step(); // NOP (interrupts now enabled)

    // Set state right before RIM
    cpu.sid = true;
    cpu.latch75 = true;
    cpu.pending65 = false;
    cpu.pending55 = true;
    cpu.mask75 = true;
    cpu.mask65 = false;
    cpu.mask55 = true;

    const t = cpu.step(); // RIM
    expect(t).toBe(4);

    const a = cpu.regs.a;
    // Bit 7: SID=1
    expect((a >> 7) & 1).toBe(1);
    // Bit 6: I7.5=1 (latched)
    expect((a >> 6) & 1).toBe(1);
    // Bit 5: I6.5=0
    expect((a >> 5) & 1).toBe(0);
    // Bit 4: I5.5=1
    expect((a >> 4) & 1).toBe(1);
    // Bit 3: IE=1
    expect((a >> 3) & 1).toBe(1);
    // Bit 2: M7.5=1
    expect((a >> 2) & 1).toBe(1);
    // Bit 1: M6.5=0
    expect((a >> 1) & 1).toBe(0);
    // Bit 0: M5.5=1
    expect(a & 1).toBe(1);
  });

  // --- SIM instruction ---

  it("SIM: should set interrupt masks when MSE=1", () => {
    cpu.mask55 = true;
    cpu.mask65 = true;
    cpu.mask75 = true;

    // SIM with A = 0b00001_000 | masks: MSE=1, M7.5=0, M6.5=0, M5.5=0 => unmask all
    cpu.regs.a = 0x08; // MSE=1, all masks cleared
    bus.memory[0] = 0x30; // SIM
    cpu.step();

    expect(cpu.mask55).toBe(false);
    expect(cpu.mask65).toBe(false);
    expect(cpu.mask75).toBe(false);
  });

  it("SIM: should reset RST 7.5 latch when R7.5=1", () => {
    cpu.latch75 = true;
    cpu.regs.a = 0x10; // R7.5=1, MSE=0
    bus.memory[0] = 0x30; // SIM
    cpu.step();
    expect(cpu.latch75).toBe(false);
  });

  it("SIM: should set SOD when SDE=1", () => {
    cpu.sod = false;
    cpu.regs.a = 0xc0; // SOD=1, SDE=1
    bus.memory[0] = 0x30; // SIM
    cpu.step();
    expect(cpu.sod).toBe(true);
  });

  it("SIM: should not set SOD when SDE=0", () => {
    cpu.sod = false;
    cpu.regs.a = 0x80; // SOD=1, SDE=0
    bus.memory[0] = 0x30; // SIM
    cpu.step();
    expect(cpu.sod).toBe(false);
  });

  // --- 8085 Interrupt handling ---

  it("TRAP: should be non-maskable and vector to 0x0024", () => {
    cpu.regs.sp = 0xfffe;
    // PC is at 0, load NOP
    bus.memory[0] = 0x00;
    cpu.step(); // NOP, PC now 1

    cpu.setTrap(true);
    const t = cpu.handleInterrupts();
    expect(t).toBe(12);
    expect(cpu.pc).toBe(0x0024);
    // Return address should be on stack
    expect(bus.readWord(cpu.regs.sp)).toBe(0x0001);
  });

  it("RST 7.5: should vector to 0x003C when unmasked and enabled", () => {
    cpu.regs.sp = 0xfffe;
    // Enable interrupts
    loadProgram(bus, cpu, [0xfb, 0x00]); // EI, NOP
    cpu.step(); // EI
    cpu.step(); // NOP, interrupts now enabled

    // Unmask RST 7.5
    cpu.mask75 = false;
    cpu.setRst75(true); // Set the latch

    const t = cpu.handleInterrupts();
    expect(t).toBe(12);
    expect(cpu.pc).toBe(0x003c);
    expect(cpu.latch75).toBe(false); // latch cleared after servicing
  });

  it("RST 6.5: should vector to 0x0034 when pending, unmasked, enabled", () => {
    cpu.regs.sp = 0xfffe;
    loadProgram(bus, cpu, [0xfb, 0x00]); // EI, NOP
    cpu.step(); // EI
    cpu.step(); // NOP

    cpu.mask65 = false;
    cpu.setRst65(true);

    const t = cpu.handleInterrupts();
    expect(t).toBe(12);
    expect(cpu.pc).toBe(0x0034);
  });

  it("RST 5.5: should vector to 0x002C when pending, unmasked, enabled", () => {
    cpu.regs.sp = 0xfffe;
    loadProgram(bus, cpu, [0xfb, 0x00]); // EI, NOP
    cpu.step(); // EI
    cpu.step(); // NOP

    cpu.mask55 = false;
    cpu.setRst55(true);

    const t = cpu.handleInterrupts();
    expect(t).toBe(12);
    expect(cpu.pc).toBe(0x002c);
  });

  it("Masked interrupt should not fire", () => {
    cpu.regs.sp = 0xfffe;
    loadProgram(bus, cpu, [0xfb, 0x00]); // EI, NOP
    cpu.step(); // EI
    cpu.step(); // NOP

    cpu.mask75 = true; // masked
    cpu.setRst75(true);

    const t = cpu.handleInterrupts();
    expect(t).toBe(0);
    expect(cpu.pc).toBe(0x0002); // unchanged
  });

  it("8085 executes standard 8080 instructions correctly", () => {
    // MVI A, 0x42
    loadProgram(bus, cpu, [0x3e, 0x42]);
    cpu.step();
    expect(cpu.regs.a).toBe(0x42);
  });
});

describe("OPCODES_8080, opcode for opcode", () => {
  it("has the 8080's T-states: what an opcode takes when its condition fails, or always", () => {
    // The 8080A's counts, as its datasheet and MAME's i8085 core (lut_cycles_8080) have them.
    const BASE = [
      /* 0 */ 4, 10, 7, 5, 5, 5, 7, 4, 4, 10, 7, 5, 5, 5, 7, 4,
      /* 1 */ 4, 10, 7, 5, 5, 5, 7, 4, 4, 10, 7, 5, 5, 5, 7, 4,
      /* 2 */ 4, 10, 16, 5, 5, 5, 7, 4, 4, 10, 16, 5, 5, 5, 7, 4,
      /* 3 */ 4, 10, 13, 5, 10, 10, 10, 4, 4, 10, 13, 5, 5, 5, 7, 4,
      /* 4 */ 5, 5, 5, 5, 5, 5, 7, 5, 5, 5, 5, 5, 5, 5, 7, 5,
      /* 5 */ 5, 5, 5, 5, 5, 5, 7, 5, 5, 5, 5, 5, 5, 5, 7, 5,
      /* 6 */ 5, 5, 5, 5, 5, 5, 7, 5, 5, 5, 5, 5, 5, 5, 7, 5,
      /* 7 */ 7, 7, 7, 7, 7, 7, 7, 7, 5, 5, 5, 5, 5, 5, 7, 5,
      /* 8 */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* 9 */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* A */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* B */ 4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
      /* C */ 5, 10, 10, 10, 11, 11, 7, 11, 5, 10, 10, 10, 11, 11, 7, 11,
      /* D */ 5, 10, 10, 10, 11, 11, 7, 11, 5, 10, 10, 10, 11, 11, 7, 11,
      /* E */ 5, 10, 10, 18, 11, 11, 7, 11, 5, 5, 10, 4, 11, 11, 7, 11,
      /* F */ 5, 10, 10, 4, 11, 11, 7, 11, 5, 5, 10, 4, 11, 11, 7, 11,
    ];
    // A call or a return that is taken adds 6; CALL, and the three opcodes that run as it, always do.
    const taken = (opcode: number) => ((opcode & 0xc7) === 0xc4 || (opcode & 0xc7) === 0xc0 || [0xcd, 0xdd, 0xed, 0xfd].includes(opcode) ? 6 : 0);
    const conditional = (opcode: number) => (opcode & 0xc7) === 0xc4 || (opcode & 0xc7) === 0xc0;

    const expected: Record<string, number[]> = {};
    const actual: Record<string, number[]> = {};
    OPCODES_8080.forEach((entry, opcode) => {
      const name = opcode.toString(16).padStart(2, "0");
      expected[name] = conditional(opcode) ? [BASE[opcode]!, BASE[opcode]! + 6] : [BASE[opcode]! + taken(opcode), BASE[opcode]! + taken(opcode)];
      actual[name] = [entry.tStatesNotTaken ?? entry.tStates, entry.tStates];
    });

    expect(actual).toEqual(expected);
  });
});

describe("OPCODES_8080 table shape", () => {
  it("carries timing only — mnemonics and lengths live in the assembler and disassembler", () => {
    expect(OPCODES_8080).toHaveLength(256);
    for (const [index, entry] of OPCODES_8080.entries()) {
      const keys = Object.keys(entry).sort();
      expect({ opcode: `0x${index.toString(16)}`, keys: keys.join() }).toEqual({
        opcode: `0x${index.toString(16)}`,
        keys: expect.stringMatching(/^tStates(,tStatesNotTaken)?$/),
      });
    }
  });
});
