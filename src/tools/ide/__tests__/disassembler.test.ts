import { disassemble } from "@/tools/ide/lib/core/debugger/disassembler";

function memFrom(bytes: number[], baseAddr = 0): (addr: number) => number {
  return (addr) => bytes[addr - baseAddr] ?? 0;
}

describe("Z80 disassembler", () => {
  it("decodes NOP", () => {
    const result = disassemble("z80", 0, 1, memFrom([0x00]));
    expect(result[0].mnemonic).toBe("NOP");
    expect(result[0].operands).toBe("");
    expect(result[0].size).toBe(1);
  });

  it("decodes LD A,B", () => {
    const result = disassemble("z80", 0, 1, memFrom([0x78]));
    expect(result[0].mnemonic).toBe("LD");
    expect(result[0].operands).toBe("A,B");
    expect(result[0].size).toBe(1);
  });

  it("decodes LD HL,0x1234", () => {
    const result = disassemble("z80", 0, 1, memFrom([0x21, 0x34, 0x12]));
    expect(result[0].mnemonic).toBe("LD");
    expect(result[0].operands).toBe("HL,0x1234");
    expect(result[0].size).toBe(3);
  });

  it("decodes JP 0x4000", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xc3, 0x00, 0x40]));
    expect(result[0].mnemonic).toBe("JP");
    expect(result[0].operands).toBe("0x4000");
    expect(result[0].size).toBe(3);
  });

  it("decodes JR with negative offset showing target address", () => {
    // At address 0x100, JR -5: d=0xFB (-5), target = 0x102 + (-5) = 0x00FD
    const result = disassemble("z80", 0x100, 1, memFrom([0x18, 0xfb], 0x100));
    expect(result[0].mnemonic).toBe("JR");
    expect(result[0].operands).toBe("0x00FD");
    expect(result[0].size).toBe(2);
  });

  it("decodes JR NZ with target address", () => {
    // At address 0x200, JR NZ,+3: target = 0x202 + 3 = 0x0205
    const result = disassemble("z80", 0x200, 1, memFrom([0x20, 0x03], 0x200));
    expect(result[0].mnemonic).toBe("JR");
    expect(result[0].operands).toBe("NZ,0x0205");
  });

  it("decodes CB prefix: RLC A", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xcb, 0x07]));
    expect(result[0].mnemonic).toBe("RLC");
    expect(result[0].operands).toBe("A");
    expect(result[0].size).toBe(2);
  });

  it("decodes CB prefix: BIT 3,B", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xcb, 0x58]));
    expect(result[0].mnemonic).toBe("BIT");
    expect(result[0].operands).toBe("3,B");
    expect(result[0].size).toBe(2);
  });

  it("decodes CB prefix: SET 0,(HL)", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xcb, 0xc6]));
    expect(result[0].mnemonic).toBe("SET");
    expect(result[0].operands).toBe("0,(HL)");
  });

  it("decodes ED prefix: LDIR", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xed, 0xb0]));
    expect(result[0].mnemonic).toBe("LDIR");
    expect(result[0].operands).toBe("");
    expect(result[0].size).toBe(2);
  });

  it("decodes ED prefix: NEG", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xed, 0x44]));
    expect(result[0].mnemonic).toBe("NEG");
    expect(result[0].operands).toBe("");
    expect(result[0].size).toBe(2);
  });

  it("decodes ED prefix: LD (nn),BC", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xed, 0x43, 0x00, 0x50]));
    expect(result[0].mnemonic).toBe("LD");
    expect(result[0].operands).toBe("(0x5000),BC");
    expect(result[0].size).toBe(4);
  });

  it("decodes ED prefix: IN B,(C)", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xed, 0x40]));
    expect(result[0].mnemonic).toBe("IN");
    expect(result[0].operands).toBe("B,(C)");
  });

  it("decodes DD prefix: LD A,(IX+5)", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xdd, 0x7e, 0x05]));
    expect(result[0].mnemonic).toBe("LD");
    expect(result[0].operands).toBe("A,(IX+5)");
    expect(result[0].size).toBe(3);
  });

  it("decodes FD prefix: ADD A,(IY+2)", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xfd, 0x86, 0x02]));
    expect(result[0].mnemonic).toBe("ADD");
    expect(result[0].operands).toBe("A,(IY+2)");
    expect(result[0].size).toBe(3);
  });

  it("decodes DDCB prefix: RLC (IX+3)", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xdd, 0xcb, 0x03, 0x06]));
    expect(result[0].mnemonic).toBe("RLC");
    expect(result[0].operands).toBe("(IX+3)");
    expect(result[0].size).toBe(4);
  });

  it("decodes DDCB prefix: BIT 3,(IX+1)", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xdd, 0xcb, 0x01, 0x5e]));
    expect(result[0].mnemonic).toBe("BIT");
    expect(result[0].operands).toBe("3,(IX+1)");
    expect(result[0].size).toBe(4);
  });

  // The low three bits of a DDCB/FDCB opcode select a register that also receives the
  // result (research/z80-undocumented-opcodes.md). Seven of the eight encodings of every
  // operation are therefore distinct instructions, not aliases of the (IX+d) form.
  it("decodes the DDCB copy-to-register forms: RL (IX+5),A", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xdd, 0xcb, 0x05, 0x17]));
    expect(result[0].mnemonic).toBe("RL");
    expect(result[0].operands).toBe("(IX+5),A");
    expect(result[0].size).toBe(4);
  });

  it("decodes the DDCB copy-to-register forms: RES 0,(IX+5),B and SET 0,(IY+2),A", () => {
    const res = disassemble("z80", 0, 1, memFrom([0xdd, 0xcb, 0x05, 0x80]));
    expect(`${res[0].mnemonic} ${res[0].operands}`).toBe("RES 0,(IX+5),B");
    const set = disassemble("z80", 0, 1, memFrom([0xfd, 0xcb, 0x02, 0xc7]));
    expect(`${set[0].mnemonic} ${set[0].operands}`).toBe("SET 0,(IY+2),A");
  });

  it("keeps the documented z=6 forms and BIT unchanged", () => {
    const rl = disassemble("z80", 0, 1, memFrom([0xdd, 0xcb, 0x05, 0x16]));
    expect(`${rl[0].mnemonic} ${rl[0].operands}`).toBe("RL (IX+5)");
    // BIT has no copy-to-register variant on hardware; the low bits are ignored.
    const bit = disassemble("z80", 0, 1, memFrom([0xdd, 0xcb, 0x01, 0x58]));
    expect(`${bit[0].mnemonic} ${bit[0].operands}`).toBe("BIT 3,(IX+1)");
  });

  it("tracks correct byte counts per instruction", () => {
    const result = disassemble(
      "z80", 0, 3,
      memFrom([0x00, 0x21, 0x34, 0x12, 0xc3, 0x00, 0x40])
    );
    expect(result).toHaveLength(3);
    expect(result[0].size).toBe(1);
    expect(result[0].bytes).toEqual([0x00]);
    expect(result[1].size).toBe(3);
    expect(result[1].bytes).toEqual([0x21, 0x34, 0x12]);
    expect(result[2].size).toBe(3);
    expect(result[2].bytes).toEqual([0xc3, 0x00, 0x40]);
  });

  it("decodes HALT", () => {
    const result = disassemble("z80", 0, 1, memFrom([0x76]));
    expect(result[0].mnemonic).toBe("HALT");
  });

  it("decodes CALL nn", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xcd, 0x34, 0x12]));
    expect(result[0].mnemonic).toBe("CALL");
    expect(result[0].operands).toBe("0x1234");
  });

  it("decodes ALU immediate: AND 0xFF", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xe6, 0xff]));
    expect(result[0].mnemonic).toBe("AND");
    expect(result[0].operands).toBe("0xFF");
  });

  it("decodes RST 38H", () => {
    const result = disassemble("z80", 0, 1, memFrom([0xff]));
    expect(result[0].mnemonic).toBe("RST");
    expect(result[0].operands).toBe("0x38");
  });
});

