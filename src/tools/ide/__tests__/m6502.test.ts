import { M6502 } from "@/tools/ide/lib/cpu/m6502/emulator";
import { M6502Registers, FLAG_C, FLAG_Z, FLAG_I, FLAG_D, FLAG_B, FLAG_U, FLAG_V, FLAG_N } from "@/tools/ide/lib/cpu/m6502/registers";
import { M6502ALU } from "@/tools/ide/lib/cpu/m6502/alu";
import { OPCODE_TABLE, AddressingMode } from "@/tools/ide/lib/cpu/m6502/decoder";
import { BY_OPCODE } from "@/tools/ide/lib/cpu/m6502/spec";
import type { Bus } from "@/tools/ide/lib/types/emulator";

// --- Test Bus ---

/** A bare Bus over 64K of RAM, with interrupt lines the tests can pull by hand. */
type TestBus = Bus & { memory: Uint8Array; setInterrupt(): void; setNmi(): void };

function createTestBus(): TestBus {
  const memory = new Uint8Array(65536);
  let intPending = false;
  let nmiPending = false;
  return {
    memory,
    readByte: (addr: number) => memory[addr & 0xFFFF],
    writeByte: (addr: number, val: number) => { memory[addr & 0xFFFF] = val & 0xFF; },
    readWord: (addr: number) => memory[addr & 0xFFFF] | (memory[(addr + 1) & 0xFFFF] << 8),
    writeWord: (addr: number, val: number) => { memory[addr & 0xFFFF] = val & 0xFF; memory[(addr + 1) & 0xFFFF] = (val >> 8) & 0xFF; },
    ioRead: () => 0xFF,
    ioWrite: () => {},
    checkInterrupts: () => { const r = intPending; intPending = false; return r; },
    checkNmi: () => { const r = nmiPending; nmiPending = false; return r; },
    setInterrupt: () => { intPending = true; },
    setNmi: () => { nmiPending = true; },
    getComponent: () => undefined,
    getComponents: () => [],
    tick: () => {},
  };
}

// Helper to place code at an address and set PC
function loadCode(bus: TestBus, cpu: M6502, addr: number, bytes: number[]) {
  for (let i = 0; i < bytes.length; i++) {
    bus.memory[(addr + i) & 0xFFFF] = bytes[i];
  }
  cpu.regs.pc = addr;
}

describe("M6502 Registers", () => {
  let regs: M6502Registers;

  beforeEach(() => {
    regs = new M6502Registers();
    regs.reset();
  });

  it("initializes to reset state", () => {
    expect(regs.a).toBe(0);
    expect(regs.x).toBe(0);
    expect(regs.y).toBe(0);
    expect(regs.sp).toBe(0xFD);
    expect(regs.pc).toBe(0);
    expect(regs.p & FLAG_I).toBeTruthy();
    expect(regs.p & FLAG_U).toBeTruthy();
  });

  it("sets and reads individual flags", () => {
    regs.flagC = true;
    expect(regs.flagC).toBe(true);
    expect(regs.p & FLAG_C).toBeTruthy();

    regs.flagZ = true;
    expect(regs.flagZ).toBe(true);

    regs.flagN = true;
    expect(regs.flagN).toBe(true);

    regs.flagV = true;
    expect(regs.flagV).toBe(true);

    regs.flagD = true;
    expect(regs.flagD).toBe(true);

    regs.flagC = false;
    expect(regs.flagC).toBe(false);
  });

  it("setNZ sets negative and zero flags correctly", () => {
    regs.setNZ(0);
    expect(regs.flagZ).toBe(true);
    expect(regs.flagN).toBe(false);

    regs.setNZ(0x80);
    expect(regs.flagZ).toBe(false);
    expect(regs.flagN).toBe(true);

    regs.setNZ(0x42);
    expect(regs.flagZ).toBe(false);
    expect(regs.flagN).toBe(false);
  });

  it("pushP sets B and U bits correctly", () => {
    regs.p = 0;
    // With break
    const withBreak = regs.pushP(true);
    expect(withBreak & FLAG_B).toBeTruthy();
    expect(withBreak & FLAG_U).toBeTruthy();

    // Without break (hardware interrupt)
    const withoutBreak = regs.pushP(false);
    expect(withoutBreak & FLAG_B).toBeFalsy();
    expect(withoutBreak & FLAG_U).toBeTruthy();
  });

  it("pullP clears B and sets U", () => {
    regs.pullP(0xFF);
    expect(regs.flagB).toBe(false);
    expect(regs.p & FLAG_U).toBeTruthy();

    regs.pullP(0x00);
    expect(regs.p & FLAG_U).toBeTruthy();
    expect(regs.flagB).toBe(false);
  });
});

