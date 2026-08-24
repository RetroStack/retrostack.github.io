/**
 * Operand formatting for the table-driven disassemblers (6502, 6800).
 *
 * The spec tests already pin mnemonic and size for every opcode; this suite
 * pins the operand text per addressing mode - the part the shared
 * disassembleWith frame delegates to each CPU's formatter - so the frame
 * extraction is provably behaviour-preserving.
 */
import { disassemble6502 } from "@/tools/ide/lib/cpu/m6502/disassembler";
import { disassemble6800 } from "@/tools/ide/lib/cpu/m6800/disassembler";

const AT = 0x1000;

function readerFor(bytes: number[]): (address: number) => number {
  return (address: number) => bytes[address - AT] ?? 0;
}

function line6502(bytes: number[]) {
  return disassemble6502(AT, 1, readerFor(bytes))[0];
}

function line6800(bytes: number[]) {
  return disassemble6800(AT, 1, readerFor(bytes))[0];
}

describe("6502 operand formatting", () => {
  it.each([
    [[0xea], "NOP", ""], // implied
    [[0x0a], "ASL", "A"], // accumulator
    [[0xa9, 0x42], "LDA", "#$42"], // immediate
    [[0xa5, 0x42], "LDA", "$42"], // zero page
    [[0xb5, 0x42], "LDA", "$42,X"], // zero page,X
    [[0xb6, 0x42], "LDX", "$42,Y"], // zero page,Y
    [[0xad, 0x34, 0x12], "LDA", "$1234"], // absolute
    [[0xbd, 0x34, 0x12], "LDA", "$1234,X"], // absolute,X
    [[0xb9, 0x34, 0x12], "LDA", "$1234,Y"], // absolute,Y
    [[0x6c, 0x34, 0x12], "JMP", "($1234)"], // indirect
    [[0xa1, 0x42], "LDA", "($42,X)"], // indirect,X
    [[0xb1, 0x42], "LDA", "($42),Y"], // indirect,Y
  ])("formats %p as %s %s", (bytes, mnemonic, operands) => {
    const line = line6502(bytes as number[]);
    expect(line.mnemonic).toBe(mnemonic);
    expect(line.operands).toBe(operands);
  });

  it("computes relative branch targets forwards and backwards", () => {
    expect(line6502([0xd0, 0x05]).operands).toBe("$1007");
    expect(line6502([0xd0, 0xfb]).operands).toBe("$0FFD");
  });

  it("emits unknown opcodes as DB with the byte value", () => {
    const line = line6502([0x02]);
    expect(line.mnemonic).toBe("DB");
    expect(line.operands).toBe("$02");
    expect(line.size).toBe(1);
  });

  it("advances addresses by instruction size across a sequence", () => {
    const lines = disassemble6502(AT, 3, readerFor([0xa9, 0x01, 0x8d, 0x00, 0x02, 0xea]));
    expect(lines.map((l) => l.address)).toEqual([0x1000, 0x1002, 0x1005]);
    expect(lines.map((l) => l.bytes)).toEqual([[0xa9, 0x01], [0x8d, 0x00, 0x02], [0xea]]);
  });
});

describe("6800 operand formatting", () => {
  it.each([
    [[0x01], "NOP", ""], // inherent
    [[0x40], "NEGA", ""], // accumulator A
    [[0x50], "NEGB", ""], // accumulator B
    [[0x86, 0x42], "LDAA", "#$42"], // immediate
    [[0xce, 0x12, 0x34], "LDX", "#$1234"], // immediate 16 (big-endian)
    [[0x96, 0x42], "LDAA", "$42"], // direct
    [[0xb6, 0x12, 0x34], "LDAA", "$1234"], // extended (big-endian)
    [[0xa6, 0x42], "LDAA", "$42,X"], // indexed
  ])("formats %p as %s %s", (bytes, mnemonic, operands) => {
    const line = line6800(bytes as number[]);
    expect(line.mnemonic).toBe(mnemonic);
    expect(line.operands).toBe(operands);
  });

  it("computes relative branch targets forwards and backwards", () => {
    expect(line6800([0x20, 0x05]).operands).toBe("$1007");
    expect(line6800([0x20, 0xfb]).operands).toBe("$0FFD");
  });

  it("emits unknown opcodes as DB with the byte value", () => {
    const line = line6800([0x00]);
    expect(line.mnemonic).toBe("DB");
    expect(line.operands).toBe("$00");
    expect(line.size).toBe(1);
  });

  it("advances addresses by instruction size across a sequence", () => {
    const lines = disassemble6800(AT, 3, readerFor([0x86, 0x01, 0xb7, 0x02, 0x00, 0x01]));
    expect(lines.map((l) => l.address)).toEqual([0x1000, 0x1002, 0x1005]);
    expect(lines.map((l) => l.bytes)).toEqual([[0x86, 0x01], [0xb7, 0x02, 0x00], [0x01]]);
  });
});
