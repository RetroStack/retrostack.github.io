import { Z80OpcodeTable } from "@/tools/ide/lib/cpu/z80/assembler";
import { assemble } from "@/tools/ide/lib/assembler-service";

const table = new Z80OpcodeTable();

function reg(name: string) { return { type: "register", value: name }; }
function imm(value: number) { return { type: "immediate", value }; }
function addr(value: number) { return { type: "address", value }; }
function indirect(value: string) { return { type: "indirect", value }; }

describe("Z80 IX/IY Opcode Table", () => {
  it("LD IX,nn → [DD 21 lo hi]", () => {
    const e = table.lookup("LD", [reg("IX"), imm(0x1234)]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xDD, 0x21]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 1, size: 2 }]);
  });

  it("LD IY,nn → [FD 21 lo hi]", () => {
    const e = table.lookup("LD", [reg("IY"), imm(0x5678)]);
    expect(e!.bytes).toEqual([0xFD, 0x21]);
  });

  it("LD A,(IX+5) → [DD 7E 05]", () => {
    const e = table.lookup("LD", [reg("A"), indirect("(IX+5)")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xDD, 0x7E, 5]);
  });

  it("LD B,(IY-3) → [FD 46 FD]", () => {
    const e = table.lookup("LD", [reg("B"), indirect("(IY-3)")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xFD, 0x46, 0xFD]); // -3 = 0xFD
  });

  it("LD (IX+0),A → [DD 77 00]", () => {
    const e = table.lookup("LD", [indirect("(IX+0)"), reg("A")]);
    expect(e!.bytes).toEqual([0xDD, 0x77, 0]);
  });

  it("LD (IY+10),42 → [FD 36 0A] + imm8", () => {
    const e = table.lookup("LD", [indirect("(IY+10)"), imm(42)]);
    expect(e!.bytes).toEqual([0xFD, 0x36, 10]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 1, size: 1 }]);
  });

  it("PUSH IX → [DD E5]", () => {
    const e = table.lookup("PUSH", [reg("IX")]);
    expect(e!.bytes).toEqual([0xDD, 0xE5]);
  });

  it("POP IY → [FD E1]", () => {
    const e = table.lookup("POP", [reg("IY")]);
    expect(e!.bytes).toEqual([0xFD, 0xE1]);
  });

  it("INC IX → [DD 23]", () => {
    const e = table.lookup("INC", [reg("IX")]);
    expect(e!.bytes).toEqual([0xDD, 0x23]);
  });

  it("DEC IY → [FD 2B]", () => {
    const e = table.lookup("DEC", [reg("IY")]);
    expect(e!.bytes).toEqual([0xFD, 0x2B]);
  });

  it("INC (IX+3) → [DD 34 03]", () => {
    const e = table.lookup("INC", [indirect("(IX+3)")]);
    expect(e!.bytes).toEqual([0xDD, 0x34, 3]);
  });

  it("ADD IX,BC → [DD 09]", () => {
    const e = table.lookup("ADD", [reg("IX"), reg("BC")]);
    expect(e!.bytes).toEqual([0xDD, 0x09]);
  });

  it("ADD IY,DE → [FD 19]", () => {
    const e = table.lookup("ADD", [reg("IY"), reg("DE")]);
    expect(e!.bytes).toEqual([0xFD, 0x19]);
  });

  it("ADD IX,IX → [DD 29]", () => {
    const e = table.lookup("ADD", [reg("IX"), reg("IX")]);
    expect(e!.bytes).toEqual([0xDD, 0x29]);
  });

  it("JP (IX) → [DD E9]", () => {
    const e = table.lookup("JP", [indirect("(IX)")]);
    expect(e!.bytes).toEqual([0xDD, 0xE9]);
  });

  it("JP (IY) → [FD E9]", () => {
    const e = table.lookup("JP", [indirect("(IY)")]);
    expect(e!.bytes).toEqual([0xFD, 0xE9]);
  });

  it("EX (SP),IX → [DD E3]", () => {
    const e = table.lookup("EX", [indirect("(SP)"), reg("IX")]);
    expect(e!.bytes).toEqual([0xDD, 0xE3]);
  });

  it("ADD A,(IX+2) → [DD 86 02]", () => {
    const e = table.lookup("ADD", [reg("A"), indirect("(IX+2)")]);
    expect(e!.bytes).toEqual([0xDD, 0x86, 2]);
  });

  it("CP (IY+0) → [FD BE 00]", () => {
    const e = table.lookup("CP", [indirect("(IY+0)")]);
    expect(e!.bytes).toEqual([0xFD, 0xBE, 0]);
  });

  it("BIT 3,(IX+5) → [DD CB 05 5E]", () => {
    const e = table.lookup("BIT", [imm(3), indirect("(IX+5)")]);
    expect(e!.bytes).toEqual([0xDD, 0xCB, 5, 0x5E]);
  });

  it("SET 0,(IY+1) → [FD CB 01 C6]", () => {
    const e = table.lookup("SET", [imm(0), indirect("(IY+1)")]);
    expect(e!.bytes).toEqual([0xFD, 0xCB, 1, 0xC6]);
  });

  it("RLC (IX+7) → [DD CB 07 06]", () => {
    const e = table.lookup("RLC", [indirect("(IX+7)")]);
    expect(e!.bytes).toEqual([0xDD, 0xCB, 7, 0x06]);
  });

  it("SRL (IY+0) → [FD CB 00 3E]", () => {
    const e = table.lookup("SRL", [indirect("(IY+0)")]);
    expect(e!.bytes).toEqual([0xFD, 0xCB, 0, 0x3E]);
  });

  it("LD SP,IX → [DD F9]", () => {
    const e = table.lookup("LD", [reg("SP"), reg("IX")]);
    expect(e!.bytes).toEqual([0xDD, 0xF9]);
  });

  it("LD (nn),IX → [DD 22] + imm16", () => {
    // This test had no assertions at all — it declared `e` and stopped at a comment, so
    // it reported green while proving nothing. It also used an operand shape the parser
    // cannot produce (a numeric `value`); a real memory pointer carries `inner`.
    const e = table.lookup("LD", [
      { type: "indirect", value: "(0X1234)", inner: 0x1234 },
      reg("IX"),
    ]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xDD, 0x22]);
    expect(e!.immediateBytes).toEqual([{ operandIndex: 0, size: 2 }]);
  });

  it("LD IX,(nn) → [DD 2A] + imm16", () => {
    const e = table.lookup("LD", [
      reg("IX"),
      { type: "indirect", value: "(0X1234)", inner: 0x1234 },
    ]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xDD, 0x2A]);
  });

  it("assembles both IX memory-pointer forms end to end", () => {
    expect([...assemble("  LD (0x1234),IX\n", "z80-zilog").binary]).toEqual([0xdd, 0x22, 0x34, 0x12]);
    expect([...assemble("  LD IX,(0x1234)\n", "z80-zilog").binary]).toEqual([0xdd, 0x2a, 0x34, 0x12]);
  });

  it("(IX) without offset parses as displacement 0", () => {
    const e = table.lookup("LD", [reg("A"), indirect("(IX)")]);
    expect(e).not.toBeNull();
    expect(e!.bytes).toEqual([0xDD, 0x7E, 0]);
  });
});