describe("M6502 ALU", () => {
  let regs: M6502Registers;
  let alu: M6502ALU;

  beforeEach(() => {
    regs = new M6502Registers();
    regs.reset();
    regs.p = FLAG_U; // clear I flag for ALU tests
    alu = new M6502ALU(regs);
  });

  it("ADC binary: simple addition without carry", () => {
    regs.flagC = false;
    const result = alu.adc(0x10, 0x20);
    expect(result).toBe(0x30);
    expect(regs.flagC).toBe(false);
    expect(regs.flagZ).toBe(false);
    expect(regs.flagN).toBe(false);
    expect(regs.flagV).toBe(false);
  });

  it("ADC binary: addition with carry in", () => {
    regs.flagC = true;
    const result = alu.adc(0x10, 0x20);
    expect(result).toBe(0x31);
    expect(regs.flagC).toBe(false);
  });

  it("ADC binary: overflow and carry", () => {
    regs.flagC = false;
    const result = alu.adc(0xFF, 0x01);
    expect(result).toBe(0x00);
    expect(regs.flagC).toBe(true);
    expect(regs.flagZ).toBe(true);
  });

  it("ADC binary: signed overflow detection", () => {
    regs.flagC = false;
    // 0x7F + 0x01 = 0x80 (127 + 1 = 128, signed overflow)
    const result = alu.adc(0x7F, 0x01);
    expect(result).toBe(0x80);
    expect(regs.flagV).toBe(true);
    expect(regs.flagN).toBe(true);
  });

  it("SBC binary: simple subtraction", () => {
    regs.flagC = true; // no borrow
    const result = alu.sbc(0x50, 0x20);
    expect(result).toBe(0x30);
    expect(regs.flagC).toBe(true); // no borrow
    expect(regs.flagN).toBe(false);
  });

  it("SBC binary: subtraction with borrow", () => {
    regs.flagC = false; // borrow
    const result = alu.sbc(0x50, 0x20);
    expect(result).toBe(0x2F);
    expect(regs.flagC).toBe(true);
  });

  it("SBC binary: underflow sets carry=false", () => {
    regs.flagC = true;
    const result = alu.sbc(0x00, 0x01);
    expect(result).toBe(0xFF);
    expect(regs.flagC).toBe(false); // borrow occurred
    expect(regs.flagN).toBe(true);
  });

  it("ADC BCD mode", () => {
    regs.flagD = true;
    regs.flagC = false;
    const result = alu.adc(0x15, 0x27);
    expect(result).toBe(0x42); // 15 + 27 = 42 in BCD
    expect(regs.flagC).toBe(false);
  });

  // NMOS decimal-mode ADC takes N and V from the intermediate formed after the low-nibble
  // fix-up and before the high-nibble fix-up; Z comes from the plain binary sum. Vectors
  // follow Bruce Clark's "Decimal Mode" sequence 2 for the NMOS 6502.
  const decimalAdcVectors: Array<[string, number, number, boolean, { a: number; n: boolean; v: boolean; z: boolean; c: boolean }]> = [
    ["71 + 09 → 80 sets N and V from the fixed-up intermediate", 0x71, 0x09, false, { a: 0x80, n: true, v: true, z: false, c: false }],
    ["99 + 01 → 00 with carry, but Z is binary (9A) so Z=0", 0x99, 0x01, false, { a: 0x00, n: true, v: false, z: false, c: true }],
    ["79 + 00 + carry-in → 80 sets N and V", 0x79, 0x00, true, { a: 0x80, n: true, v: true, z: false, c: false }],
    ["50 + 50 → 00 with carry; intermediate A0 gives N=1 V=1", 0x50, 0x50, false, { a: 0x00, n: true, v: true, z: false, c: true }],
    ["12 + 34 → 46 without any flag", 0x12, 0x34, false, { a: 0x46, n: false, v: false, z: false, c: false }],
    ["00 + 00 → 00 is the one way to get Z", 0x00, 0x00, false, { a: 0x00, n: false, v: false, z: true, c: false }],
  ];

  it.each(decimalAdcVectors)("ADC BCD flags: %s", (_name, a, b, carryIn, expected) => {
    regs.flagD = true;
    regs.flagC = carryIn;
    const result = alu.adc(a, b);
    expect(result).toBe(expected.a);
    expect({ n: regs.flagN, v: regs.flagV, z: regs.flagZ, c: regs.flagC }).toEqual({
      n: expected.n, v: expected.v, z: expected.z, c: expected.c,
    });
  });

  it("ADC BCD mode with carry out", () => {
    regs.flagD = true;
    regs.flagC = false;
    const result = alu.adc(0x85, 0x19);
    // 85 + 19 = 104 in BCD -> 0x04 with carry
    expect(result).toBe(0x04);
    expect(regs.flagC).toBe(true);
  });

  it("SBC BCD mode", () => {
    regs.flagD = true;
    regs.flagC = true; // no borrow
    const result = alu.sbc(0x42, 0x15);
    expect(result).toBe(0x27); // 42 - 15 = 27 in BCD
    expect(regs.flagC).toBe(true);
  });

  it("CMP sets flags correctly", () => {
    alu.cmp(0x50, 0x30);
    expect(regs.flagC).toBe(true);
    expect(regs.flagZ).toBe(false);
    expect(regs.flagN).toBe(false);

    alu.cmp(0x30, 0x30);
    expect(regs.flagC).toBe(true);
    expect(regs.flagZ).toBe(true);

    alu.cmp(0x10, 0x20);
    expect(regs.flagC).toBe(false);
    expect(regs.flagN).toBe(true);
  });

  it("AND sets N and Z", () => {
    regs.a = 0xFF;
    expect(alu.and(0x0F)).toBe(0x0F);
    expect(regs.flagZ).toBe(false);
    expect(regs.flagN).toBe(false);

    regs.a = 0xF0;
    expect(alu.and(0x0F)).toBe(0x00);
    expect(regs.flagZ).toBe(true);
  });

  it("ORA sets N and Z", () => {
    regs.a = 0x80;
    expect(alu.ora(0x01)).toBe(0x81);
    expect(regs.flagN).toBe(true);

    regs.a = 0x00;
    expect(alu.ora(0x00)).toBe(0x00);
    expect(regs.flagZ).toBe(true);
  });

  it("EOR sets N and Z", () => {
    regs.a = 0xFF;
    expect(alu.eor(0xFF)).toBe(0x00);
    expect(regs.flagZ).toBe(true);

    regs.a = 0x00;
    expect(alu.eor(0x80)).toBe(0x80);
    expect(regs.flagN).toBe(true);
  });

  it("ASL shifts left, old bit 7 to carry", () => {
    expect(alu.asl(0x81)).toBe(0x02);
    expect(regs.flagC).toBe(true);

    expect(alu.asl(0x40)).toBe(0x80);
    expect(regs.flagC).toBe(false);
    expect(regs.flagN).toBe(true);
  });

  it("LSR shifts right, old bit 0 to carry", () => {
    expect(alu.lsr(0x03)).toBe(0x01);
    expect(regs.flagC).toBe(true);
    expect(regs.flagN).toBe(false);

    expect(alu.lsr(0x02)).toBe(0x01);
    expect(regs.flagC).toBe(false);
  });

  it("ROL rotates left through carry", () => {
    regs.flagC = true;
    expect(alu.rol(0x80)).toBe(0x01);
    expect(regs.flagC).toBe(true);

    regs.flagC = false;
    expect(alu.rol(0x40)).toBe(0x80);
    expect(regs.flagC).toBe(false);
    expect(regs.flagN).toBe(true);
  });

  it("ROR rotates right through carry", () => {
    regs.flagC = true;
    expect(alu.ror(0x01)).toBe(0x80);
    expect(regs.flagC).toBe(true);
    expect(regs.flagN).toBe(true);

    regs.flagC = false;
    expect(alu.ror(0x02)).toBe(0x01);
    expect(regs.flagC).toBe(false);
  });

  it("INC and DEC", () => {
    expect(alu.inc(0xFE)).toBe(0xFF);
    expect(regs.flagN).toBe(true);

    expect(alu.inc(0xFF)).toBe(0x00);
    expect(regs.flagZ).toBe(true);

    expect(alu.dec(0x01)).toBe(0x00);
    expect(regs.flagZ).toBe(true);

    expect(alu.dec(0x00)).toBe(0xFF);
    expect(regs.flagN).toBe(true);
  });

  it("BIT test sets Z from AND, N/V from value bits 7/6", () => {
    regs.a = 0x00;
    alu.bit(0xC0);
    expect(regs.flagZ).toBe(true);
    expect(regs.flagN).toBe(true);
    expect(regs.flagV).toBe(true);

    regs.a = 0x80;
    alu.bit(0x80);
    expect(regs.flagZ).toBe(false);
    expect(regs.flagN).toBe(true);
    expect(regs.flagV).toBe(false);
  });
});

