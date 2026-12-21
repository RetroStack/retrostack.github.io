import { Z80Registers, FLAG_C, FLAG_N, FLAG_PV, FLAG_H, FLAG_Z, FLAG_S, FLAG_F3, FLAG_F5 } from "@/tools/ide/lib/cpu/z80/registers";
import { Z80ALU } from "@/tools/ide/lib/cpu/z80/alu";
import { Z80 } from "@/tools/ide/lib/cpu/z80/emulator";

// --- Test bus helper ---

function createTestBus() {
  const memory = new Uint8Array(65536);
  const io = new Uint8Array(256);
  let intPending = false;
  let nmiPending = false;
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
    checkNmi: () => {
      const r = nmiPending;
      nmiPending = false;
      return r;
    },
    setInterrupt: () => {
      intPending = true;
    },
    setNmi: () => {
      nmiPending = true;
    },
    getComponent: () => undefined,
    getComponents: () => [],
    tick: () => {},
  };
}

function createCpu() {
  const bus = createTestBus();
  const cpu = new Z80("test-z80", bus);
  cpu.reset();
  cpu.registers.a = 0;
  cpu.registers.f = 0;
  return { cpu, bus, reg: cpu.registers };
}

/** Load opcodes at a given address */
function loadCode(bus: ReturnType<typeof createTestBus>, addr: number, bytes: number[]) {
  for (let i = 0; i < bytes.length; i++) {
    bus.memory[(addr + i) & 0xffff] = bytes[i];
  }
}

// ============================================================
// REGISTER TESTS
// ============================================================

describe("Z80Registers", () => {
  let reg: Z80Registers;

  beforeEach(() => {
    reg = new Z80Registers();
    reg.reset();
  });

  it("should set/get 16-bit AF pair", () => {
    reg.af = 0x1234;
    expect(reg.a).toBe(0x12);
    expect(reg.f).toBe(0x34);
    expect(reg.af).toBe(0x1234);
  });

  it("should set/get 16-bit BC pair", () => {
    reg.bc = 0xabcd;
    expect(reg.b).toBe(0xab);
    expect(reg.c).toBe(0xcd);
    expect(reg.bc).toBe(0xabcd);
  });

  it("should set/get 16-bit DE pair", () => {
    reg.de = 0x5678;
    expect(reg.d).toBe(0x56);
    expect(reg.e).toBe(0x78);
  });

  it("should set/get 16-bit HL pair", () => {
    reg.hl = 0x9abc;
    expect(reg.h).toBe(0x9a);
    expect(reg.l).toBe(0xbc);
  });

  it("should access IX high/low bytes", () => {
    reg.ix = 0x1234;
    expect(reg.ixh).toBe(0x12);
    expect(reg.ixl).toBe(0x34);
    reg.ixh = 0xab;
    expect(reg.ix).toBe(0xab34);
    reg.ixl = 0xcd;
    expect(reg.ix).toBe(0xabcd);
  });

  it("should access IY high/low bytes", () => {
    reg.iy = 0x5678;
    expect(reg.iyh).toBe(0x56);
    expect(reg.iyl).toBe(0x78);
  });

  it("should get/set individual flag bits", () => {
    reg.f = 0;
    reg.flagS = true;
    expect(reg.f & FLAG_S).toBe(FLAG_S);
    reg.flagZ = true;
    expect(reg.f & FLAG_Z).toBe(FLAG_Z);
    reg.flagC = true;
    expect(reg.f & FLAG_C).toBe(FLAG_C);
    reg.flagH = true;
    expect(reg.f & FLAG_H).toBe(FLAG_H);
    reg.flagN = true;
    expect(reg.f & FLAG_N).toBe(FLAG_N);
    reg.flagPV = true;
    expect(reg.f & FLAG_PV).toBe(FLAG_PV);
  });

  it("should exchange AF with AF'", () => {
    reg.a = 0x11;
    reg.f = 0x22;
    reg.a_ = 0x33;
    reg.f_ = 0x44;
    reg.exchangeAF();
    expect(reg.a).toBe(0x33);
    expect(reg.f).toBe(0x44);
    expect(reg.a_).toBe(0x11);
    expect(reg.f_).toBe(0x22);
  });

  it("should exchange main register set (EXX)", () => {
    reg.bc = 0x1111;
    reg.de = 0x2222;
    reg.hl = 0x3333;
    reg.b_ = 0xaa;
    reg.c_ = 0xbb;
    reg.d_ = 0xcc;
    reg.e_ = 0xdd;
    reg.h_ = 0xee;
    reg.l_ = 0xff;
    reg.exchangeMain();
    expect(reg.bc).toBe(0xaabb);
    expect(reg.de).toBe(0xccdd);
    expect(reg.hl).toBe(0xeeff);
  });

  it("should increment R register preserving bit 7", () => {
    reg.r = 0x80;
    reg.incR();
    expect(reg.r).toBe(0x81);
    reg.r = 0xff;
    reg.incR();
    expect(reg.r).toBe(0x80); // bit 7 preserved, lower 7 wrap to 0
  });
});

// ============================================================
// ALU TESTS
// ============================================================

