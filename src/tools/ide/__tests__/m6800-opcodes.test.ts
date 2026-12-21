/**
 * 6800 opcode table, mirroring the shape of m6502-opcodes.test.ts.
 *
 * There was no such file: `__tests__/m6800.test.ts` is the emulator, so the 6800
 * assembler had no direct coverage at all.
 */
import { M6800OpcodeTable } from "@/tools/ide/lib/cpu/m6800/assembler";
import { OPCODES } from "@/tools/ide/lib/cpu/m6800/decoder";
import { assemble } from "@/tools/ide/lib/assembler-service";

const table = new M6800OpcodeTable();

type Op = { type: string; value: string | number };
const reg = (v: string): Op => ({ type: "register", value: v });
const imm = (v: number): Op => ({ type: "immediate", value: v });
const addr = (v: number): Op => ({ type: "address", value: v });
const expr = (v: string): Op => ({ type: "expression", value: v });

/** Assemble one instruction at a fixed origin and return its bytes. */
const bytes = (text: string) =>
  [...assemble(`    ORG $1000\n    ${text}\n`, "m6800-motorola").binary];

describe("M6800OpcodeTable addressing modes", () => {
  it("selects immediate", () => {
    expect(bytes("LDAA #$FF")).toEqual([0x86, 0xff]);
  });

  it("selects direct for a low address", () => {
    expect(bytes("LDAA $12")).toEqual([0x96, 0x12]);
  });

  it("selects extended for a high address, big-endian", () => {
    expect(bytes("LDAA $1234")).toEqual([0xb6, 0x12, 0x34]);
  });

  it("selects indexed", () => {
    expect(bytes("LDAA $12,X")).toEqual([0xa6, 0x12]);
  });

  it("selects 16-bit immediate big-endian", () => {
    expect(bytes("LDX #$1234")).toEqual([0xce, 0x12, 0x34]);
  });
});

describe("M6800OpcodeTable symbolic operands", () => {
  it("treats a bare symbol as an address, not an immediate", () => {
    // The regression: `expression` was mapped to IMM, so this emitted 0x86 (LDAA #imm).
    const e = table.lookup("LDAA", [expr("MSG")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xb6]);
  });

  it("keeps #symbol an immediate", () => {
    const e = table.lookup("LDX", [{ type: "immediate", value: "MSG" }]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xce]);
    expect(e!.immediateBytes?.[0].size).toBe(2);
  });

  it("resolves a symbolic branch target relatively", () => {
    expect(bytes("LOOP:\n    BRA LOOP")).toEqual([0x20, 0xfe]);
  });
});

describe("M6800OpcodeTable stack and subroutine forms", () => {
  it("assembles INS and DES", () => {
    // Decoded, disassembled and executed, but missing from the assembler's table.
    expect(bytes("INS")).toEqual([0x31]);
    expect(bytes("DES")).toEqual([0x34]);
  });

  it("assembles a direct-page JSR", () => {
    // 0x9D. Previously widened to the 3-byte extended form.
    expect(bytes("JSR $34")).toEqual([0x9d, 0x34]);
  });

  it("assembles an extended JSR", () => {
    expect(bytes("JSR $1234")).toEqual([0xbd, 0x12, 0x34]);
  });

  it("rejects an unknown mnemonic", () => {
    expect(table.lookup("FAKE", [])).toBeNull();
  });

  it("rejects an immediate where none exists", () => {
    expect(table.lookup("STAA", [imm(0x10)])).toBeNull();
  });
});

describe("assembler and decoder agree on cycle counts", () => {
  // The 6800's instruction set is written out three times — decoder, disassembler and
  // assembler — with nothing forcing agreement. They had drifted.
  const CASES: { text: string; opcode: number }[] = [
    { text: "STAA $1234", opcode: 0xb7 },
    { text: "STAA $12,X", opcode: 0xa7 },
    { text: "LDAA $1234", opcode: 0xb6 },
    { text: "LDX #$1234", opcode: 0xce },
    { text: "CPX #$1234", opcode: 0x8c },
    { text: "LDS #$1234", opcode: 0x8e },
    { text: "JSR $1234", opcode: 0xbd },
    { text: "NOP", opcode: 0x01 },
  ];

  for (const { text, opcode } of CASES) {
    it(`${text} (0x${opcode.toString(16)})`, () => {
      const mnemonic = text.split(/\s+/)[0];
      const operandText = text.slice(mnemonic.length).trim();
      const ops: Op[] = [];
      if (operandText.startsWith("#$")) {
        ops.push(imm(parseInt(operandText.slice(2), 16)));
      } else if (operandText.endsWith(",X")) {
        ops.push(addr(parseInt(operandText.slice(1, -2), 16)), reg("X"));
      } else if (operandText.startsWith("$")) {
        ops.push(addr(parseInt(operandText.slice(1), 16)));
      }

      const entry = table.lookup(mnemonic, ops);
      expect(entry).not.toBeNull(); // `${text} did not assemble`
      expect(entry!.bytes[0]).toBe(opcode);
      expect(entry!.cycles).toBe(OPCODES[opcode].cycles);
    });
  }
});

describe("the accumulator written as an operand", () => {
  // Motorola's own way: the accumulator is a word after the mnemonic, where
  // this table has it in the mnemonic. `NEG A` and `LDA A #5` were unknown
  // instructions, and the A or B after a mnemonic that names its own was not
  // looked at: `INCA B` assembled as INCA.
  const errors = (text: string) => assemble(`    ORG $1000\n    ${text}\n`, "m6800-motorola").errors.filter((e) => e.severity === "error").map((e) => e.message);

  it.each([
    ["NEG A", [0x40]],
    ["NEG B", [0x50]],
    ["CLR A", [0x4f]],
    ["TST B", [0x5d]],
    ["INC B", [0x5c]],
    ["PSH A", [0x36]],
    ["PUL B", [0x33]],
    ["LDA A #5", [0x86, 0x05]],
    ["LDA B $12", [0xd6, 0x12]],
    ["LDA B $1234", [0xf6, 0x12, 0x34]],
    ["STA B 0,X", [0xe7, 0x00]],
    ["ADD A #1", [0x8b, 0x01]],
    ["ORA B #$80", [0xca, 0x80]],
    ["CMP A 2,X", [0xa1, 0x02]],
  ])("%s is the instruction with that accumulator", (text, expected) => {
    expect([errors(text), bytes(text)]).toEqual([[], expected]);
  });

  it.each([["NEGA", [0x40]], ["LDAA #5", [0x86, 0x05]], ["STAB 0,X", [0xe7, 0x00]], ["INCA A", [0x4c]]])("%s, the accumulator in the mnemonic, is as it was", (text, expected) => {
    expect([errors(text), bytes(text)]).toEqual([[], expected]);
  });

  it.each(["INCA B", "NEGB A", "PSHA B"])("%s names two accumulators, and is an error", (text) => {
    expect(errors(text)).toEqual([expect.stringMatching(/Unknown instruction or invalid operands/)]);
  });

  it("is looked up the same way in the table", () => {
    expect(table.lookup("NEG", [reg("A")])?.bytes).toEqual([0x40]);
    expect(table.lookup("LDA", [reg("A"), imm(5)])?.bytes).toEqual([0x86]);
    expect(table.lookup("INCA", [reg("B")])).toBeNull();
    expect(table.lookup("LDAA", [reg("B")])).toBeNull();
  });
});