describe("a Z80 prefix that another prefix follows", () => {
  // The CPU takes a DD or an FD that DD, FD or ED follows for nothing, and
  // goes by the second. The listing took the second for the first's
  // instruction, found none, and went on without either: DD ED B0 was
  // "DB 0xED" and "OR B" where LDIR runs, and DD FD 21 34 12 was
  // "LD HL,0x1234" where IY is loaded.
  const listed = (bytes: number[], count: number) =>
    disassemble("z80", 0, count, memFrom(bytes)).map((line) => `${line.address}: ${line.mnemonic} ${line.operands}`.trim() + ` (${line.size})`);

  it("is a byte of its own, and the instruction after it is the second prefix's", () => {
    expect(listed([0xdd, 0xed, 0xb0, 0x76], 3)).toEqual(["0: DB 0xDD (1)", "1: LDIR (2)", "3: HALT (1)"]);
    expect(listed([0xdd, 0xfd, 0x21, 0x34, 0x12, 0x76], 3)).toEqual(["0: DB 0xDD (1)", "1: LD IY,0x1234 (4)", "5: HALT (1)"]);
    expect(listed([0xfd, 0xdd, 0x21, 0x34, 0x12], 2)).toEqual(["0: DB 0xFD (1)", "1: LD IX,0x1234 (4)"]);
  });

  it("is one each, however many there are in a row", () => {
    expect(listed([0xdd, 0xdd, 0xfd, 0xe5], 3)).toEqual(["0: DB 0xDD (1)", "1: DB 0xDD (1)", "2: PUSH IY (2)"]);
  });

  it("is still the prefix of an instruction that takes it", () => {
    expect(listed([0xdd, 0x21, 0x34, 0x12], 1)).toEqual(["0: LD IX,0x1234 (4)"]);
    expect(listed([0xfd, 0xcb, 0x05, 0x46], 1)).toEqual(["0: BIT 0,(IY+5) (4)"]);
  });
});