describe("Z80ALU", () => {
  let reg: Z80Registers;
  let alu: Z80ALU;

  beforeEach(() => {
    reg = new Z80Registers();
    reg.reset();
    reg.a = 0;
    reg.f = 0;
    alu = new Z80ALU(reg);
  });

  it("add8 should add correctly and set flags", () => {
    const result = alu.add8(0x3a, 0x28);
    expect(result).toBe(0x62);
    expect(reg.f & FLAG_C).toBe(0);
    expect(reg.f & FLAG_Z).toBe(0);
    expect(reg.f & FLAG_N).toBe(0);
  });

  it("add8 should set carry on overflow", () => {
    const result = alu.add8(0xff, 0x01);
    expect(result).toBe(0x00);
    expect(reg.f & FLAG_C).toBeTruthy();
    expect(reg.f & FLAG_Z).toBeTruthy();
  });

  it("add8 should set overflow flag", () => {
    const result = alu.add8(0x7f, 0x01);
    expect(result).toBe(0x80);
    expect(reg.f & FLAG_PV).toBeTruthy(); // overflow: positive + positive = negative
    expect(reg.f & FLAG_S).toBeTruthy();
  });

  it("sub8 should subtract and set flags", () => {
    const result = alu.sub8(0x50, 0x30);
    expect(result).toBe(0x20);
    expect(reg.f & FLAG_N).toBeTruthy();
    expect(reg.f & FLAG_C).toBe(0);
  });

  it("sub8 should set carry (borrow) flag", () => {
    const result = alu.sub8(0x10, 0x20);
    expect(result).toBe(0xf0);
    expect(reg.f & FLAG_C).toBeTruthy();
    expect(reg.f & FLAG_S).toBeTruthy();
  });

  it("and8 should AND with accumulator", () => {
    reg.a = 0b11001100;
    alu.and8(0b10101010);
    expect(reg.a).toBe(0b10001000);
    expect(reg.f & FLAG_H).toBeTruthy();
    expect(reg.f & FLAG_C).toBe(0);
    expect(reg.f & FLAG_N).toBe(0);
  });

  it("or8 should OR with accumulator", () => {
    reg.a = 0b11001100;
    alu.or8(0b10101010);
    expect(reg.a).toBe(0b11101110);
    expect(reg.f & FLAG_H).toBe(0);
  });

  it("xor8 should XOR with accumulator", () => {
    reg.a = 0xff;
    alu.xor8(0xff);
    expect(reg.a).toBe(0x00);
    expect(reg.f & FLAG_Z).toBeTruthy();
    expect(reg.f & FLAG_PV).toBeTruthy(); // even parity
  });

  it("cp8 should compare without storing result", () => {
    reg.a = 0x50;
    alu.cp8(0x50);
    expect(reg.a).toBe(0x50); // A unchanged
    expect(reg.f & FLAG_Z).toBeTruthy();
    expect(reg.f & FLAG_N).toBeTruthy();
  });

  it("cp8 should set F3/F5 from operand", () => {
    reg.a = 0x00;
    alu.cp8(0x28); // operand has bits 3 and 5 set
    expect(reg.f & FLAG_F3).toBeTruthy();
    expect(reg.f & FLAG_F5).toBeTruthy();
  });

  it("inc8 should increment and not affect carry", () => {
    reg.f = FLAG_C; // set carry
    const result = alu.inc8(0x0f);
    expect(result).toBe(0x10);
    expect(reg.f & FLAG_H).toBeTruthy();
    expect(reg.f & FLAG_C).toBeTruthy(); // carry unchanged
  });

  it("inc8 should detect overflow at 7F->80", () => {
    const result = alu.inc8(0x7f);
    expect(result).toBe(0x80);
    expect(reg.f & FLAG_PV).toBeTruthy();
    expect(reg.f & FLAG_S).toBeTruthy();
  });

  it("dec8 should decrement and not affect carry", () => {
    reg.f = FLAG_C;
    const result = alu.dec8(0x10);
    expect(result).toBe(0x0f);
    expect(reg.f & FLAG_H).toBeTruthy();
    expect(reg.f & FLAG_N).toBeTruthy();
    expect(reg.f & FLAG_C).toBeTruthy(); // carry unchanged
  });

  it("dec8 should detect overflow at 80->7F", () => {
    const result = alu.dec8(0x80);
    expect(result).toBe(0x7f);
    expect(reg.f & FLAG_PV).toBeTruthy();
  });

  it("add16 should only affect H, N, C flags", () => {
    reg.f = FLAG_S | FLAG_Z; // set S and Z
    const result = alu.add16(0x1000, 0x2000);
    expect(result).toBe(0x3000);
    expect(reg.f & FLAG_S).toBeTruthy(); // preserved
    expect(reg.f & FLAG_Z).toBeTruthy(); // preserved
    expect(reg.f & FLAG_N).toBe(0);
  });

  it("add16 should set carry on overflow", () => {
    const result = alu.add16(0xf000, 0x2000);
    expect(result).toBe(0x1000);
    expect(reg.f & FLAG_C).toBeTruthy();
  });

  it("neg should negate accumulator", () => {
    reg.a = 0x01;
    alu.neg();
    expect(reg.a).toBe(0xff);
    expect(reg.f & FLAG_C).toBeTruthy();
    expect(reg.f & FLAG_N).toBeTruthy();
  });

  it("neg 0x80 should set overflow", () => {
    reg.a = 0x80;
    alu.neg();
    expect(reg.a).toBe(0x80);
    expect(reg.f & FLAG_PV).toBeTruthy();
  });

  it("neg 0 should clear carry", () => {
    reg.a = 0;
    alu.neg();
    expect(reg.a).toBe(0);
    expect(reg.f & FLAG_C).toBe(0);
    expect(reg.f & FLAG_Z).toBeTruthy();
  });
});

// ============================================================
// SHIFT/ROTATE TESTS
// ============================================================

describe("Z80ALU shifts and rotates", () => {
  let reg: Z80Registers;
  let alu: Z80ALU;

  beforeEach(() => {
    reg = new Z80Registers();
    reg.reset();
    reg.a = 0;
    reg.f = 0;
    alu = new Z80ALU(reg);
  });

  it("rlc should rotate left circular", () => {
    const result = alu.rlc(0x85); // 10000101
    expect(result).toBe(0x0b); // 00001011
    expect(reg.f & FLAG_C).toBeTruthy();
  });

  it("rrc should rotate right circular", () => {
    const result = alu.rrc(0x85); // 10000101
    expect(result).toBe(0xc2); // 11000010
    expect(reg.f & FLAG_C).toBeTruthy();
  });

  it("sla should shift left arithmetic", () => {
    const result = alu.sla(0x80);
    expect(result).toBe(0x00);
    expect(reg.f & FLAG_C).toBeTruthy();
    expect(reg.f & FLAG_Z).toBeTruthy();
  });

  it("sra should shift right arithmetic preserving sign", () => {
    const result = alu.sra(0x80);
    expect(result).toBe(0xc0); // sign bit preserved
    expect(reg.f & FLAG_C).toBe(0);
  });

  it("srl should shift right logical", () => {
    const result = alu.srl(0x81);
    expect(result).toBe(0x40);
    expect(reg.f & FLAG_C).toBeTruthy();
  });

  it("sll (undocumented) should shift left and set bit 0", () => {
    const result = alu.sll(0x00);
    expect(result).toBe(0x01);
    expect(reg.f & FLAG_C).toBe(0);
  });

  it("bit should set Z when bit is 0", () => {
    alu.bit(0, 0xfe); // bit 0 is 0
    expect(reg.f & FLAG_Z).toBeTruthy();
    expect(reg.f & FLAG_PV).toBeTruthy(); // PV = copy of Z
    expect(reg.f & FLAG_H).toBeTruthy();
  });

  it("bit should clear Z when bit is 1", () => {
    alu.bit(7, 0x80); // bit 7 is 1
    expect(reg.f & FLAG_Z).toBe(0);
    expect(reg.f & FLAG_S).toBeTruthy(); // S set when testing bit 7
  });
});

// ============================================================
// CPU INSTRUCTION TESTS
// ============================================================