describe("M6502 Decoder", () => {
  it("has entries for all 256 opcodes", () => {
    expect(OPCODE_TABLE.length).toBe(256);
    for (let i = 0; i < 256; i++) {
      expect(OPCODE_TABLE[i]).toBeDefined();
      expect(OPCODE_TABLE[i].mnemonic).toBeTruthy();
    }
  });

  it("LDA immediate is opcode 0xA9", () => {
    const entry = OPCODE_TABLE[0xA9];
    expect(entry.mnemonic).toBe("LDA");
    expect(entry.mode).toBe(AddressingMode.Immediate);
    expect(entry.cycles).toBe(2);
    expect(entry.bytes).toBe(2);
  });

  it("JMP indirect is opcode 0x6C", () => {
    const entry = OPCODE_TABLE[0x6C];
    expect(entry.mnemonic).toBe("JMP");
    expect(entry.mode).toBe(AddressingMode.Indirect);
    expect(entry.cycles).toBe(5);
    expect(entry.bytes).toBe(3);
  });
});

describe("M6502 CPU — Addressing Modes", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U; // clear I
  });

  it("Immediate: LDA #$42", () => {
    loadCode(bus, cpu, 0x0200, [0xA9, 0x42]); // LDA #$42
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x42);
    expect(cycles).toBe(2);
  });

  it("Zero Page: LDA $10", () => {
    bus.memory[0x10] = 0x77;
    loadCode(bus, cpu, 0x0200, [0xA5, 0x10]); // LDA $10
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x77);
    expect(cycles).toBe(3);
  });

  it("Zero Page,X: LDA $10,X (wraps within zero page)", () => {
    cpu.regs.x = 0x05;
    bus.memory[0x15] = 0x33;
    loadCode(bus, cpu, 0x0200, [0xB5, 0x10]); // LDA $10,X
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x33);
    expect(cycles).toBe(4);

    // Test wrapping
    cpu.regs.x = 0xFF;
    bus.memory[0x0F] = 0xAA; // $10 + $FF = $10F, wraps to $0F
    loadCode(bus, cpu, 0x0200, [0xB5, 0x10]);
    cpu.step();
    expect(cpu.regs.a).toBe(0xAA);
  });

  it("Absolute: LDA $1234", () => {
    bus.memory[0x1234] = 0x55;
    loadCode(bus, cpu, 0x0200, [0xAD, 0x34, 0x12]); // LDA $1234
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x55);
    expect(cycles).toBe(4);
  });

  it("Absolute,X: LDA $1200,X (no page cross)", () => {
    cpu.regs.x = 0x05;
    bus.memory[0x1205] = 0x66;
    loadCode(bus, cpu, 0x0200, [0xBD, 0x00, 0x12]); // LDA $1200,X
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x66);
    expect(cycles).toBe(4);
  });

  it("Absolute,X: LDA $12FF,X (page cross adds 1 cycle)", () => {
    cpu.regs.x = 0x01;
    bus.memory[0x1300] = 0x77;
    loadCode(bus, cpu, 0x0200, [0xBD, 0xFF, 0x12]); // LDA $12FF,X
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x77);
    expect(cycles).toBe(5); // 4 + 1 page cross
  });

  it("Absolute,Y: LDA $12FF,Y (page cross)", () => {
    cpu.regs.y = 0x02;
    bus.memory[0x1301] = 0x88;
    loadCode(bus, cpu, 0x0200, [0xB9, 0xFF, 0x12]); // LDA $12FF,Y
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x88);
    expect(cycles).toBe(5);
  });

  it("(Indirect,X): LDA ($20,X)", () => {
    cpu.regs.x = 0x04;
    // ZP pointer at $24 -> $1234
    bus.memory[0x24] = 0x34;
    bus.memory[0x25] = 0x12;
    bus.memory[0x1234] = 0xAB;
    loadCode(bus, cpu, 0x0200, [0xA1, 0x20]); // LDA ($20,X)
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0xAB);
    expect(cycles).toBe(6);
  });

  it("(Indirect),Y: LDA ($20),Y", () => {
    cpu.regs.y = 0x10;
    bus.memory[0x20] = 0x00;
    bus.memory[0x21] = 0x12;
    bus.memory[0x1210] = 0xCD;
    loadCode(bus, cpu, 0x0200, [0xB1, 0x20]); // LDA ($20),Y
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0xCD);
    expect(cycles).toBe(5);
  });

  it("(Indirect),Y: page cross adds 1 cycle", () => {
    cpu.regs.y = 0x01;
    bus.memory[0x20] = 0xFF;
    bus.memory[0x21] = 0x12;
    bus.memory[0x1300] = 0xEF;
    loadCode(bus, cpu, 0x0200, [0xB1, 0x20]); // LDA ($20),Y
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0xEF);
    expect(cycles).toBe(6); // 5 + 1
  });
});

