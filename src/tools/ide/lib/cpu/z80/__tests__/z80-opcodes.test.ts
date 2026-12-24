import { Z80OpcodeTable } from "@/tools/ide/lib/cpu/z80/assembler";
import { assemble } from "@/tools/ide/lib/assembler-service";

const table = new Z80OpcodeTable();

type Op = { type: string; value: string | number; inner?: string | number };

function reg(v: string): Op { return { type: "register", value: v }; }
/** A register indirect such as (HL) or (C) — no resolvable address inside. */
function ind(v: string | number): Op { return { type: "indirect", value: v }; }
/**
 * A memory pointer such as (0x1234), shaped the way the parser actually emits one:
 * a formatted string in `value`, the address in `inner`.
 *
 * The previous helper produced `{type:"indirect", value: 0x10}` — a shape parseIndirect
 * can never produce, since it always builds a string. That is precisely why these tests
 * passed while `OUT (0x82),A` failed in a real program.
 */
function memPtr(v: number): Op {
  return { type: "indirect", value: `(0X${v.toString(16).toUpperCase()})`, inner: v };
}
function imm(v: number): Op { return { type: "immediate", value: v }; }
function addr(v: number): Op { return { type: "address", value: v }; }

describe("Z80OpcodeTable", () => {
  it("LD A,B → [0x78]", () => {
    const e = table.lookup("LD", [reg("A"), reg("B")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x78]);
    expect(e!.cycles).toBe(4);
  });

  it("LD B,n → [0x06] + imm8", () => {
    const e = table.lookup("LD", [reg("B"), imm(0x42)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x06]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 1, size: 1 }]);
    expect(e!.cycles).toBe(7);
  });

  it("LD HL,nn → [0x21] + imm16", () => {
    const e = table.lookup("LD", [reg("HL"), imm(0x1234)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x21]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 1, size: 2 }]);
    expect(e!.cycles).toBe(10);
  });

  it("ADD A,C → [0x81]", () => {
    const e = table.lookup("ADD", [reg("A"), reg("C")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x81]);
    expect(e!.cycles).toBe(4);
  });

  it("SUB 0x10 → [0xD6] + imm8", () => {
    const e = table.lookup("SUB", [imm(0x10)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xD6]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 0, size: 1 }]);
  });

  it("JP nn → [0xC3] + imm16", () => {
    const e = table.lookup("JP", [addr(0x4000)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xC3]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 0, size: 2 }]);
    expect(e!.cycles).toBe(10);
  });

  it("JR NZ,e → [0x20] + rel8", () => {
    const e = table.lookup("JR", [reg("NZ"), imm(-5)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x20]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 1, size: 1, relative: true }]);
  });

  it("CALL nn → [0xCD] + imm16", () => {
    const e = table.lookup("CALL", [addr(0x1000)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xCD]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 0, size: 2 }]);
    expect(e!.cycles).toBe(17);
  });

  it("RET → [0xC9]", () => {
    const e = table.lookup("RET", []);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xC9]);
    expect(e!.cycles).toBe(10);
  });

  it("PUSH HL → [0xE5]", () => {
    const e = table.lookup("PUSH", [reg("HL")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xE5]);
    expect(e!.cycles).toBe(11);
  });

  it("POP BC → [0xC1]", () => {
    const e = table.lookup("POP", [reg("BC")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xC1]);
    expect(e!.cycles).toBe(10);
  });

  it("NOP → [0x00]", () => {
    const e = table.lookup("NOP", []);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x00]);
    expect(e!.cycles).toBe(4);
  });

  it("HALT → [0x76]", () => {
    const e = table.lookup("HALT", []);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x76]);
  });

  it("INC A → [0x3C]", () => {
    const e = table.lookup("INC", [reg("A")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x3C]);
    expect(e!.cycles).toBe(4);
  });

  it("DEC B → [0x05]", () => {
    const e = table.lookup("DEC", [reg("B")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x05]);
    expect(e!.cycles).toBe(4);
  });

  it("AND (HL) → [0xA6]", () => {
    const e = table.lookup("AND", [ind("(HL)")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xA6]);
    expect(e!.cycles).toBe(7);
  });

  it("BIT 3,A → [0xCB, 0x5F]", () => {
    const e = table.lookup("BIT", [imm(3), reg("A")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xCB, 0x5F]);
  });

  it("SET 0,B → [0xCB, 0xC0]", () => {
    const e = table.lookup("SET", [imm(0), reg("B")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xCB, 0xC0]);
  });

  it("RLC A → [0xCB, 0x07]", () => {
    const e = table.lookup("RLC", [reg("A")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xCB, 0x07]);
    expect(e!.cycles).toBe(8);
  });

  it("EX DE,HL → [0xEB]", () => {
    const e = table.lookup("EX", [reg("DE"), reg("HL")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xEB]);
    expect(e!.cycles).toBe(4);
  });

  it("LDI → [0xED, 0xA0]", () => {
    const e = table.lookup("LDI", []);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xED, 0xA0]);
    expect(e!.cycles).toBe(16);
  });

  it("IN A,(n) → [0xDB] + imm8", () => {
    const e = table.lookup("IN", [reg("A"), memPtr(0x10)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xDB]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 1, size: 1 }]);
  });

  it("OUT (n),A → [0xD3] + imm8", () => {
    const e = table.lookup("OUT", [memPtr(0x20), reg("A")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xD3]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 0, size: 1 }]);
  });

  it("RST 0x38 → [0xFF]", () => {
    const e = table.lookup("RST", [imm(0x38)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xFF]);
    expect(e!.cycles).toBe(11);
  });

  it("DJNZ e → [0x10] + rel8", () => {
    const e = table.lookup("DJNZ", [imm(-10)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x10]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 0, size: 1, relative: true }]);
  });

  // --- Additional coverage ---

  it("LD A,(HL) → [0x7E]", () => {
    const e = table.lookup("LD", [reg("A"), ind("(HL)")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x7E]);
    expect(e!.cycles).toBe(7);
  });

  it("LD (HL),A → [0x77]", () => {
    const e = table.lookup("LD", [ind("(HL)"), reg("A")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x77]);
    expect(e!.cycles).toBe(7);
  });

  it("ADD HL,BC → [0x09]", () => {
    const e = table.lookup("ADD", [reg("HL"), reg("BC")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x09]);
    expect(e!.cycles).toBe(11);
  });

  it("JP Z,nn → [0xCA] + imm16", () => {
    const e = table.lookup("JP", [reg("Z"), addr(0x8000)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xCA]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 1, size: 2 }]);
  });

  it("IM 2 → [0xED, 0x5E]", () => {
    const e = table.lookup("IM", [imm(2)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xED, 0x5E]);
  });

  it("SRL B → [0xCB, 0x38]", () => {
    const e = table.lookup("SRL", [reg("B")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xCB, 0x38]);
  });

  it("RES 7,(HL) → [0xCB, 0xBE]", () => {
    const e = table.lookup("RES", [imm(7), ind("(HL)")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xCB, 0xBE]);
  });

  it("CP A → [0xBF]", () => {
    const e = table.lookup("CP", [reg("A")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xBF]);
  });

  it("INC HL → [0x23]", () => {
    const e = table.lookup("INC", [reg("HL")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0x23]);
    expect(e!.cycles).toBe(6);
  });

  it("LD A,I → [0xED, 0x57]", () => {
    const e = table.lookup("LD", [reg("A"), reg("I")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xED, 0x57]);
  });

  it("PUSH AF → [0xF5]", () => {
    const e = table.lookup("PUSH", [reg("AF")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xF5]);
  });

  it("returns null for invalid instruction", () => {
    expect(table.lookup("INVALID", [])).toBeNull();
  });
});