describe("Z80 CPU instructions", () => {
  let cpu: Z80;
  let bus: ReturnType<typeof createTestBus>;
  let reg: Z80Registers;

  beforeEach(() => {
    const ctx = createCpu();
    cpu = ctx.cpu;
    bus = ctx.bus;
    reg = ctx.reg;
  });

  // --- NOP ---

  it("NOP should take 4 T-states and advance PC", () => {
    loadCode(bus, 0, [0x00]);
    const t = cpu.step();
    expect(t).toBe(4);
    expect(reg.pc).toBe(1);
  });

  // --- LD r, r' ---

  it("LD B, A should copy A to B in 4 T-states", () => {
    reg.a = 0x42;
    loadCode(bus, 0, [0x47]); // LD B, A
    const t = cpu.step();
    expect(t).toBe(4);
    expect(reg.b).toBe(0x42);
  });

  it("LD A, C should copy C to A", () => {
    reg.c = 0x99;
    loadCode(bus, 0, [0x79]); // LD A, C
    cpu.step();
    expect(reg.a).toBe(0x99);
  });

  // --- LD r, n ---

  it("LD A, n should load immediate byte", () => {
    loadCode(bus, 0, [0x3e, 0x42]); // LD A, 0x42
    const t = cpu.step();
    expect(t).toBe(7);
    expect(reg.a).toBe(0x42);
  });

  it("LD B, n should load immediate byte", () => {
    loadCode(bus, 0, [0x06, 0xff]); // LD B, 0xFF
    cpu.step();
    expect(reg.b).toBe(0xff);
  });

  // --- LD (HL), n ---

  it("LD (HL), n should store to memory", () => {
    reg.hl = 0x5000;
    loadCode(bus, 0, [0x36, 0xaa]); // LD (HL), 0xAA
    const t = cpu.step();
    expect(t).toBe(10);
    expect(bus.memory[0x5000]).toBe(0xaa);
  });

  // --- LD rp, nn ---

  it("LD BC, nn should load 16-bit immediate", () => {
    loadCode(bus, 0, [0x01, 0x34, 0x12]); // LD BC, 0x1234
    const t = cpu.step();
    expect(t).toBe(10);
    expect(reg.bc).toBe(0x1234);
  });

  it("LD SP, nn should load 16-bit immediate", () => {
    loadCode(bus, 0, [0x31, 0x00, 0x80]); // LD SP, 0x8000
    cpu.step();
    expect(reg.sp).toBe(0x8000);
  });

  // --- Arithmetic ---

  it("ADD A, B should add B to A with correct flags", () => {
    reg.a = 0x30;
    reg.b = 0x12;
    loadCode(bus, 0, [0x80]); // ADD A, B
    const t = cpu.step();
    expect(t).toBe(4);
    expect(reg.a).toBe(0x42);
    expect(reg.f & FLAG_N).toBe(0);
  });

  it("ADD A, n should add immediate to A", () => {
    reg.a = 0x10;
    loadCode(bus, 0, [0xc6, 0x20]); // ADD A, 0x20
    const t = cpu.step();
    expect(t).toBe(7);
    expect(reg.a).toBe(0x30);
  });

  it("SUB B should subtract B from A", () => {
    reg.a = 0x50;
    reg.b = 0x20;
    loadCode(bus, 0, [0x90]); // SUB B
    cpu.step();
    expect(reg.a).toBe(0x30);
    expect(reg.f & FLAG_N).toBeTruthy();
  });

  it("AND C should AND C with A", () => {
    reg.a = 0xff;
    reg.c = 0x0f;
    loadCode(bus, 0, [0xa1]); // AND C
    cpu.step();
    expect(reg.a).toBe(0x0f);
  });

  it("OR D should OR D with A", () => {
    reg.a = 0xf0;
    reg.d = 0x0f;
    loadCode(bus, 0, [0xb2]); // OR D
    cpu.step();
    expect(reg.a).toBe(0xff);
  });

  it("XOR A should zero A and set Z flag", () => {
    reg.a = 0x55;
    loadCode(bus, 0, [0xaf]); // XOR A
    cpu.step();
    expect(reg.a).toBe(0x00);
    expect(reg.f & FLAG_Z).toBeTruthy();
  });

  it("CP n should compare without modifying A", () => {
    reg.a = 0x42;
    loadCode(bus, 0, [0xfe, 0x42]); // CP 0x42
    cpu.step();
    expect(reg.a).toBe(0x42);
    expect(reg.f & FLAG_Z).toBeTruthy();
  });

  // --- INC/DEC 8-bit ---

  it("INC B should increment B", () => {
    reg.b = 0x0f;
    loadCode(bus, 0, [0x04]); // INC B
    const t = cpu.step();
    expect(t).toBe(4);
    expect(reg.b).toBe(0x10);
    expect(reg.f & FLAG_H).toBeTruthy();
  });

  it("DEC C should decrement C", () => {
    reg.c = 0x01;
    loadCode(bus, 0, [0x0d]); // DEC C
    cpu.step();
    expect(reg.c).toBe(0x00);
    expect(reg.f & FLAG_Z).toBeTruthy();
    expect(reg.f & FLAG_N).toBeTruthy();
  });

  it("INC/DEC should not affect carry flag", () => {
    reg.a = 0xff;
    reg.f = FLAG_C;
    loadCode(bus, 0, [0x3c]); // INC A
    cpu.step();
    expect(reg.a).toBe(0x00);
    expect(reg.f & FLAG_C).toBeTruthy(); // carry preserved
    expect(reg.f & FLAG_Z).toBeTruthy();
  });

  // --- INC/DEC 16-bit ---

  it("INC BC should increment BC", () => {
    reg.bc = 0x00ff;
    loadCode(bus, 0, [0x03]); // INC BC
    const t = cpu.step();
    expect(t).toBe(6);
    expect(reg.bc).toBe(0x0100);
  });

  it("DEC DE should decrement DE", () => {
    reg.de = 0x0100;
    loadCode(bus, 0, [0x1b]); // DEC DE
    cpu.step();
    expect(reg.de).toBe(0x00ff);
  });

  // --- ADD HL, rp ---

  it("ADD HL, BC should add BC to HL", () => {
    reg.hl = 0x1000;
    reg.bc = 0x2000;
    loadCode(bus, 0, [0x09]); // ADD HL, BC
    const t = cpu.step();
    expect(t).toBe(11);
    expect(reg.hl).toBe(0x3000);
  });

  // --- JP nn ---

  it("JP nn should jump to address", () => {
    loadCode(bus, 0, [0xc3, 0x00, 0x50]); // JP 0x5000
    const t = cpu.step();
    expect(t).toBe(10);
    expect(reg.pc).toBe(0x5000);
  });

  // --- JR d ---

  it("JR d should do relative jump", () => {
    loadCode(bus, 0, [0x18, 0x05]); // JR +5
    const t = cpu.step();
    expect(t).toBe(12);
    expect(reg.pc).toBe(7); // 2 (instruction length) + 5
  });

  it("JR d should handle negative displacement", () => {
    reg.pc = 0x10;
    loadCode(bus, 0x10, [0x18, 0xfe]); // JR -2 (infinite loop)
    cpu.step();
    expect(reg.pc).toBe(0x10);
  });

  // --- JR cc, d ---

  it("JR NZ, d should jump when Z is clear", () => {
    reg.f = 0; // Z clear
    loadCode(bus, 0, [0x20, 0x05]); // JR NZ, +5
    const t = cpu.step();
    expect(t).toBe(12);
    expect(reg.pc).toBe(7);
  });

  it("JR NZ, d should not jump when Z is set", () => {
    reg.f = FLAG_Z;
    loadCode(bus, 0, [0x20, 0x05]); // JR NZ, +5
    const t = cpu.step();
    expect(t).toBe(7);
    expect(reg.pc).toBe(2);
  });

  // --- DJNZ ---

  it("DJNZ should decrement B and jump when B != 0", () => {
    reg.b = 5;
    loadCode(bus, 0, [0x10, 0xfe]); // DJNZ -2
    const t = cpu.step();
    expect(t).toBe(13);
    expect(reg.b).toBe(4);
    expect(reg.pc).toBe(0); // loops back
  });

  it("DJNZ should not jump when B becomes 0", () => {
    reg.b = 1;
    loadCode(bus, 0, [0x10, 0xfe]); // DJNZ -2
    const t = cpu.step();
    expect(t).toBe(8);
    expect(reg.b).toBe(0);
    expect(reg.pc).toBe(2);
  });

  // --- CALL nn / RET ---

  it("CALL nn should push PC and jump", () => {
    reg.sp = 0xff00;
    loadCode(bus, 0, [0xcd, 0x00, 0x30]); // CALL 0x3000
    const t = cpu.step();
    expect(t).toBe(17);
    expect(reg.pc).toBe(0x3000);
    expect(reg.sp).toBe(0xfefe);
    // Return address should be 3 (after the CALL instruction)
    expect(bus.readWord(reg.sp)).toBe(3);
  });

  it("RET should pop PC from stack", () => {
    reg.sp = 0xfefe;
    bus.writeWord(0xfefe, 0x1234);
    loadCode(bus, 0, [0xc9]); // RET
    const t = cpu.step();
    expect(t).toBe(10);
    expect(reg.pc).toBe(0x1234);
    expect(reg.sp).toBe(0xff00);
  });

  // --- PUSH / POP ---

  it("PUSH BC / POP DE should round-trip", () => {
    reg.sp = 0xff00;
    reg.bc = 0x1234;
    loadCode(bus, 0, [0xc5, 0xd1]); // PUSH BC, POP DE
    const t1 = cpu.step();
    expect(t1).toBe(11);
    expect(reg.sp).toBe(0xfefe);
    const t2 = cpu.step();
    expect(t2).toBe(10);
    expect(reg.de).toBe(0x1234);
    expect(reg.sp).toBe(0xff00);
  });

  it("PUSH AF / POP AF should preserve flags", () => {
    reg.sp = 0xff00;
    reg.af = 0xaabb;
    loadCode(bus, 0, [0xf5, 0xf1]); // PUSH AF, POP AF
    cpu.step();
    reg.af = 0x0000;
    cpu.step();
    expect(reg.af).toBe(0xaabb);
  });

  // --- CB prefix: rotates/shifts ---

  it("RLC B should rotate B left circular", () => {
    reg.b = 0x85; // 10000101
    loadCode(bus, 0, [0xcb, 0x00]); // RLC B
    const t = cpu.step();
    expect(t).toBe(8);
    expect(reg.b).toBe(0x0b); // 00001011
    expect(reg.f & FLAG_C).toBeTruthy();
  });

  it("RRC A should rotate A right circular", () => {
    reg.a = 0x01;
    loadCode(bus, 0, [0xcb, 0x0f]); // RRC A
    cpu.step();
    expect(reg.a).toBe(0x80);
    expect(reg.f & FLAG_C).toBeTruthy();
  });

  it("SLA D should shift D left", () => {
    reg.d = 0x80;
    loadCode(bus, 0, [0xcb, 0x22]); // SLA D
    cpu.step();
    expect(reg.d).toBe(0x00);
    expect(reg.f & FLAG_C).toBeTruthy();
    expect(reg.f & FLAG_Z).toBeTruthy();
  });

  it("SRL E should shift E right", () => {
    reg.e = 0x01;
    loadCode(bus, 0, [0xcb, 0x3b]); // SRL E
    cpu.step();
    expect(reg.e).toBe(0x00);
    expect(reg.f & FLAG_C).toBeTruthy();
    expect(reg.f & FLAG_Z).toBeTruthy();
  });

  // --- CB prefix: BIT/SET/RES ---

  it("BIT 7, A should test bit 7", () => {
    reg.a = 0x80;
    loadCode(bus, 0, [0xcb, 0x7f]); // BIT 7, A
    cpu.step();
    expect(reg.f & FLAG_Z).toBe(0); // bit 7 is set
    expect(reg.f & FLAG_S).toBeTruthy();
    expect(reg.f & FLAG_H).toBeTruthy();
  });

  it("BIT 0, B should set Z when bit is 0", () => {
    reg.b = 0xfe;
    loadCode(bus, 0, [0xcb, 0x40]); // BIT 0, B
    cpu.step();
    expect(reg.f & FLAG_Z).toBeTruthy();
  });

  it("SET 3, C should set bit 3", () => {
    reg.c = 0x00;
    loadCode(bus, 0, [0xcb, 0xd9]); // SET 3, C
    cpu.step();
    expect(reg.c).toBe(0x08);
  });

  it("RES 7, A should clear bit 7", () => {
    reg.a = 0xff;
    loadCode(bus, 0, [0xcb, 0xbf]); // RES 7, A
    cpu.step();
    expect(reg.a).toBe(0x7f);
  });

  // --- Block instructions ---

  it("LDI should copy one byte and decrement BC", () => {
    reg.hl = 0x1000;
    reg.de = 0x2000;
    reg.bc = 0x0003;
    bus.memory[0x1000] = 0x42;
    loadCode(bus, 0, [0xed, 0xa0]); // LDI
    const t = cpu.step();
    expect(t).toBe(16);
    expect(bus.memory[0x2000]).toBe(0x42);
    expect(reg.hl).toBe(0x1001);
    expect(reg.de).toBe(0x2001);
    expect(reg.bc).toBe(0x0002);
    expect(reg.f & FLAG_PV).toBeTruthy(); // BC != 0
  });

  it("LDIR should copy until BC=0", () => {
    reg.hl = 0x1000;
    reg.de = 0x2000;
    reg.bc = 0x0003;
    bus.memory[0x1000] = 0xaa;
    bus.memory[0x1001] = 0xbb;
    bus.memory[0x1002] = 0xcc;
    loadCode(bus, 0, [0xed, 0xb0]); // LDIR

    // LDIR repeats: first two iterations take 21 T-states, last takes 16
    let total = 0;
    total += cpu.step(); // first iteration (BC=2, repeats)
    expect(reg.bc).toBe(2);
    total += cpu.step(); // second iteration (BC=1, repeats)
    expect(reg.bc).toBe(1);
    total += cpu.step(); // third iteration (BC=0, done)
    expect(reg.bc).toBe(0);
    expect(total).toBe(21 + 21 + 16);

    expect(bus.memory[0x2000]).toBe(0xaa);
    expect(bus.memory[0x2001]).toBe(0xbb);
    expect(bus.memory[0x2002]).toBe(0xcc);
  });

  // --- I/O ---

  it("IN A, (n) should read from port", () => {
    reg.a = 0x10; // A forms high byte of port
    bus.io[0x42] = 0x99;
    loadCode(bus, 0, [0xdb, 0x42]); // IN A, (0x42)
    const t = cpu.step();
    expect(t).toBe(11);
    expect(reg.a).toBe(0x99);
  });

  it("OUT (n), A should write to port", () => {
    reg.a = 0x55;
    loadCode(bus, 0, [0xd3, 0x10]); // OUT (0x10), A
    const t = cpu.step();
    expect(t).toBe(11);
    expect(bus.io[0x10]).toBe(0x55);
  });

  it("IN r, (C) should read port and set flags (ED prefix)", () => {
    reg.bc = 0x0042;
    bus.io[0x42] = 0x80;
    loadCode(bus, 0, [0xed, 0x50]); // IN D, (C)
    const t = cpu.step();
    expect(t).toBe(12);
    expect(reg.d).toBe(0x80);
    expect(reg.f & FLAG_S).toBeTruthy();
    expect(reg.f & FLAG_Z).toBe(0);
  });

  it("OUT (C), r should write register to port (ED prefix)", () => {
    reg.bc = 0x0042;
    reg.d = 0xaa;
    loadCode(bus, 0, [0xed, 0x51]); // OUT (C), D
    const t = cpu.step();
    expect(t).toBe(12);
    expect(bus.io[0x42]).toBe(0xaa);
  });

  // --- HALT ---

  it("HALT should set halted flag and execute NOPs", () => {
    loadCode(bus, 0, [0x76]); // HALT
    const t = cpu.step();
    expect(t).toBe(4);
    expect(cpu.halted).toBe(true);
    // Subsequent steps should return 4 (NOP)
    const t2 = cpu.step();
    expect(t2).toBe(4);
  });

  // --- EX DE, HL ---

  it("EX DE, HL should swap DE and HL", () => {
    reg.de = 0x1234;
    reg.hl = 0x5678;
    loadCode(bus, 0, [0xeb]); // EX DE, HL
    cpu.step();
    expect(reg.de).toBe(0x5678);
    expect(reg.hl).toBe(0x1234);
  });

  // --- EX AF, AF' ---

  it("EX AF, AF' should swap AF registers", () => {
    reg.af = 0x1122;
    reg.a_ = 0x33;
    reg.f_ = 0x44;
    loadCode(bus, 0, [0x08]); // EX AF, AF'
    cpu.step();
    expect(reg.af).toBe(0x3344);
  });

  // --- EXX ---

  it("EXX should swap BC, DE, HL with alternates", () => {
    reg.bc = 0x1111;
    reg.de = 0x2222;
    reg.hl = 0x3333;
    reg.b_ = 0xaa; reg.c_ = 0xbb;
    reg.d_ = 0xcc; reg.e_ = 0xdd;
    reg.h_ = 0xee; reg.l_ = 0xff;
    loadCode(bus, 0, [0xd9]); // EXX
    cpu.step();
    expect(reg.bc).toBe(0xaabb);
    expect(reg.de).toBe(0xccdd);
    expect(reg.hl).toBe(0xeeff);
  });

  // --- JP (HL) ---

  it("JP (HL) should set PC to HL", () => {
    reg.hl = 0x4000;
    loadCode(bus, 0, [0xe9]); // JP (HL)
    const t = cpu.step();
    expect(t).toBe(4);
    expect(reg.pc).toBe(0x4000);
  });

  // --- Conditional jumps ---

  it("JP Z, nn should jump when Z is set", () => {
    reg.f = FLAG_Z;
    loadCode(bus, 0, [0xca, 0x00, 0x50]); // JP Z, 0x5000
    cpu.step();
    expect(reg.pc).toBe(0x5000);
  });

  it("JP Z, nn should not jump when Z is clear", () => {
    reg.f = 0;
    loadCode(bus, 0, [0xca, 0x00, 0x50]); // JP Z, 0x5000
    cpu.step();
    expect(reg.pc).toBe(3);
  });

  // --- CALL cc, nn ---

  it("CALL NZ, nn should call when Z is clear", () => {
    reg.sp = 0xff00;
    reg.f = 0;
    loadCode(bus, 0, [0xc4, 0x00, 0x30]); // CALL NZ, 0x3000
    const t = cpu.step();
    expect(t).toBe(17);
    expect(reg.pc).toBe(0x3000);
  });

  it("CALL NZ, nn should not call when Z is set", () => {
    reg.sp = 0xff00;
    reg.f = FLAG_Z;
    loadCode(bus, 0, [0xc4, 0x00, 0x30]); // CALL NZ, 0x3000
    const t = cpu.step();
    expect(t).toBe(10);
    expect(reg.pc).toBe(3);
  });

  // --- RET cc ---

  it("RET Z should return when Z is set", () => {
    reg.sp = 0xfe00;
    reg.f = FLAG_Z;
    bus.writeWord(0xfe00, 0x1234);
    loadCode(bus, 0, [0xc8]); // RET Z
    const t = cpu.step();
    expect(t).toBe(11);
    expect(reg.pc).toBe(0x1234);
  });

  it("RET Z should not return when Z is clear", () => {
    reg.sp = 0xfe00;
    reg.f = 0;
    bus.writeWord(0xfe00, 0x1234);
    loadCode(bus, 0, [0xc8]); // RET Z
    const t = cpu.step();
    expect(t).toBe(5);
    expect(reg.pc).toBe(1);
  });

  // --- RST ---

  it("RST 38h should push PC and jump to 0x0038", () => {
    reg.sp = 0xff00;
    reg.pc = 0x0100;
    loadCode(bus, 0x0100, [0xff]); // RST 38h
    const t = cpu.step();
    expect(t).toBe(11);
    expect(reg.pc).toBe(0x0038);
    expect(bus.readWord(reg.sp)).toBe(0x0101);
  });

  // --- SCF / CCF / CPL ---

  it("SCF should set carry flag", () => {
    reg.f = 0;
    loadCode(bus, 0, [0x37]); // SCF
    cpu.step();
    expect(reg.f & FLAG_C).toBeTruthy();
    expect(reg.f & FLAG_N).toBe(0);
    expect(reg.f & FLAG_H).toBe(0);
  });

  it("CCF should complement carry flag", () => {
    reg.f = FLAG_C;
    reg.a = 0;
    loadCode(bus, 0, [0x3f]); // CCF
    cpu.step();
    expect(reg.f & FLAG_C).toBe(0);
    expect(reg.f & FLAG_H).toBeTruthy(); // old carry goes to H
  });

  it("CPL should complement accumulator", () => {
    reg.a = 0x55;
    loadCode(bus, 0, [0x2f]); // CPL
    cpu.step();
    expect(reg.a).toBe(0xaa);
    expect(reg.f & FLAG_H).toBeTruthy();
    expect(reg.f & FLAG_N).toBeTruthy();
  });

  // --- DI / EI ---

  it("DI should disable interrupts", () => {
    reg.iff1 = true;
    reg.iff2 = true;
    loadCode(bus, 0, [0xf3]); // DI
    cpu.step();
    expect(reg.iff1).toBe(false);
    expect(reg.iff2).toBe(false);
  });

  it("EI should enable interrupts after next instruction", () => {
    reg.iff1 = false;
    reg.iff2 = false;
    loadCode(bus, 0, [0xfb, 0x00]); // EI, NOP
    cpu.step(); // EI
    // After EI, interrupts still disabled until after next instruction
    expect(reg.iff1).toBe(false);
    cpu.step(); // NOP — now EI takes effect
    expect(reg.iff1).toBe(true);
    expect(reg.iff2).toBe(true);
  });

  describe("an EI that is still waiting when an interrupt comes", () => {
    // EI holds maskable interrupts off for one more instruction. The flag
    // for that was looked at by the next instruction alone: the interrupt
    // handlers neither heeded it nor cleared it.
    const EI = 0xfb;
    const NOP = 0x00;

    it("holds off an INT straight after a second EI, with interrupts already on", () => {
      // IFF1 was already set, so the INT was taken straight after the EI.
      reg.iff1 = true;
      reg.iff2 = true;
      reg.sp = 0x8000;
      loadCode(bus, 0, [EI, NOP, NOP]);
      cpu.step(); // EI
      bus.setInterrupt();

      expect(cpu.handleInterrupts()).toBe(0);
      expect(reg.pc).toBe(1);

      // It is taken after the instruction that follows.
      cpu.step();
      bus.setInterrupt();
      expect(cpu.handleInterrupts()).toBe(13);
      expect(reg.pc).toBe(0x0038);
    });

    it("lets one in after the instruction that follows, into a routine that runs with interrupts off", () => {
      reg.iff1 = true;
      reg.iff2 = true;
      reg.sp = 0x8000;
      loadCode(bus, 0, [EI, NOP]);
      loadCode(bus, 0x0038, [NOP, NOP]);
      cpu.step(); // EI
      cpu.step(); // NOP
      bus.setInterrupt();
      cpu.handleInterrupts();
      cpu.step(); // the routine's first instruction

      expect([reg.pc, reg.iff1]).toEqual([0x0039, false]);
    });

    it("is not left to enable INT inside an NMI routine that follows it", () => {
      reg.iff1 = false;
      reg.iff2 = false;
      reg.sp = 0x8000;
      loadCode(bus, 0, [EI, NOP]);
      loadCode(bus, 0x0066, [NOP, NOP]);
      cpu.step(); // EI
      bus.setNmi();
      expect(cpu.handleInterrupts()).toBe(11);

      // The EI had run: IFF2 remembers interrupts on, for RETN to put back.
      expect([reg.pc, reg.iff1, reg.iff2]).toEqual([0x0066, false, true]);
      cpu.step(); // the routine's first instruction
      expect(reg.iff1).toBe(false);
    });

    it("is not left to enable INT after the NMI a HALT takes, either", () => {
      reg.sp = 0x8000;
      loadCode(bus, 0, [EI]);
      loadCode(bus, 0x0066, [NOP]);
      cpu.step(); // EI
      cpu.triggerNmi();

      expect([reg.iff1, reg.iff2]).toEqual([false, true]);
      cpu.step();
      expect(reg.iff1).toBe(false);
    });

    it("is part of a saved state, and of nothing a state without it is put back into", () => {
      loadCode(bus, 0, [EI, NOP, NOP]);
      cpu.step(); // EI
      const saved = cpu.getState();

      // Put back, the instruction after the EI turns interrupts on.
      const other = createCpu();
      loadCode(other.bus, 0, [EI, NOP, NOP]);
      other.cpu.setState(saved);
      other.cpu.step();
      expect(other.reg.iff1).toBe(true);

      // A state of a machine that ran no EI, into this one that did.
      cpu.setState({ ...createCpu().cpu.getState(), pc: 1 });
      cpu.step();
      expect(reg.iff1).toBe(false);
    });
  });

  describe("the interrupt mode", () => {
    it("is 0, 1 or 2: a register write of anything else is refused", () => {
      // IM was a byte like any other. Mode 3 is none, and with it an INT was
      // taken for nothing: interrupts went off and no routine was entered.
      expect(cpu.setRegister("im", 3)).toBe(false);
      expect(cpu.setRegister("im", 0xff)).toBe(false);
      expect(reg.im).toBe(0);
      expect(cpu.setRegister("im", 2)).toBe(true);
      expect(reg.im).toBe(2);
    });

    it("is one of them after a state is put back, whatever the state says", () => {
      cpu.setState({ im: 7 });

      expect(reg.im).toBeLessThanOrEqual(2);
      // And an INT then enters a routine.
      reg.iff1 = true;
      reg.sp = 0x8000;
      bus.setInterrupt();
      expect(cpu.handleInterrupts()).toBeGreaterThan(0);
    });
  });

  // --- LD SP, HL ---

  it("LD SP, HL should copy HL to SP", () => {
    reg.hl = 0x4000;
    loadCode(bus, 0, [0xf9]); // LD SP, HL
    const t = cpu.step();
    expect(t).toBe(6);
    expect(reg.sp).toBe(0x4000);
  });

  // --- ED prefix: SBC HL, rp / ADC HL, rp ---

  it("SBC HL, BC should subtract with borrow", () => {
    reg.hl = 0x5000;
    reg.bc = 0x1000;
    reg.f = 0;
    loadCode(bus, 0, [0xed, 0x42]); // SBC HL, BC
    const t = cpu.step();
    expect(t).toBe(15);
    expect(reg.hl).toBe(0x4000);
  });

  it("ADC HL, DE should add with carry", () => {
    reg.hl = 0x1000;
    reg.de = 0x2000;
    reg.f = FLAG_C;
    loadCode(bus, 0, [0xed, 0x5a]); // ADC HL, DE
    cpu.step();
    expect(reg.hl).toBe(0x3001);
  });

  // --- IM ---

  it("IM 1 should set interrupt mode", () => {
    loadCode(bus, 0, [0xed, 0x56]); // IM 1
    cpu.step();
    expect(reg.im).toBe(1);
  });

  it("IM 2 should set interrupt mode", () => {
    loadCode(bus, 0, [0xed, 0x5e]); // IM 2
    cpu.step();
    expect(reg.im).toBe(2);
  });

  // --- Interrupts ---

  it("IM 1 interrupt should push PC and jump to 0x0038", () => {
    reg.iff1 = true;
    reg.iff2 = true;
    reg.im = 1;
    reg.sp = 0xff00;
    reg.pc = 0x1000;
    bus.setInterrupt();
    const t = cpu.handleInterrupts();
    expect(t).toBe(13);
    expect(reg.pc).toBe(0x0038);
    expect(reg.iff1).toBe(false);
    expect(bus.readWord(reg.sp)).toBe(0x1000);
  });

  it("NMI should push PC and jump to 0x0066", () => {
    reg.sp = 0xff00;
    reg.pc = 0x1000;
    reg.iff1 = true;
    bus.setNmi();
    const t = cpu.handleInterrupts();
    expect(t).toBe(11);
    expect(reg.pc).toBe(0x0066);
    expect(reg.iff1).toBe(false);
    expect(reg.iff2).toBe(true); // IFF1 saved to IFF2
  });

  it("INT should be ignored when IFF1 is false", () => {
    reg.iff1 = false;
    bus.setInterrupt();
    const t = cpu.handleInterrupts();
    expect(t).toBe(0);
  });

  // --- Undocumented: IXH/IXL ---

  it("LD A, IXH (DD 7C) should load IX high byte", () => {
    reg.ix = 0xab00;
    loadCode(bus, 0, [0xdd, 0x7c]); // LD A, IXH
    const t = cpu.step();
    expect(reg.a).toBe(0xab);
  });

  it("LD IXL, n (DD 2E nn) should load immediate to IXL", () => {
    reg.ix = 0x1200;
    loadCode(bus, 0, [0xdd, 0x2e, 0x34]); // LD IXL, 0x34
    cpu.step();
    expect(reg.ix).toBe(0x1234);
  });

  it("INC IXH (DD 24) should increment IX high byte", () => {
    reg.ix = 0x1000;
    loadCode(bus, 0, [0xdd, 0x24]); // INC IXH
    cpu.step();
    expect(reg.ixh).toBe(0x11);
    expect(reg.ix).toBe(0x1100);
  });

  // --- Undocumented: SLL ---

  it("SLL B (CB 30) should shift left and set bit 0", () => {
    reg.b = 0x40;
    loadCode(bus, 0, [0xcb, 0x30]); // SLL B
    cpu.step();
    expect(reg.b).toBe(0x81);
    expect(reg.f & FLAG_C).toBe(0);
  });

  // --- T-state counts for key instructions ---

  it("should have correct T-states for various instructions", () => {
    // NOP = 4
    loadCode(bus, 0, [0x00]);
    reg.pc = 0;
    expect(cpu.step()).toBe(4);

    // LD r, r' = 4
    loadCode(bus, 0, [0x78]); // LD A, B
    reg.pc = 0;
    expect(cpu.step()).toBe(4);

    // LD r, n = 7
    loadCode(bus, 0, [0x3e, 0x00]); // LD A, 0
    reg.pc = 0;
    expect(cpu.step()).toBe(7);

    // LD r, (HL) = 7
    reg.hl = 0x5000;
    loadCode(bus, 0, [0x7e]); // LD A, (HL)
    reg.pc = 0;
    expect(cpu.step()).toBe(7);

    // JP nn = 10
    loadCode(bus, 0, [0xc3, 0x00, 0x00]); // JP 0x0000
    reg.pc = 0;
    expect(cpu.step()).toBe(10);

    // CALL nn = 17
    reg.sp = 0xff00;
    loadCode(bus, 0, [0xcd, 0x00, 0x00]); // CALL 0x0000
    reg.pc = 0;
    expect(cpu.step()).toBe(17);

    // RET = 10
    bus.writeWord(reg.sp, 0x0000);
    loadCode(bus, 0, [0xc9]);
    reg.pc = 0;
    expect(cpu.step()).toBe(10);

    // PUSH = 11
    reg.sp = 0xff00;
    loadCode(bus, 0, [0xc5]); // PUSH BC
    reg.pc = 0;
    expect(cpu.step()).toBe(11);

    // POP = 10
    loadCode(bus, 0, [0xc1]); // POP BC
    reg.pc = 0;
    expect(cpu.step()).toBe(10);

    // RST = 11
    reg.sp = 0xff00;
    loadCode(bus, 0, [0xc7]); // RST 0
    reg.pc = 0;
    expect(cpu.step()).toBe(11);
  });

  // --- LD A, (BC) / LD A, (DE) ---

  it("LD A, (BC) should load from memory", () => {
    reg.bc = 0x4000;
    bus.memory[0x4000] = 0x77;
    loadCode(bus, 0, [0x0a]); // LD A, (BC)
    const t = cpu.step();
    expect(t).toBe(7);
    expect(reg.a).toBe(0x77);
  });

  it("LD (DE), A should store A to memory", () => {
    reg.de = 0x4000;
    reg.a = 0x88;
    loadCode(bus, 0, [0x12]); // LD (DE), A
    cpu.step();
    expect(bus.memory[0x4000]).toBe(0x88);
  });

  // --- LD (nn), A / LD A, (nn) ---

  it("LD (nn), A should store to direct address", () => {
    reg.a = 0x55;
    loadCode(bus, 0, [0x32, 0x00, 0x50]); // LD (0x5000), A
    const t = cpu.step();
    expect(t).toBe(13);
    expect(bus.memory[0x5000]).toBe(0x55);
  });

  it("LD A, (nn) should load from direct address", () => {
    bus.memory[0x5000] = 0x66;
    loadCode(bus, 0, [0x3a, 0x00, 0x50]); // LD A, (0x5000)
    cpu.step();
    expect(reg.a).toBe(0x66);
  });

  // --- LD (nn), HL / LD HL, (nn) ---

  it("LD (nn), HL should store HL to memory", () => {
    reg.hl = 0xabcd;
    loadCode(bus, 0, [0x22, 0x00, 0x40]); // LD (0x4000), HL
    const t = cpu.step();
    expect(t).toBe(16);
    expect(bus.readWord(0x4000)).toBe(0xabcd);
  });

  it("LD HL, (nn) should load HL from memory", () => {
    bus.writeWord(0x4000, 0x1234);
    loadCode(bus, 0, [0x2a, 0x00, 0x40]); // LD HL, (0x4000)
    cpu.step();
    expect(reg.hl).toBe(0x1234);
  });

  // --- NEG (ED 44) ---

  it("NEG should negate A", () => {
    reg.a = 0x01;
    loadCode(bus, 0, [0xed, 0x44]); // NEG
    const t = cpu.step();
    expect(t).toBe(8);
    expect(reg.a).toBe(0xff);
    expect(reg.f & FLAG_C).toBeTruthy();
    expect(reg.f & FLAG_N).toBeTruthy();
  });

  // --- RLCA / RRCA / RLA / RRA ---

  it("RLCA should rotate A left", () => {
    reg.a = 0x85;
    loadCode(bus, 0, [0x07]); // RLCA
    cpu.step();
    expect(reg.a).toBe(0x0b);
    expect(reg.f & FLAG_C).toBeTruthy();
  });

  it("RRCA should rotate A right", () => {
    reg.a = 0x01;
    loadCode(bus, 0, [0x0f]); // RRCA
    cpu.step();
    expect(reg.a).toBe(0x80);
    expect(reg.f & FLAG_C).toBeTruthy();
  });

  // --- EX (SP), HL ---

  it("EX (SP), HL should exchange (SP) with HL", () => {
    reg.sp = 0x4000;
    reg.hl = 0x1234;
    bus.writeWord(0x4000, 0x5678);
    loadCode(bus, 0, [0xe3]); // EX (SP), HL
    const t = cpu.step();
    expect(t).toBe(19);
    expect(reg.hl).toBe(0x5678);
    expect(bus.readWord(0x4000)).toBe(0x1234);
  });

  // --- IX indexed addressing ---

  it("LD (IX+d), n should store to indexed address", () => {
    reg.ix = 0x3000;
    loadCode(bus, 0, [0xdd, 0x36, 0x05, 0xaa]); // LD (IX+5), 0xAA
    const t = cpu.step();
    expect(bus.memory[0x3005]).toBe(0xaa);
  });

  it("ADD A, (IX+d) should add indexed memory to A", () => {
    reg.ix = 0x3000;
    reg.a = 0x10;
    bus.memory[0x3003] = 0x20;
    loadCode(bus, 0, [0xdd, 0x86, 0x03]); // ADD A, (IX+3)
    const t = cpu.step();
    expect(reg.a).toBe(0x30);
  });

  // --- ED: LD (nn), rp / LD rp, (nn) ---

  it("LD (nn), BC via ED prefix should store BC", () => {
    reg.bc = 0xabcd;
    loadCode(bus, 0, [0xed, 0x43, 0x00, 0x40]); // LD (0x4000), BC
    const t = cpu.step();
    expect(t).toBe(20);
    expect(bus.readWord(0x4000)).toBe(0xabcd);
  });

  it("LD BC, (nn) via ED prefix should load BC", () => {
    bus.writeWord(0x4000, 0x1234);
    loadCode(bus, 0, [0xed, 0x4b, 0x00, 0x40]); // LD BC, (0x4000)
    cpu.step();
    expect(reg.bc).toBe(0x1234);
  });

  // --- RETI / RETN ---

  it("RETI should return and copy IFF2 to IFF1", () => {
    reg.sp = 0xfe00;
    reg.iff2 = true;
    reg.iff1 = false;
    bus.writeWord(0xfe00, 0x1234);
    loadCode(bus, 0, [0xed, 0x4d]); // RETI
    const t = cpu.step();
    expect(t).toBe(14);
    expect(reg.pc).toBe(0x1234);
    expect(reg.iff1).toBe(true);
  });

  // --- LD A, I / LD A, R ---

  it("LD A, I should copy I to A and set flags", () => {
    reg.i = 0x42;
    reg.iff2 = true;
    loadCode(bus, 0, [0xed, 0x57]); // LD A, I
    const t = cpu.step();
    expect(t).toBe(9);
    expect(reg.a).toBe(0x42);
    expect(reg.f & FLAG_PV).toBeTruthy(); // IFF2 copied to PV
  });

  // --- DDCB indexed bit operations ---

  it("RLC (IX+d) via DDCB should rotate indexed memory", () => {
    reg.ix = 0x3000;
    bus.memory[0x3005] = 0x85;
    loadCode(bus, 0, [0xdd, 0xcb, 0x05, 0x06]); // RLC (IX+5)
    const t = cpu.step();
    expect(bus.memory[0x3005]).toBe(0x0b);
    expect(reg.f & FLAG_C).toBeTruthy();
  });

  it("BIT 7, (IX+d) via DDCB should test bit", () => {
    reg.ix = 0x3000;
    bus.memory[0x3002] = 0x80;
    loadCode(bus, 0, [0xdd, 0xcb, 0x02, 0x7e]); // BIT 7, (IX+2)
    cpu.step();
    expect(reg.f & FLAG_Z).toBe(0); // bit 7 is set
    expect(reg.f & FLAG_S).toBeTruthy();
  });

  it("SET 0, (IX+d) via DDCB should set bit in memory", () => {
    reg.ix = 0x3000;
    bus.memory[0x3001] = 0x00;
    loadCode(bus, 0, [0xdd, 0xcb, 0x01, 0xc6]); // SET 0, (IX+1)
    cpu.step();
    expect(bus.memory[0x3001]).toBe(0x01);
  });

  // --- Prefix chaining ---

  it("DD DD should treat second DD as the prefix", () => {
    reg.ix = 0x1234;
    loadCode(bus, 0, [0xdd, 0xdd, 0x7c]); // DD DD 7C -> LD A, IXH
    cpu.step();
    expect(reg.a).toBe(0x12);
  });

  it("DD FD should use FD (IY) prefix", () => {
    reg.iy = 0x5678;
    loadCode(bus, 0, [0xdd, 0xfd, 0x7c]); // DD FD 7C -> LD A, IYH
    cpu.step();
    expect(reg.a).toBe(0x56);
  });
});