describe("M6502 CPU — Instructions", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U; // clear I
  });

  // --- STA ---
  it("STA zero page stores A to memory", () => {
    cpu.regs.a = 0x42;
    loadCode(bus, cpu, 0x0200, [0x85, 0x30]); // STA $30
    cpu.step();
    expect(bus.memory[0x30]).toBe(0x42);
  });

  it("STA absolute stores A to memory", () => {
    cpu.regs.a = 0xEE;
    loadCode(bus, cpu, 0x0200, [0x8D, 0x00, 0x30]); // STA $3000
    cpu.step();
    expect(bus.memory[0x3000]).toBe(0xEE);
  });

  // --- ADC/SBC through CPU ---
  it("ADC immediate adds to accumulator", () => {
    cpu.regs.a = 0x10;
    cpu.regs.flagC = false;
    loadCode(bus, cpu, 0x0200, [0x69, 0x20]); // ADC #$20
    cpu.step();
    expect(cpu.regs.a).toBe(0x30);
  });

  it("SBC immediate subtracts from accumulator", () => {
    cpu.regs.a = 0x50;
    cpu.regs.flagC = true;
    loadCode(bus, cpu, 0x0200, [0xE9, 0x20]); // SBC #$20
    cpu.step();
    expect(cpu.regs.a).toBe(0x30);
  });

  // --- Logical ops ---
  it("AND immediate", () => {
    cpu.regs.a = 0xFF;
    loadCode(bus, cpu, 0x0200, [0x29, 0x0F]); // AND #$0F
    cpu.step();
    expect(cpu.regs.a).toBe(0x0F);
  });

  it("ORA immediate", () => {
    cpu.regs.a = 0xF0;
    loadCode(bus, cpu, 0x0200, [0x09, 0x0F]); // ORA #$0F
    cpu.step();
    expect(cpu.regs.a).toBe(0xFF);
  });

  it("EOR immediate", () => {
    cpu.regs.a = 0xFF;
    loadCode(bus, cpu, 0x0200, [0x49, 0x0F]); // EOR #$0F
    cpu.step();
    expect(cpu.regs.a).toBe(0xF0);
  });

  // --- Shifts (accumulator) ---
  it("ASL accumulator", () => {
    cpu.regs.a = 0x81;
    loadCode(bus, cpu, 0x0200, [0x0A]); // ASL A
    cpu.step();
    expect(cpu.regs.a).toBe(0x02);
    expect(cpu.regs.flagC).toBe(true);
  });

  it("LSR accumulator", () => {
    cpu.regs.a = 0x03;
    loadCode(bus, cpu, 0x0200, [0x4A]); // LSR A
    cpu.step();
    expect(cpu.regs.a).toBe(0x01);
    expect(cpu.regs.flagC).toBe(true);
  });

  it("ROL accumulator", () => {
    cpu.regs.a = 0x80;
    cpu.regs.flagC = true;
    loadCode(bus, cpu, 0x0200, [0x2A]); // ROL A
    cpu.step();
    expect(cpu.regs.a).toBe(0x01);
    expect(cpu.regs.flagC).toBe(true);
  });

  it("ROR accumulator", () => {
    cpu.regs.a = 0x01;
    cpu.regs.flagC = true;
    loadCode(bus, cpu, 0x0200, [0x6A]); // ROR A
    cpu.step();
    expect(cpu.regs.a).toBe(0x80);
    expect(cpu.regs.flagC).toBe(true);
  });

  // --- Shifts (memory) ---
  it("ASL zero page", () => {
    bus.memory[0x10] = 0xC0;
    loadCode(bus, cpu, 0x0200, [0x06, 0x10]); // ASL $10
    const cycles = cpu.step();
    expect(bus.memory[0x10]).toBe(0x80);
    expect(cpu.regs.flagC).toBe(true);
    expect(cycles).toBe(5);
  });

  it("ROL absolute", () => {
    bus.memory[0x1000] = 0x55;
    cpu.regs.flagC = true;
    loadCode(bus, cpu, 0x0200, [0x2E, 0x00, 0x10]); // ROL $1000
    cpu.step();
    expect(bus.memory[0x1000]).toBe(0xAB);
    expect(cpu.regs.flagC).toBe(false);
  });

  // --- INC/DEC memory ---
  it("INC zero page", () => {
    bus.memory[0x10] = 0xFE;
    loadCode(bus, cpu, 0x0200, [0xE6, 0x10]); // INC $10
    cpu.step();
    expect(bus.memory[0x10]).toBe(0xFF);
    expect(cpu.regs.flagN).toBe(true);
  });

  it("DEC zero page wraps to 0xFF", () => {
    bus.memory[0x10] = 0x00;
    loadCode(bus, cpu, 0x0200, [0xC6, 0x10]); // DEC $10
    cpu.step();
    expect(bus.memory[0x10]).toBe(0xFF);
    expect(cpu.regs.flagN).toBe(true);
  });

  // --- INX/INY/DEX/DEY ---
  it("INX/DEX", () => {
    cpu.regs.x = 0x05;
    loadCode(bus, cpu, 0x0200, [0xE8]); // INX
    cpu.step();
    expect(cpu.regs.x).toBe(0x06);

    loadCode(bus, cpu, 0x0200, [0xCA]); // DEX
    cpu.step();
    expect(cpu.regs.x).toBe(0x05);
  });

  it("INY/DEY", () => {
    cpu.regs.y = 0xFF;
    loadCode(bus, cpu, 0x0200, [0xC8]); // INY
    cpu.step();
    expect(cpu.regs.y).toBe(0x00);
    expect(cpu.regs.flagZ).toBe(true);

    loadCode(bus, cpu, 0x0200, [0x88]); // DEY
    cpu.step();
    expect(cpu.regs.y).toBe(0xFF);
    expect(cpu.regs.flagN).toBe(true);
  });

  // --- Transfer ---
  it("TAX/TXA/TAY/TYA", () => {
    cpu.regs.a = 0x42;
    loadCode(bus, cpu, 0x0200, [0xAA]); // TAX
    cpu.step();
    expect(cpu.regs.x).toBe(0x42);

    cpu.regs.x = 0x55;
    loadCode(bus, cpu, 0x0200, [0x8A]); // TXA
    cpu.step();
    expect(cpu.regs.a).toBe(0x55);

    cpu.regs.a = 0x66;
    loadCode(bus, cpu, 0x0200, [0xA8]); // TAY
    cpu.step();
    expect(cpu.regs.y).toBe(0x66);

    cpu.regs.y = 0x77;
    loadCode(bus, cpu, 0x0200, [0x98]); // TYA
    cpu.step();
    expect(cpu.regs.a).toBe(0x77);
  });

  it("TSX/TXS", () => {
    cpu.regs.sp = 0xAB;
    loadCode(bus, cpu, 0x0200, [0xBA]); // TSX
    cpu.step();
    expect(cpu.regs.x).toBe(0xAB);

    cpu.regs.x = 0xCD;
    loadCode(bus, cpu, 0x0200, [0x9A]); // TXS
    cpu.step();
    expect(cpu.regs.sp).toBe(0xCD);
  });

  // --- Compare ---
  it("CMP immediate", () => {
    cpu.regs.a = 0x50;
    loadCode(bus, cpu, 0x0200, [0xC9, 0x30]); // CMP #$30
    cpu.step();
    expect(cpu.regs.flagC).toBe(true);
    expect(cpu.regs.flagZ).toBe(false);
  });

  it("CPX immediate", () => {
    cpu.regs.x = 0x20;
    loadCode(bus, cpu, 0x0200, [0xE0, 0x20]); // CPX #$20
    cpu.step();
    expect(cpu.regs.flagC).toBe(true);
    expect(cpu.regs.flagZ).toBe(true);
  });

  it("CPY immediate", () => {
    cpu.regs.y = 0x10;
    loadCode(bus, cpu, 0x0200, [0xC0, 0x20]); // CPY #$20
    cpu.step();
    expect(cpu.regs.flagC).toBe(false);
    expect(cpu.regs.flagN).toBe(true);
  });

  // --- BIT ---
  it("BIT zero page", () => {
    cpu.regs.a = 0x0F;
    bus.memory[0x10] = 0xC0; // bits 7 and 6 set
    loadCode(bus, cpu, 0x0200, [0x24, 0x10]); // BIT $10
    cpu.step();
    expect(cpu.regs.flagZ).toBe(true);  // A & val = 0x0F & 0xC0 = 0
    expect(cpu.regs.flagN).toBe(true);  // bit 7 of val
    expect(cpu.regs.flagV).toBe(true);  // bit 6 of val
  });

  // --- Flag instructions ---
  it("CLC/SEC/CLD/SED/CLI/SEI/CLV", () => {
    loadCode(bus, cpu, 0x0200, [0x38]); // SEC
    cpu.step();
    expect(cpu.regs.flagC).toBe(true);

    loadCode(bus, cpu, 0x0200, [0x18]); // CLC
    cpu.step();
    expect(cpu.regs.flagC).toBe(false);

    loadCode(bus, cpu, 0x0200, [0xF8]); // SED
    cpu.step();
    expect(cpu.regs.flagD).toBe(true);

    loadCode(bus, cpu, 0x0200, [0xD8]); // CLD
    cpu.step();
    expect(cpu.regs.flagD).toBe(false);

    loadCode(bus, cpu, 0x0200, [0x78]); // SEI
    cpu.step();
    expect(cpu.regs.flagI).toBe(true);

    loadCode(bus, cpu, 0x0200, [0x58]); // CLI
    cpu.step();
    expect(cpu.regs.flagI).toBe(false);

    cpu.regs.flagV = true;
    loadCode(bus, cpu, 0x0200, [0xB8]); // CLV
    cpu.step();
    expect(cpu.regs.flagV).toBe(false);
  });
});