describe("6502 disassembler", () => {
  it("decodes LDA #$FF", () => {
    const result = disassemble("m6502", 0, 1, memFrom([0xa9, 0xff]));
    expect(result[0].mnemonic).toBe("LDA");
    expect(result[0].operands).toBe("#$FF");
    expect(result[0].size).toBe(2);
  });

  it("decodes STA $0300", () => {
    const result = disassemble("m6502", 0, 1, memFrom([0x8d, 0x00, 0x03]));
    expect(result[0].mnemonic).toBe("STA");
    expect(result[0].operands).toBe("$0300");
    expect(result[0].size).toBe(3);
  });

  it("decodes JMP ($FFFC)", () => {
    const result = disassemble("m6502", 0, 1, memFrom([0x6c, 0xfc, 0xff]));
    expect(result[0].mnemonic).toBe("JMP");
    expect(result[0].operands).toBe("($FFFC)");
    expect(result[0].size).toBe(3);
  });

  it("decodes BNE with target address", () => {
    // D0 FE at 0x1000: target = 0x1002 + (-2) = 0x1000
    const result = disassemble("m6502", 0x1000, 1, memFrom([0xd0, 0xfe], 0x1000));
    expect(result[0].mnemonic).toBe("BNE");
    expect(result[0].operands).toBe("$1000");
  });

  it("decodes LDA ($10,X)", () => {
    const result = disassemble("m6502", 0, 1, memFrom([0xa1, 0x10]));
    expect(result[0].mnemonic).toBe("LDA");
    expect(result[0].operands).toBe("($10,X)");
  });

  it("decodes LDA ($10),Y", () => {
    const result = disassemble("m6502", 0, 1, memFrom([0xb1, 0x10]));
    expect(result[0].mnemonic).toBe("LDA");
    expect(result[0].operands).toBe("($10),Y");
  });

  it("decodes NOP", () => {
    const result = disassemble("m6502", 0, 1, memFrom([0xea]));
    expect(result[0].mnemonic).toBe("NOP");
    expect(result[0].operands).toBe("");
    expect(result[0].size).toBe(1);
  });

  it("decodes ASL A", () => {
    const result = disassemble("m6502", 0, 1, memFrom([0x0a]));
    expect(result[0].mnemonic).toBe("ASL");
    expect(result[0].operands).toBe("A");
  });

  it("handles unknown 6502 opcodes as DB", () => {
    const result = disassemble("m6502", 0, 1, memFrom([0x02]));
    expect(result[0].mnemonic).toBe("DB");
    expect(result[0].size).toBe(1);
  });

  it("works with m6510 CPU type", () => {
    const result = disassemble("m6510", 0, 1, memFrom([0xa9, 0x42]));
    expect(result[0].mnemonic).toBe("LDA");
    expect(result[0].operands).toBe("#$42");
  });
});