describe("Z80 memory-pointer operands assemble end to end", () => {
  // These go through the real lexer and parser. The unit tests above can only ever check
  // the table in isolation; this is what actually proves `(nn)` reaches it correctly.
  const bytes = (src: string) => [...assemble(src, "z80-zilog").binary];
  const clean = (src: string) =>
    assemble(src, "z80-zilog").errors.filter((e) => e.severity === "error");

  it("assembles the immediate-port I/O forms", () => {
    expect(clean("  IN A,(0x10)\n")).toEqual([]);
    expect(bytes("  IN A,(0x10)\n")).toEqual([0xdb, 0x10]);
    expect(bytes("  OUT (0x20),A\n")).toEqual([0xd3, 0x20]);
  });

  it("assembles absolute memory loads and stores", () => {
    expect(bytes("  LD A,(0x1234)\n")).toEqual([0x3a, 0x34, 0x12]);
    expect(bytes("  LD (0x1234),A\n")).toEqual([0x32, 0x34, 0x12]);
    expect(bytes("  LD HL,(0x1234)\n")).toEqual([0x2a, 0x34, 0x12]);
    expect(bytes("  LD (0x1234),HL\n")).toEqual([0x22, 0x34, 0x12]);
    expect(bytes("  LD BC,(0x1234)\n")).toEqual([0xed, 0x4b, 0x34, 0x12]);
    expect(bytes("  LD (0x1234),SP\n")).toEqual([0xed, 0x73, 0x34, 0x12]);
  });

  it("resolves a symbolic memory pointer", () => {
    expect(bytes("BUF: .EQU 0x1234\n  LD A,(BUF)\n")).toEqual([0x3a, 0x34, 0x12]);
  });

  it("leaves register indirect and indexed forms untouched", () => {
    expect(bytes("  LD A,(HL)\n")).toEqual([0x7e]);
    expect(bytes("  LD A,(IX+5)\n")).toEqual([0xdd, 0x7e, 0x05]);
    expect(bytes("  IN A,(C)\n")).toEqual([0xed, 0x78]);
  });

  it("refuses a symbolic bit number rather than silently assembling bit 0", () => {
    // RST, BIT/SET/RES and IM bake the value into the opcode, and lookup has no symbol
    // table. This used to substitute 0, so `BIT BITNUM,A` assembled as `BIT 0,A`.
    const r = assemble("BITNUM: .EQU 3\n  BIT BITNUM,A\n", "z80-zilog");
    expect(r.errors.some((e) => e.severity === "error")).toBe(true);
  });
});