describe("M6502 CPU — Branches", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U;
  });

  it("BEQ taken: +1 cycle", () => {
    cpu.regs.flagZ = true;
    loadCode(bus, cpu, 0x0200, [0xF0, 0x05]); // BEQ +5
    const cycles = cpu.step();
    expect(cpu.regs.pc).toBe(0x0207); // 0x0202 + 5
    expect(cycles).toBe(3); // 2 base + 1 taken
  });

  it("BEQ not taken: base cycles only", () => {
    cpu.regs.flagZ = false;
    loadCode(bus, cpu, 0x0200, [0xF0, 0x05]); // BEQ +5
    const cycles = cpu.step();
    expect(cpu.regs.pc).toBe(0x0202);
    expect(cycles).toBe(2);
  });

  it("BNE taken with negative offset (backward branch)", () => {
    cpu.regs.flagZ = false;
    loadCode(bus, cpu, 0x0210, [0xD0, 0xFE]); // BNE -2 (loop to self)
    const cycles = cpu.step();
    expect(cpu.regs.pc).toBe(0x0210); // 0x0212 + (-2)
    expect(cycles).toBe(3);
  });

  it("Branch with page crossing: +2 extra cycles", () => {
    cpu.regs.flagC = true;
    // At $02FD: BCS +5 -> PC after fetch = $02FF, target $02FF + 5 = $0304
    // Page cross: $02FF is page $02, $0304 is page $03
    loadCode(bus, cpu, 0x02FD, [0xB0, 0x05]); // BCS +5
    const cycles = cpu.step();
    expect(cpu.regs.pc).toBe(0x0304); // 0x02FF + 5
    expect(cycles).toBe(4); // 2 base + 2 (taken + page cross)
  });

  it("BCC not taken when carry set", () => {
    cpu.regs.flagC = true;
    loadCode(bus, cpu, 0x0200, [0x90, 0x10]); // BCC +16
    const cycles = cpu.step();
    expect(cpu.regs.pc).toBe(0x0202);
    expect(cycles).toBe(2);
  });

  it("BPL/BMI", () => {
    cpu.regs.flagN = false;
    loadCode(bus, cpu, 0x0200, [0x10, 0x05]); // BPL +5
    cpu.step();
    expect(cpu.regs.pc).toBe(0x0207);

    cpu.regs.flagN = true;
    loadCode(bus, cpu, 0x0200, [0x30, 0x05]); // BMI +5
    cpu.step();
    expect(cpu.regs.pc).toBe(0x0207);
  });

  it("BVC/BVS", () => {
    cpu.regs.flagV = false;
    loadCode(bus, cpu, 0x0200, [0x50, 0x05]); // BVC +5
    cpu.step();
    expect(cpu.regs.pc).toBe(0x0207);

    cpu.regs.flagV = true;
    loadCode(bus, cpu, 0x0200, [0x70, 0x05]); // BVS +5
    cpu.step();
    expect(cpu.regs.pc).toBe(0x0207);
  });
});

describe("M6502 CPU — JMP", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U;
  });

  it("JMP absolute", () => {
    loadCode(bus, cpu, 0x0200, [0x4C, 0x00, 0x30]); // JMP $3000
    const cycles = cpu.step();
    expect(cpu.regs.pc).toBe(0x3000);
    expect(cycles).toBe(3);
  });

  it("JMP indirect", () => {
    bus.memory[0x1000] = 0x34;
    bus.memory[0x1001] = 0x12;
    loadCode(bus, cpu, 0x0200, [0x6C, 0x00, 0x10]); // JMP ($1000)
    const cycles = cpu.step();
    expect(cpu.regs.pc).toBe(0x1234);
    expect(cycles).toBe(5);
  });

  it("JMP indirect page boundary bug", () => {
    // When the low byte of the pointer is 0xFF, the high byte wraps
    // within the same page instead of crossing to the next page
    bus.memory[0x10FF] = 0x34;
    bus.memory[0x1000] = 0x12; // bug: reads from $1000, not $1100
    loadCode(bus, cpu, 0x0200, [0x6C, 0xFF, 0x10]); // JMP ($10FF)
    const cycles = cpu.step();
    expect(cpu.regs.pc).toBe(0x1234);
    expect(cycles).toBe(5);
  });
});