describe("8080 disassembler", () => {
  it("decodes MOV A,B", () => {
    const result = disassemble("i8080", 0, 1, memFrom([0x78]));
    expect(result[0].mnemonic).toBe("MOV");
    expect(result[0].operands).toBe("A,B");
    expect(result[0].size).toBe(1);
  });

  it("decodes MVI B,42H", () => {
    const result = disassemble("i8080", 0, 1, memFrom([0x06, 0x42]));
    expect(result[0].mnemonic).toBe("MVI");
    expect(result[0].operands).toBe("B,42H");
    expect(result[0].size).toBe(2);
  });

  it("decodes JMP 1234H", () => {
    const result = disassemble("i8080", 0, 1, memFrom([0xc3, 0x34, 0x12]));
    expect(result[0].mnemonic).toBe("JMP");
    expect(result[0].operands).toBe("1234H");
    expect(result[0].size).toBe(3);
  });

  it("decodes CALL 1234H", () => {
    const result = disassemble("i8080", 0, 1, memFrom([0xcd, 0x34, 0x12]));
    expect(result[0].mnemonic).toBe("CALL");
    expect(result[0].operands).toBe("1234H");
  });

  it("decodes LDA 4000H", () => {
    const result = disassemble("i8080", 0, 1, memFrom([0x3a, 0x00, 0x40]));
    expect(result[0].mnemonic).toBe("LDA");
    expect(result[0].operands).toBe("4000H");
  });

  it("decodes HLT", () => {
    const result = disassemble("i8080", 0, 1, memFrom([0x76]));
    expect(result[0].mnemonic).toBe("HLT");
  });

  it("decodes NOP", () => {
    const result = disassemble("i8080", 0, 1, memFrom([0x00]));
    expect(result[0].mnemonic).toBe("NOP");
  });

  it("decodes JNZ addr", () => {
    const result = disassemble("i8080", 0, 1, memFrom([0xc2, 0x00, 0x10]));
    expect(result[0].mnemonic).toBe("JNZ");
    expect(result[0].operands).toBe("1000H");
  });

  it("decodes PUSH PSW", () => {
    const result = disassemble("i8080", 0, 1, memFrom([0xf5]));
    expect(result[0].mnemonic).toBe("PUSH");
    expect(result[0].operands).toBe("PSW");
  });
});

describe("8085 disassembler", () => {
  it("decodes RIM at 0x20", () => {
    const result = disassemble("i8085", 0, 1, memFrom([0x20]));
    expect(result[0].mnemonic).toBe("RIM");
  });

  it("decodes SIM at 0x30", () => {
    const result = disassemble("i8085", 0, 1, memFrom([0x30]));
    expect(result[0].mnemonic).toBe("SIM");
  });

  it("decodes 0x20 as NOP in 8080 mode", () => {
    const result = disassemble("i8080", 0, 1, memFrom([0x20]));
    expect(result[0].mnemonic).toBe("NOP");
  });
});