// ============================================================
// DD/FD PREFIX SEMANTICS
// ============================================================

describe("Z80 DD/FD prefix semantics", () => {
  let cpu: Z80;
  let bus: ReturnType<typeof createTestBus>;
  let reg: Z80Registers;

  beforeEach(() => {
    const ctx = createCpu();
    cpu = ctx.cpu;
    bus = ctx.bus;
    reg = ctx.reg;
    reg.sp = 0x8000;
    reg.ix = 0x4000;
    reg.iy = 0x5000;
  });

  // Every DD/FD prefix byte costs 4 T-states of its own. The (IX+d) memory forms are
  // documented as a whole (19/23), everything else is the unprefixed count plus 4 —
  // including the inert case where the prefix precedes an instruction it does not affect.
  const timings: Array<[string, number[], number]> = [
    ["LD B,IXH (DD 44)", [0xdd, 0x44], 8],
    ["ADD A,IXH (DD 84)", [0xdd, 0x84], 8],
    ["INC IXH (DD 24)", [0xdd, 0x24], 8],
    ["LD IXH,n (DD 26 nn)", [0xdd, 0x26, 0x12], 11],
    ["LD IYL,A (FD 6F)", [0xfd, 0x6f], 8],
    ["LD IX,nn (DD 21)", [0xdd, 0x21, 0x34, 0x12], 14],
    ["ADD IX,BC (DD 09)", [0xdd, 0x09], 15],
    ["INC IX (DD 23)", [0xdd, 0x23], 10],
    ["DEC IY (FD 2B)", [0xfd, 0x2b], 10],
    ["PUSH IX (DD E5)", [0xdd, 0xe5], 15],
    ["POP IX (DD E1)", [0xdd, 0xe1], 14],
    ["LD SP,IX (DD F9)", [0xdd, 0xf9], 10],
    ["EX (SP),IX (DD E3)", [0xdd, 0xe3], 23],
    ["LD (nn),IX (DD 22)", [0xdd, 0x22, 0x00, 0x90], 20],
    ["LD IX,(nn) (DD 2A)", [0xdd, 0x2a, 0x00, 0x90], 20],
    ["LD A,(IX+d) (DD 7E d)", [0xdd, 0x7e, 0x05], 19],
    ["LD (IX+d),n (DD 36 d n)", [0xdd, 0x36, 0x05, 0x42], 19],
    ["INC (IX+d) (DD 34 d)", [0xdd, 0x34, 0x05], 23],
    ["ADD A,(IY+d) (FD 86 d)", [0xfd, 0x86, 0x05], 19],
    ["inert DD before NOP (DD 00)", [0xdd, 0x00], 8],
    ["inert DD before LD BC,nn (DD 01)", [0xdd, 0x01, 0x34, 0x12], 14],
    ["overridden DD then FD (DD FD 7C)", [0xdd, 0xfd, 0x7c], 12],
    // The CB after a DD or FD is part of the one instruction, and overrides nothing:
    // these cost 27 and 24, the prefix counted once as itself and once as overridden.
    ["RLC (IX+d) (DD CB d 06)", [0xdd, 0xcb, 0x05, 0x06], 23],
    ["BIT 0,(IY+d) (FD CB d 46)", [0xfd, 0xcb, 0x05, 0x46], 20],
    ["BIT 7,(IX+d) (DD CB d 7E)", [0xdd, 0xcb, 0x02, 0x7e], 20],
    ["SET 0,(IX+d) (DD CB d C6)", [0xdd, 0xcb, 0x05, 0xc6], 23],
    ["RES 1,(IY+d) (FD CB d 8E)", [0xfd, 0xcb, 0x05, 0x8e], 23],
    ["overridden DD, then SET 0,(IY+d) (DD FD CB d C6)", [0xdd, 0xfd, 0xcb, 0x05, 0xc6], 27],
    ["unprefixed ADD HL,BC (09)", [0x09], 11],
    ["unprefixed LD HL,nn (21)", [0x21, 0x34, 0x12], 10],
    ["unprefixed PUSH HL (E5)", [0xe5], 11],
    ["unprefixed JP (HL) (E9) — pc not checked", [0xe9], 4],
  ];

  it.each(timings)("%s costs the documented T-states", (_name, bytes, expected) => {
    loadCode(bus, 0, bytes);
    const t = cpu.step();
    expect(t).toBe(expected);
    if (!_name.includes("pc not checked")) expect(reg.pc).toBe(bytes.length);
  });

  it("JP (IX) jumps to IX and costs 8 T-states", () => {
    loadCode(bus, 0, [0xdd, 0xe9]);
    const t = cpu.step();
    expect(t).toBe(8);
    expect(reg.pc).toBe(0x4000);
  });

  it("an inert DD prefix still executes the instruction it precedes", () => {
    loadCode(bus, 0, [0xdd, 0x01, 0x34, 0x12]); // DD LD BC,nn
    cpu.step();
    expect(reg.bc).toBe(0x1234);
  });

  it("ADD IX,IX (DD 29) doubles IX and leaves HL alone", () => {
    reg.ix = 0x8800;
    reg.hl = 0xaaaa;
    loadCode(bus, 0, [0xdd, 0x29]);
    const t = cpu.step();
    expect(reg.ix).toBe(0x1000);
    expect(reg.hl).toBe(0xaaaa);
    expect(reg.f & FLAG_C).toBe(FLAG_C); // carry out of bit 15
    expect(reg.f & FLAG_H).toBe(FLAG_H); // carry out of bit 11
    expect(t).toBe(15);
  });

  it("ADD IY,IY (FD 29) doubles IY and leaves HL alone", () => {
    reg.iy = 0x1111;
    reg.hl = 0xbbbb;
    loadCode(bus, 0, [0xfd, 0x29]);
    cpu.step();
    expect(reg.iy).toBe(0x2222);
    expect(reg.hl).toBe(0xbbbb);
  });

  it("ADD IX,BC (DD 09) adds the base register pair to IX", () => {
    reg.bc = 0x0001;
    loadCode(bus, 0, [0xdd, 0x09]);
    cpu.step();
    expect(reg.ix).toBe(0x4001);
    expect(reg.bc).toBe(0x0001);
  });

  it("DD 76 is a two-byte HALT costing 8 T-states, not a three-byte instruction", () => {
    loadCode(bus, 0, [0xdd, 0x76, 0x00]);
    const t = cpu.step();
    expect(cpu.halted).toBe(true);
    expect(reg.pc).toBe(2);
    expect(t).toBe(8);
  });
});