describe("M6502 CPU — JSR/RTS", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U;
    cpu.regs.sp = 0xFF;
  });

  it("JSR pushes return address - 1 and jumps", () => {
    loadCode(bus, cpu, 0x0200, [0x20, 0x00, 0x30]); // JSR $3000
    const cycles = cpu.step();
    expect(cpu.regs.pc).toBe(0x3000);
    expect(cycles).toBe(6);
    // Pushed address is $0202 (last byte of JSR = $0200 + 3 - 1)
    expect(bus.memory[0x01FF]).toBe(0x02); // high byte
    expect(bus.memory[0x01FE]).toBe(0x02); // low byte
  });

  it("RTS pops address and adds 1", () => {
    // Simulate a JSR that pushed $0202
    cpu.regs.sp = 0xFD;
    bus.memory[0x01FE] = 0x02; // lo
    bus.memory[0x01FF] = 0x02; // hi
    loadCode(bus, cpu, 0x3000, [0x60]); // RTS
    const cycles = cpu.step();
    expect(cpu.regs.pc).toBe(0x0203); // $0202 + 1
    expect(cycles).toBe(6);
  });

  it("JSR then RTS round-trip", () => {
    // JSR at $0200 to $3000
    loadCode(bus, cpu, 0x0200, [0x20, 0x00, 0x30]);
    cpu.step(); // JSR
    expect(cpu.regs.pc).toBe(0x3000);

    // RTS at $3000
    bus.memory[0x3000] = 0x60;
    cpu.step(); // RTS
    expect(cpu.regs.pc).toBe(0x0203); // instruction after JSR
  });
});

describe("M6502 CPU — Stack: PHA/PLA/PHP/PLP", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U;
    cpu.regs.sp = 0xFF;
  });

  it("PHA/PLA round-trip", () => {
    cpu.regs.a = 0x42;
    loadCode(bus, cpu, 0x0200, [0x48]); // PHA
    cpu.step();
    expect(cpu.regs.sp).toBe(0xFE);
    expect(bus.memory[0x01FF]).toBe(0x42);

    cpu.regs.a = 0x00;
    loadCode(bus, cpu, 0x0201, [0x68]); // PLA
    cpu.step();
    expect(cpu.regs.a).toBe(0x42);
    expect(cpu.regs.sp).toBe(0xFF);
    expect(cpu.regs.flagZ).toBe(false);
  });

  it("PHP pushes P with B and U set", () => {
    cpu.regs.p = FLAG_U | FLAG_C; // only carry set
    loadCode(bus, cpu, 0x0200, [0x08]); // PHP
    cpu.step();
    const pushed = bus.memory[0x01FF];
    expect(pushed & FLAG_B).toBeTruthy(); // B set on push
    expect(pushed & FLAG_U).toBeTruthy(); // U set
    expect(pushed & FLAG_C).toBeTruthy(); // carry preserved
  });

  it("PLP restores flags, clears B, sets U", () => {
    // Push a value with all flags set
    cpu.regs.sp = 0xFE;
    bus.memory[0x01FF] = 0xFF; // all bits set
    loadCode(bus, cpu, 0x0200, [0x28]); // PLP
    cpu.step();
    expect(cpu.regs.flagB).toBe(false); // B cleared
    expect(cpu.regs.p & FLAG_U).toBeTruthy(); // U set
    expect(cpu.regs.flagN).toBe(true);
    expect(cpu.regs.flagV).toBe(true);
    expect(cpu.regs.flagC).toBe(true);
  });
});

describe("M6502 CPU — Interrupts", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.sp = 0xFF;
    cpu.regs.p = FLAG_U; // clear I
    cpu.regs.pc = 0x0200;
  });

  it("BRK pushes PC+1, P with B=1, sets I, jumps to IRQ vector", () => {
    // Set IRQ/BRK vector
    bus.memory[0xFFFE] = 0x00;
    bus.memory[0xFFFF] = 0x80; // vector = $8000

    loadCode(bus, cpu, 0x0200, [0x00, 0x00]); // BRK (+ padding byte)
    const cycles = cpu.step();

    expect(cpu.regs.pc).toBe(0x8000);
    expect(cycles).toBe(7);
    expect(cpu.regs.flagI).toBe(true);

    // Stack layout (SP was 0xFF, now 0xFC):
    // 0x01FF: PC high byte, 0x01FE: PC low byte, 0x01FD: P
    const pushedP = bus.memory[0x01FD];
    expect(pushedP & FLAG_B).toBeTruthy();
    expect(pushedP & FLAG_U).toBeTruthy();

    // Pushed PC is $0202 (after the padding byte)
    expect(bus.memory[0x01FF]).toBe(0x02); // high byte of $0202
    expect(bus.memory[0x01FE]).toBe(0x02); // low byte of $0202
  });

  it("IRQ pushes PC and P with B=0, sets I, jumps to IRQ vector", () => {
    bus.memory[0xFFFE] = 0x00;
    bus.memory[0xFFFF] = 0x90; // vector = $9000

    cpu.regs.flagI = false; // IRQ enabled
    bus.setInterrupt();

    const cycles = cpu.handleInterrupts();
    expect(cycles).toBe(7);
    expect(cpu.regs.pc).toBe(0x9000);
    expect(cpu.regs.flagI).toBe(true);

    // Check pushed P has B=0
    const pushedP = bus.memory[0x01FC];
    expect(pushedP & FLAG_B).toBeFalsy();
  });

  it("IRQ is masked when I flag is set", () => {
    cpu.regs.flagI = true;
    bus.setInterrupt();
    const cycles = cpu.handleInterrupts();
    expect(cycles).toBe(0);
    expect(cpu.regs.pc).toBe(0x0200);
  });

  it("NMI fires regardless of I flag", () => {
    bus.memory[0xFFFA] = 0x00;
    bus.memory[0xFFFB] = 0xA0; // vector = $A000

    cpu.regs.flagI = true; // I flag set, but NMI should still fire
    bus.setNmi();

    const cycles = cpu.handleInterrupts();
    expect(cycles).toBe(7);
    expect(cpu.regs.pc).toBe(0xA000);
  });

  it("RTI restores PC and P from stack after interrupt", () => {
    bus.memory[0xFFFE] = 0x00;
    bus.memory[0xFFFF] = 0x80;

    cpu.regs.flagI = false;
    cpu.regs.flagC = true;
    const savedPC = cpu.regs.pc;
    const savedP = cpu.regs.p;

    bus.setInterrupt();
    cpu.handleInterrupts();

    // Now at the ISR. Execute RTI.
    bus.memory[0x8000] = 0x40; // RTI
    cpu.regs.pc = 0x8000;
    cpu.step();

    expect(cpu.regs.pc).toBe(savedPC);
    // P should be restored (minus B, plus U)
    expect(cpu.regs.flagC).toBe(true);
  });
});