describe("6800 disassembler", () => {
  it("decodes LDAA #$FF", () => {
    const result = disassemble("m6800", 0, 1, memFrom([0x86, 0xff]));
    expect(result[0].mnemonic).toBe("LDAA");
    expect(result[0].operands).toBe("#$FF");
    expect(result[0].size).toBe(2);
  });

  it("decodes STAB $0100 (extended)", () => {
    const result = disassemble("m6800", 0, 1, memFrom([0xf7, 0x01, 0x00]));
    expect(result[0].mnemonic).toBe("STAB");
    expect(result[0].operands).toBe("$0100");
    expect(result[0].size).toBe(3);
  });

  it("decodes NOP", () => {
    const result = disassemble("m6800", 0, 1, memFrom([0x01]));
    expect(result[0].mnemonic).toBe("NOP");
    expect(result[0].size).toBe(1);
  });

  it("decodes BNE with target", () => {
    // 26 03 at 0x100: target = 0x102 + 3 = 0x105
    const result = disassemble("m6800", 0x100, 1, memFrom([0x26, 0x03], 0x100));
    expect(result[0].mnemonic).toBe("BNE");
    expect(result[0].operands).toBe("$0105");
  });

  it("decodes LDAB indexed", () => {
    const result = disassemble("m6800", 0, 1, memFrom([0xe6, 0x05]));
    expect(result[0].mnemonic).toBe("LDAB");
    expect(result[0].operands).toBe("$05,X");
  });

  it("decodes LDX immediate 16-bit", () => {
    const result = disassemble("m6800", 0, 1, memFrom([0xce, 0x12, 0x34]));
    expect(result[0].mnemonic).toBe("LDX");
    expect(result[0].operands).toBe("#$1234");
    expect(result[0].size).toBe(3);
  });

  it("handles unknown 6800 opcodes as DB", () => {
    const result = disassemble("m6800", 0, 1, memFrom([0x00]));
    expect(result[0].mnemonic).toBe("DB");
    expect(result[0].size).toBe(1);
  });

  it("decodes inherent accumulator ops", () => {
    const result = disassemble("m6800", 0, 1, memFrom([0x4f]));
    expect(result[0].mnemonic).toBe("CLRA");
    expect(result[0].operands).toBe("");
  });
});

describe("multiple instructions", () => {
  it("disassembles correct count of Z80 instructions", () => {
    const result = disassemble("z80", 0, 3, memFrom([0x00, 0x00, 0x76]));
    expect(result).toHaveLength(3);
    expect(result[0].mnemonic).toBe("NOP");
    expect(result[1].mnemonic).toBe("NOP");
    expect(result[2].mnemonic).toBe("HALT");
    expect(result[0].address).toBe(0);
    expect(result[1].address).toBe(1);
    expect(result[2].address).toBe(2);
  });

  it("disassembles correct count of 6502 instructions", () => {
    const result = disassemble("m6502", 0x200, 3, memFrom([0xa9, 0x42, 0x85, 0x10, 0xea], 0x200));
    expect(result).toHaveLength(3);
    expect(result[0].mnemonic).toBe("LDA");
    expect(result[0].address).toBe(0x200);
    expect(result[1].mnemonic).toBe("STA");
    expect(result[1].address).toBe(0x202);
    expect(result[2].mnemonic).toBe("NOP");
    expect(result[2].address).toBe(0x204);
  });

  it("advances addresses correctly across varied instruction sizes", () => {
    const result = disassemble("i8080", 0, 3, memFrom([0x00, 0x01, 0x34, 0x12, 0x78]));
    expect(result).toHaveLength(3);
    expect(result[0].address).toBe(0);
    expect(result[0].size).toBe(1);
    expect(result[1].address).toBe(1);
    expect(result[1].size).toBe(3);
    expect(result[2].address).toBe(4);
    expect(result[2].size).toBe(1);
  });
});