describe("Z80 DDCB copy-to-register forms", () => {
  it("RL (IX+5),A → [DD CB 05 17]", () => {
    const e = table.lookup("RL", [indirect("(IX+5)"), reg("A")]);
    expect(e!.bytes).toEqual([0xDD, 0xCB, 0x05, 0x17]);
  });

  it("RES 0,(IX+5),B → [DD CB 05 80]", () => {
    const e = table.lookup("RES", [imm(0), indirect("(IX+5)"), reg("B")]);
    expect(e!.bytes).toEqual([0xDD, 0xCB, 0x05, 0x80]);
  });

  it("SET 0,(IY+2),A → [FD CB 02 C7]", () => {
    const e = table.lookup("SET", [imm(0), indirect("(IY+2)"), reg("A")]);
    expect(e!.bytes).toEqual([0xFD, 0xCB, 0x02, 0xC7]);
  });

  it("BIT has no copy form and (HL) is not a copy target", () => {
    expect(table.lookup("BIT", [imm(3), indirect("(IX+1)"), reg("A")])).toBeNull();
    expect(table.lookup("RL", [indirect("(IX+5)"), indirect("(HL)")])).toBeNull();
  });

  it("assembles RES 0,(IX+5),B end to end", () => {
    const result = assemble("RES 0,(IX+5),B", "z80-zilog");
    expect(result.errors.filter((e) => e.severity === "error")).toEqual([]);
    expect(Array.from(result.binary)).toEqual([0xDD, 0xCB, 0x05, 0x80]);
  });
});

describe("the bit a BIT, SET or RES names at (IX+d)", () => {
  // The plain form asks that the bit is 0 to 7. The indexed one did not, and
  // put whatever it was given into the opcode: SET 8,(IX+0) was SET 0,(IX+0).
  it.each([
    ["SET", 8, "(IX+0)"],
    ["BIT", 9, "(IY+1)"],
    ["RES", -1, "(IX+2)"],
    ["BIT", -1, "(IY+0)"],
    ["SET", 1.5, "(IX+0)"],
  ])("is refused when it is not one a byte has: %s %d,%s", (mnemonic, bit, operand) => {
    expect(table.lookup(mnemonic, [imm(bit), indirect(operand)])).toBeNull();
  });

  it("is refused in the form that copies the result to a register too", () => {
    expect(table.lookup("SET", [imm(8), indirect("(IX+0)"), reg("B")])).toBeNull();
  });

  it("is an error in a program, where it assembled as another bit", () => {
    const result = assemble("  SET 8,(IX+0)\n", "z80-zilog");

    expect(result.success).toBe(false);
    expect(result.errors.map((error) => error.message)).toEqual([expect.stringMatching(/SET/)]);
    // DD CB 00 C6 is what it was: SET 0,(IX+0).
    expect([...result.binary]).not.toEqual([0xdd, 0xcb, 0x00, 0xc6]);
  });

  it.each([
    ["SET", 0, "(IX+0)", [0xdd, 0xcb, 0x00, 0xc6]],
    ["SET", 7, "(IX+0)", [0xdd, 0xcb, 0x00, 0xfe]],
    ["BIT", 7, "(IY+1)", [0xfd, 0xcb, 0x01, 0x7e]],
    ["RES", 3, "(IX-1)", [0xdd, 0xcb, 0xff, 0x9e]],
  ])("is still taken from 0 to 7: %s %d,%s", (mnemonic, bit, operand, bytes) => {
    expect(table.lookup(mnemonic, [imm(bit), indirect(operand)])?.bytes).toEqual(bytes);
  });
});