describe("M6502 CPU — Reset", () => {
  it("reset reads PC from reset vector and sets initial state", () => {
    const bus = createTestBus();
    bus.memory[0xFFFC] = 0x00;
    bus.memory[0xFFFD] = 0xC0; // reset vector = $C000

    const cpu = new M6502("cpu", bus);
    cpu.reset();

    expect(cpu.regs.pc).toBe(0xC000);
    expect(cpu.regs.sp).toBe(0xFD);
    expect(cpu.regs.flagI).toBe(true);
  });
});

describe("M6502 CPU — Page Crossing Cycles", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U;
  });

  it("ADC absolute,X with page cross adds 1 cycle", () => {
    cpu.regs.a = 0x10;
    cpu.regs.x = 0x01;
    bus.memory[0x1300] = 0x05;
    loadCode(bus, cpu, 0x0200, [0x7D, 0xFF, 0x12]); // ADC $12FF,X
    const cycles = cpu.step();
    expect(cycles).toBe(5); // 4 + 1
    expect(cpu.regs.a).toBe(0x15);
  });

  it("STA absolute,X never has page crossing penalty", () => {
    cpu.regs.a = 0x42;
    cpu.regs.x = 0x01;
    loadCode(bus, cpu, 0x0200, [0x9D, 0xFF, 0x12]); // STA $12FF,X
    const cycles = cpu.step();
    expect(cycles).toBe(5); // always 5 for STA absolute,X
    expect(bus.memory[0x1300]).toBe(0x42);
  });

  it("CMP absolute,Y with page cross adds 1 cycle", () => {
    cpu.regs.a = 0x50;
    cpu.regs.y = 0x01;
    bus.memory[0x1300] = 0x30;
    loadCode(bus, cpu, 0x0200, [0xD9, 0xFF, 0x12]); // CMP $12FF,Y
    const cycles = cpu.step();
    expect(cycles).toBe(5); // 4 + 1
  });
});

describe("M6502 CPU — 6510 I/O Port", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu6510", bus, "6510");
    cpu.regs.reset();
    cpu.regs.p = FLAG_U;
  });

  it("writes to $00 set DDR, writes to $01 set port data", () => {
    // Write DDR via STA
    cpu.regs.a = 0x2F;
    loadCode(bus, cpu, 0x0200, [0x85, 0x00]); // STA $00
    cpu.step();

    // Write port via STA
    cpu.regs.a = 0x37;
    loadCode(bus, cpu, 0x0202, [0x85, 0x01]); // STA $01
    cpu.step();

    // Read DDR
    loadCode(bus, cpu, 0x0204, [0xA5, 0x00]); // LDA $00
    cpu.step();
    expect(cpu.regs.a).toBe(0x2F);

    // Read port
    loadCode(bus, cpu, 0x0206, [0xA5, 0x01]); // LDA $01
    cpu.step();
    expect(cpu.regs.a).toBe(0x37);
  });

  it("6510 I/O port does not affect bus memory at $00/$01", () => {
    bus.memory[0x00] = 0xAA;
    bus.memory[0x01] = 0xBB;

    cpu.regs.a = 0x11;
    loadCode(bus, cpu, 0x0200, [0x85, 0x00]); // STA $00
    cpu.step();

    // Bus memory should be unchanged — CPU intercepted the write
    expect(bus.memory[0x00]).toBe(0xAA);
  });

  it("standard 6502 does not intercept $00/$01", () => {
    const stdBus = createTestBus();
    const stdCpu = new M6502("cpu6502", stdBus, "6502");
    stdCpu.regs.reset();
    stdCpu.regs.p = FLAG_U;

    stdCpu.regs.a = 0x42;
    loadCode(stdBus, stdCpu, 0x0200, [0x85, 0x00]); // STA $00
    stdCpu.step();
    expect(stdBus.memory[0x00]).toBe(0x42); // written through to bus
  });
});

describe("M6502 CPU — BCD Arithmetic through CPU", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U;
  });

  it("ADC in BCD mode: 15 + 27 = 42", () => {
    cpu.regs.flagD = true;
    cpu.regs.flagC = false;
    cpu.regs.a = 0x15;
    loadCode(bus, cpu, 0x0200, [0x69, 0x27]); // ADC #$27
    cpu.step();
    expect(cpu.regs.a).toBe(0x42);
  });

  it("SBC in BCD mode: 42 - 15 = 27", () => {
    cpu.regs.flagD = true;
    cpu.regs.flagC = true;
    cpu.regs.a = 0x42;
    loadCode(bus, cpu, 0x0200, [0xE9, 0x15]); // SBC #$15
    cpu.step();
    expect(cpu.regs.a).toBe(0x27);
  });
});

describe("M6502 CPU — getState", () => {
  it("returns register and flag state", () => {
    const bus = createTestBus();
    const cpu = new M6502("cpu", bus);
    cpu.regs.a = 0x42;
    cpu.regs.x = 0x10;
    cpu.regs.y = 0x20;

    const state = cpu.getState();
    expect(state.a).toBe(0x42);
    expect(state.x).toBe(0x10);
    expect(state.y).toBe(0x20);
    expect(state.variant).toBe("6502");
  });

  it("6510 variant includes I/O port state", () => {
    const bus = createTestBus();
    const cpu = new M6502("cpu", bus, "6510");
    const state = cpu.getState();
    expect(state.ioDirection).toBe(0);
    expect(state.ioPort).toBe(0);
  });
});

describe("M6502 CPU — NOP", () => {
  it("NOP takes 2 cycles and does nothing", () => {
    const bus = createTestBus();
    const cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U;
    cpu.regs.a = 0x42;

    loadCode(bus, cpu, 0x0200, [0xEA]); // NOP
    const cycles = cpu.step();
    expect(cycles).toBe(2);
    expect(cpu.regs.a).toBe(0x42);
    expect(cpu.regs.pc).toBe(0x0201);
  });
});

