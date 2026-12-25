/**
 * What the assembler says when an operand or an instruction is wrong.
 *
 * An expression that failed was "Invalid expression: FOO+1" whatever had
 * failed in it, the cause having been thrown away where it was caught. A
 * number that was not one was an "Undefined symbol". A division by zero was
 * 0 and a missing bracket was accepted, both without a word. A branch too
 * far gave a bare offset. And an instruction the CPU does not have was told
 * the same as one given operands it does not take.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { I8080OpcodeTable } from "@/tools/ide/lib/cpu/i8080/assembler";
import { I8085OpcodeTable } from "@/tools/ide/lib/cpu/i8085/assembler";
import { M6502OpcodeTable } from "@/tools/ide/lib/cpu/m6502/assembler";
import { M6800OpcodeTable } from "@/tools/ide/lib/cpu/m6800/assembler";
import { Z80OpcodeTable } from "@/tools/ide/lib/cpu/z80/assembler";

type Variant = Parameters<typeof assemble>[1];
const build = (source: string, variant: Variant = "z80-zilog") => {
  const result = assemble(source, variant);
  return { bytes: [...result.binary], said: result.errors.map((error) => `${error.severity} ${error.line}: ${error.message}`) };
};

describe("an expression that fails", () => {
  it("names the symbol that is not defined, and the expression it is in", () => {
    expect(build("  LD A,FOO+1\n").said).toEqual(["error 1: Undefined symbol: FOO (in FOO+1)"]);
    expect(build("  LD HL,TABLE+2*INDEX\n").said).toEqual(["error 1: Undefined symbol: TABLE (in TABLE+2*INDEX)"]);
  });

  it("says a number that is not one is not a number, alone or in an expression", () => {
    expect(build("  LD A,1F\n").said).toEqual(["error 1: Invalid number: 1F"]);
    expect(build("  LD A,1F+1\n").said).toEqual(["error 1: Invalid number: 1F (in 1F+1)"]);
  });

  it("still says a name alone is an undefined symbol", () => {
    expect(build("  LD A,FOO\n").said).toEqual(["error 1: Undefined symbol: FOO"]);
  });

  it("warns of a division by zero, whose value is 0", () => {
    const { bytes, said } = build("  DB 10/0\n");

    expect(bytes).toEqual([0]);
    expect(said).toEqual(["warning 1: Division by zero in 10/0; the value is 0."]);
  });

  it("warns of a bracket that is never closed, and of one that closes nothing", () => {
    expect(build("  DB 2*(1+2\n")).toEqual({ bytes: [6], said: ['warning 1: Missing ")" in 2*(1+2.'] });
    expect(build("  DB 1+2)\n")).toEqual({ bytes: [3], said: ['warning 1: Unexpected ")" at the end of 1+2); it was ignored.'] });
  });

  it("says each of them once, though the assembler reads the source twice", () => {
    expect(build("  DB 10/0\n  DB 10/0\n").said).toHaveLength(2);
  });
});

describe("a relative branch that is too far", () => {
  it("says how far the target is, and how far a branch reaches", () => {
    const { said } = build(["  JR FAR", "  DS 200", "FAR:", "  NOP"].join("\n") + "\n");

    expect(said).toEqual(["error 1: Branch target is 200 bytes away; relative branches reach -128..+127."]);
  });

  it("says so of one too far back, as a negative distance", () => {
    const { said } = build(["BACK:", "  DS 200", "  BNE BACK"].join("\n") + "\n", "m6502-standard");

    expect(said).toEqual(["error 3: Branch target is -202 bytes away; relative branches reach -128..+127."]);
  });
});

describe("an instruction the assembler cannot encode", () => {
  it("says the CPU has no such instruction, where the name is the trouble", () => {
    expect(build("  BLINK\n").said).toEqual(["error 1: Unknown instruction: BLINK"]);
    expect(build("  BLINK A,1\n").said).toEqual(["error 1: Unknown instruction: BLINK"]);
    expect(build("  LD A,B\n", "i8080-intel").said).toEqual(["error 1: Unknown instruction: LD"]);
  });

  it("says the instruction does not take the operands, where they are the trouble", () => {
    expect(build("  LD A,B,C\n").said).toEqual(["error 1: Invalid operands for LD: A,B,C"]);
    expect(build("  PUSH A\n").said).toEqual(["error 1: Invalid operands for PUSH: A"]);
    expect(build("  LD\n").said).toEqual(["error 1: LD needs operands"]);
    expect(build("  STA #1\n", "m6502-standard").said).toEqual(["error 1: Invalid operands for STA: #1"]);
    expect(build("  MOV A\n", "i8080-intel").said).toEqual(["error 1: Invalid operands for MOV: A"]);
  });
});

/*
 * Each opcode table answers whether it has a mnemonic from a set of its own.
 * A mnemonic its lookup handles and the set leaves out would be reported as
 * "Unknown instruction" when its operands were wrong: so every mnemonic the
 * lookup's source names is held to be in the set.
 */
describe("the mnemonics each CPU says it has", () => {
  const TABLES = [
    ["z80", new Z80OpcodeTable()],
    ["i8080", new I8080OpcodeTable()],
    ["i8085", new I8085OpcodeTable()],
    ["m6502", new M6502OpcodeTable()],
    ["m6800", new M6800OpcodeTable()],
  ] as const;

  it.each(TABLES)("%s: every mnemonic its lookup compares against is one it says it has", (cpu, table) => {
    const source = readFileSync(join(process.cwd(), "src", "tools", "ide", "lib", "cpu", cpu, "assembler.ts"), "utf8");
    const named = new Set([...source.matchAll(/case "([A-Z][A-Z0-9]*)"/g), ...source.matchAll(/\b(?:m|mn)\s*===\s*"([A-Z][A-Z0-9]*)"/g)].map((match) => match[1]));

    expect([...named].filter((mnemonic) => !table.knowsMnemonic(mnemonic))).toEqual([]);
  });

  it("knows a mnemonic in either case, and not a word that is none", () => {
    for (const [, table] of TABLES) {
      expect(table.knowsMnemonic("nop")).toBe(true);
      expect(table.knowsMnemonic("BLINK")).toBe(false);
    }
  });

  it("knows the 6800's accumulator forms by either spelling", () => {
    const table = new M6800OpcodeTable();
    expect(table.knowsMnemonic("LDAA")).toBe(true);
    expect(table.knowsMnemonic("LDA")).toBe(true);
    expect(table.knowsMnemonic("INC")).toBe(true);
  });

  it("gives the 8085 the 8080's and its own two", () => {
    const table = new I8085OpcodeTable();
    expect(["MOV", "RIM", "SIM"].map((mnemonic) => table.knowsMnemonic(mnemonic))).toEqual([true, true, true]);
    expect(new I8080OpcodeTable().knowsMnemonic("RIM")).toBe(false);
  });
});