describe("M6502 CPU — LDX/LDY/STX/STY", () => {
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U;
  });

  it("LDX immediate", () => {
    loadCode(bus, cpu, 0x0200, [0xA2, 0x42]); // LDX #$42
    cpu.step();
    expect(cpu.regs.x).toBe(0x42);
  });

  it("LDY immediate", () => {
    loadCode(bus, cpu, 0x0200, [0xA0, 0x42]); // LDY #$42
    cpu.step();
    expect(cpu.regs.y).toBe(0x42);
  });

  it("STX zero page", () => {
    cpu.regs.x = 0xAB;
    loadCode(bus, cpu, 0x0200, [0x86, 0x30]); // STX $30
    cpu.step();
    expect(bus.memory[0x30]).toBe(0xAB);
  });

  it("STY zero page", () => {
    cpu.regs.y = 0xCD;
    loadCode(bus, cpu, 0x0200, [0x84, 0x30]); // STY $30
    cpu.step();
    expect(bus.memory[0x30]).toBe(0xCD);
  });

  it("LDX zero page,Y", () => {
    cpu.regs.y = 0x05;
    bus.memory[0x15] = 0xEE;
    loadCode(bus, cpu, 0x0200, [0xB6, 0x10]); // LDX $10,Y
    cpu.step();
    expect(cpu.regs.x).toBe(0xEE);
  });

  it("STX zero page,Y", () => {
    cpu.regs.x = 0x77;
    cpu.regs.y = 0x05;
    loadCode(bus, cpu, 0x0200, [0x96, 0x10]); // STX $10,Y
    cpu.step();
    expect(bus.memory[0x15]).toBe(0x77);
  });
});

describe("M6502 CPU — the unofficial opcodes", () => {
  /*
   * A real 6502 runs all 256 opcodes, and programs reach the 105 Intel-style
   * tables leave out. This core does not carry out what they do, but it has to
   * step past each by its true length: 77 of them were taken for one byte, so
   * the operand bytes of a three-byte one ran as two instructions of their own.
   * (m6502-spec.test.ts holds the decoder's table to the opcode matrix.)
   */
  let bus: TestBus;
  let cpu: M6502;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6502("cpu", bus);
    cpu.regs.reset();
    cpu.regs.p = FLAG_U;
    cpu.regs.sp = 0xFF;
  });

  const unofficial = OPCODE_TABLE.map((entry, opcode) => ({ entry, opcode })).filter(({ opcode }) => !BY_OPCODE.has(opcode));

  it("steps past each one by its length, in its cycles", () => {
    const stepped: Record<string, number[]> = {};
    const expected: Record<string, number[]> = {};
    for (const { entry, opcode } of unofficial) {
      cpu.halted = false;
      cpu.regs.x = 0;
      cpu.regs.y = 0;
      loadCode(bus, cpu, 0x0200, [opcode, 0x10, 0x20]);
      const cycles = cpu.step();
      stepped[opcode.toString(16)] = [cpu.regs.pc - 0x0200, cycles];
      expected[opcode.toString(16)] = [entry.bytes, entry.cycles];
    }

    expect(stepped).toEqual(expected);
  });

  it("does not run the operand of a three-byte one as instructions", () => {
    // SLO $55A9 / LDA #$01. Taken for one byte, the A9 55 of its operand ran as LDA #$55.
    loadCode(bus, cpu, 0x0200, [0x0f, 0xa9, 0x55, 0xa9, 0x01]);

    cpu.step();
    cpu.step();

    expect([cpu.regs.pc, cpu.regs.a]).toEqual([0x0205, 0x01]);
  });

  it.each([
    ["LAX $20FF,Y", 5, [0xbf, 0xff, 0x20]],
    ["LAX ($10),Y", 6, [0xb3, 0x10]],
    ["LAS $20FF,Y", 5, [0xbb, 0xff, 0x20]],
    ["NOP $20FF,X", 5, [0x1c, 0xff, 0x20]],
    ["SLO $20FF,X, which writes and so always", 7, [0x1f, 0xff, 0x20]],
    ["DCP $20FF,Y", 7, [0xdb, 0xff, 0x20]],
    ["AHX $20FF,Y", 5, [0x9f, 0xff, 0x20]],
  ] as const)("across a page boundary, %s takes %i cycles", (_name, cycles, bytes) => {
    bus.memory[0x10] = 0xff; // ($10) -> $20FF
    bus.memory[0x11] = 0x20;
    cpu.regs.x = 1;
    cpu.regs.y = 1;
    loadCode(bus, cpu, 0x0200, [...bytes]);

    expect(cpu.step()).toBe(cycles);
  });

  describe("JAM", () => {
    const JAMS = [0x02, 0x12, 0x22, 0x32, 0x42, 0x52, 0x62, 0x72, 0x92, 0xb2, 0xd2, 0xf2];

    it.each(JAMS)("opcode %i locks the processor up, where it used to pass as a NOP", (opcode) => {
      loadCode(bus, cpu, 0x0200, [opcode, 0xa9, 0x01]);

      cpu.step();
      expect(cpu.halted).toBe(true);
      const stoppedAt = cpu.regs.pc;

      cpu.step();
      cpu.step();
      expect([cpu.regs.pc, cpu.regs.a]).toEqual([stoppedAt, 0x00]);
    });

    it("answers no interrupt, maskable or not", () => {
      bus.writeWord(0xfffa, 0x3000);
      bus.writeWord(0xfffe, 0x4000);
      loadCode(bus, cpu, 0x0200, [0x02]);
      cpu.step();
      const stoppedAt = cpu.regs.pc;

      bus.setInterrupt();
      bus.setNmi();

      expect(cpu.handleInterrupts()).toBe(0);
      expect([cpu.halted, cpu.regs.pc]).toEqual([true, stoppedAt]);
    });

    it("comes back on RESET, and only then", () => {
      bus.writeWord(0xfffc, 0x0300);
      bus.memory[0x0300] = 0xa9; // LDA #$07
      bus.memory[0x0301] = 0x07;
      loadCode(bus, cpu, 0x0200, [0x02]);
      cpu.step();

      cpu.reset();
      cpu.step();

      expect([cpu.halted, cpu.regs.a]).toEqual([false, 0x07]);
    });
  });
});
