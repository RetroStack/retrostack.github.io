/**
 * End-to-end assembly tests: source → binary pipeline.
 * Covers forward references, ORG, DB/DW, expression evaluation.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

describe("Z80 end-to-end assembly", () => {
  it("assembles a simple NOP", () => {
    const result = assemble("  NOP\n", "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([0x00]));
  });

  it("assembles LD A, immediate", () => {
    const result = assemble("  LD A, 0x42\n", "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([0x3E, 0x42]));
  });

  it("handles ORG directive", () => {
    const result = assemble(".ORG 0x8000\n  NOP\n", "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.origin).toBe(0x8000);
    expect(result.binary).toEqual(new Uint8Array([0x00]));
  });

  it("defines labels in symbol table", () => {
    const src = `
.ORG 0x100
start:
  NOP
  NOP
end:
  HALT
`;
    const result = assemble(src, "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.symbols.get("START")).toBe(0x100);
    expect(result.symbols.get("END")).toBe(0x102);
  });

  it("handles DB directive", () => {
    const result = assemble(".DB 0x41, 0x42, 0x43\n", "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([0x41, 0x42, 0x43]));
  });

  it("handles DW directive (little-endian)", () => {
    const result = assemble(".DW 0x1234\n", "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([0x34, 0x12]));
  });

  it("tracks symbols in symbol table", () => {
    const src = `
.ORG 0x1000
start:
  NOP
end:
  HALT
`;
    const result = assemble(src, "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.symbols.get("START")).toBe(0x1000);
    expect(result.symbols.get("END")).toBe(0x1001);
  });

  it("generates source map entries", () => {
    const src = `  NOP
  HALT
`;
    const result = assemble(src, "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.sourceMap.length).toBeGreaterThanOrEqual(2);
  });

  it("reports error for undefined symbol", () => {
    const result = assemble("  JP undefined_label\n", "z80-zilog");
    expect(result.errors.some((e) => e.severity === "error")).toBe(true);
  });
});

describe("6502 end-to-end assembly", () => {
  it("assembles LDA immediate", () => {
    const result = assemble("  LDA #$FF\n", "m6502-standard");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([0xA9, 0xFF]));
  });

  it("assembles NOP", () => {
    const result = assemble("  NOP\n", "m6502-standard");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([0xEA]));
  });
});

describe("8080 end-to-end assembly", () => {
  it("assembles MVI A immediate", () => {
    const result = assemble("  MVI A, 42H\n", "i8080-intel");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([0x3E, 0x42]));
  });

  it("assembles NOP", () => {
    const result = assemble("  NOP\n", "i8080-intel");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([0x00]));
  });
});

describe("6800 end-to-end assembly", () => {
  it("assembles LDAA immediate", () => {
    const result = assemble("  LDAA #$FF\n", "m6800-motorola");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([0x86, 0xFF]));
  });

  it("assembles NOP", () => {
    const result = assemble("  NOP\n", "m6800-motorola");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([0x01]));
  });
});

describe("expression evaluator", () => {
  it("evaluates addition in DB", () => {
    const result = assemble(".DB 1+2\n", "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([3]));
  });

  it("evaluates subtraction in DB", () => {
    const result = assemble(".DB 10-3\n", "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([7]));
  });

  it("evaluates multiplication in DB", () => {
    const result = assemble(".DB 4*5\n", "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([20]));
  });

  it("evaluates parenthesized expressions", () => {
    const result = assemble(".DB (2+3)*4\n", "z80-zilog");
    expect(result.success).toBe(true);
    expect(result.binary).toEqual(new Uint8Array([20]));
  });

  it("evaluates $ (current address) in expressions", () => {
    const src = `.ORG 0x100
.DW $+4
`;
    const result = assemble(src, "z80-zilog");
    expect(result.success).toBe(true);
    // $ = 0x100, $+4 = 0x104, stored little-endian
    expect(result.binary).toEqual(new Uint8Array([0x04, 0x01]));
  });
});

describe("$ inside instruction operands is the instruction's own address", () => {
  // `$` must mean the address of the instruction it appears in, on every CPU — not the
  // address after the opcode bytes. `JR $` is the canonical spin-here idiom.
  const cases: Array<[string, string, string, number[]]> = [
    ["Z80 JR $", "z80-zilog", "  JR $\n", [0x18, 0xfe]],
    ["Z80 JP $", "z80-zilog", "  JP $\n", [0xc3, 0x00, 0x00]],
    ["Z80 LD HL,$", "z80-zilog", "  LD HL,$\n", [0x21, 0x00, 0x00]],
    ["Z80 LD IX,$ (prefixed opcode)", "z80-zilog", "  LD IX,$\n", [0xdd, 0x21, 0x00, 0x00]],
    ["Z80 JR $+2 (skip to next instruction)", "z80-zilog", "  JR $+2\n  NOP\n", [0x18, 0x00, 0x00]],
    ["Z80 $ after a preceding instruction", "z80-zilog", "  NOP\n  JP $\n", [0x00, 0xc3, 0x01, 0x00]],
    ["8080 JMP $", "i8080-intel", "  JMP $\n", [0xc3, 0x00, 0x00]],
    ["6502 JMP $ at 0300h", "m6502-standard", "  ORG $0300\n  JMP $\n", [0x4c, 0x00, 0x03]],
    ["6502 BNE $ at 0300h", "m6502-standard", "  ORG $0300\n  BNE $\n", [0xd0, 0xfe]],
    ["6800 JMP $ at 0300h (big-endian)", "m6800-motorola", "  ORG $0300\n  JMP $\n", [0x7e, 0x03, 0x00]],
  ];

  it.each(cases)("%s", (_name, variant, src, bytes) => {
    const result = assemble(src, variant as Parameters<typeof assemble>[1]);
    expect(result.errors.filter((e) => e.severity === "error")).toEqual([]);
    expect(Array.from(result.binary)).toEqual(bytes);
  });

  it("still resolves $ at the directive's own address", () => {
    const result = assemble("  NOP\n  .DB $\n", "z80-zilog");
    expect(Array.from(result.binary)).toEqual([0x00, 0x01]);
  });
});

describe("prefix-less directive profiles", () => {
  // Seven of thirteen syntax profiles use directivePrefix: "". For those, the parser
  // reached parseDirectiveInner without consuming the directive name, so the name was
  // folded into the first argument: ORG became a no-op and DEFB emitted its own name.
  it("honours ORG in i8080-intel", () => {
    const r = assemble("    ORG 2000H\n    NOP\n", "i8080-intel");
    expect(r.errors.filter((e) => e.severity === "error")).toEqual([]);
    expect(r.origin).toBe(0x2000);
    expect([...r.binary]).toEqual([0x00]);
  });

  it("honours ORG in m6800-motorola", () => {
    const r = assemble("    ORG $0100\n    NOP\n", "m6800-motorola");
    expect(r.origin).toBe(0x0100);
    expect([...r.binary]).toEqual([0x01]);
  });

  it("emits DB text rather than the directive's own name", () => {
    const r = assemble("MSG:\n    DB 'Hi',0DH,00H\n", "i8080-intel");
    expect([...r.binary]).toEqual([0x48, 0x69, 0x0d, 0x00]);
  });

  it("keeps the dot-prefixed path working", () => {
    const r = assemble("    .ORG 0x8000\n    NOP\n", "z80-zilog");
    expect(r.origin).toBe(0x8000);
  });
});

describe("Motorola data directives", () => {
  it("assembles FCB", () => {
    const r = assemble("MSG     FCB $48,$45\n", "m6800-motorola");
    expect(r.errors.filter((e) => e.severity === "error")).toEqual([]);
    expect([...r.binary]).toEqual([0x48, 0x45]);
  });

  it("assembles FDB big-endian", () => {
    const r = assemble("TBL     FDB $1234\n", "m6800-motorola");
    expect([...r.binary]).toEqual([0x12, 0x34]);
  });

  it("assembles RMB", () => {
    const r = assemble("BUF     RMB 4\n", "m6800-motorola");
    expect(r.binary.length).toBe(4);
  });

  it("assembles FCC", () => {
    const r = assemble("MSG     FCC 'AB'\n", "m6800-motorola");
    expect([...r.binary]).toEqual([0x41, 0x42]);
  });
});

describe("directive errors are reported", () => {
  // codegen never passed a line number to resolveExpression, and every error push was
  // guarded on `line !== undefined` — so every directive-argument failure was silent and
  // the assembler reported success.
  it("reports an undefined symbol in an ORG", () => {
    const r = assemble("    ORG NOPE\n", "i8080-intel");
    expect(r.success).toBe(false);
    expect(r.errors.some((e) => /NOPE/.test(e.message))).toBe(true);
  });

  it("reports an unknown directive instead of emitting nothing", () => {
    const r = assemble("    .WIBBLE 1\n", "z80-zilog");
    expect(r.errors.some((e) => /WIBBLE/i.test(e.message))).toBe(true);
  });

  it("reports a missing argument", () => {
    const r = assemble("    .ORG\n", "z80-zilog");
    expect(r.errors.some((e) => /ORG/.test(e.message))).toBe(true);
  });

  it("emits a one-character string literal as its character", () => {
    // The old heuristic required length > 1, so `DB "A"` fell through to expression
    // resolution and emitted 0x00.
    const r = assemble('    .DB "A"\n', "z80-zilog");
    expect([...r.binary]).toEqual([0x41]);
  });

  it("emits a hyphenated string literal verbatim", () => {
    // The old heuristic saw the hyphen and treated the text as subtraction.
    const r = assemble('    .DB "A-B"\n', "z80-zilog");
    expect([...r.binary]).toEqual([0x41, 0x2d, 0x42]);
  });
});

describe("expressions in instruction operands", () => {
  // parseOperand consumed exactly one syntactic unit, so an operand containing an
  // operator split into several and failed lookup. Only directive arguments were ever
  // joined — which is why the expression evaluator worked in `.DB 1<<3` but nowhere else.
  it("evaluates addition", () => {
    const r = assemble("  LD A,5+3\n", "z80-zilog");
    expect(r.errors.filter((e) => e.severity === "error")).toEqual([]);
    expect([...r.binary]).toEqual([0x3e, 0x08]);
  });

  it("evaluates a right shift", () => {
    const r = assemble("SCREEN: .EQ 0x3C00\n  LD H,SCREEN >> 8\n", "z80-zilog");
    expect([...r.binary]).toEqual([0x26, 0x3c]);
  });

  it("evaluates subtraction against a symbol", () => {
    const r = assemble("WIDTH: .EQ 64\n  CP WIDTH-1\n", "z80-zilog");
    expect([...r.binary]).toEqual([0xfe, 0x3f]);
  });

  it("evaluates a symbolic immediate expression", () => {
    const r = assemble("BUF: .EQU 0x0300\n  LD A,BUF+1\n", "z80-zilog");
    expect([...r.binary]).toEqual([0x3e, 0x01]);
  });

  it("accepts a character literal operand", () => {
    const r = assemble("  LD (HL),'*'\n", "z80-zilog");
    expect([...r.binary]).toEqual([0x36, 0x2a]);
  });

  it("accepts a negative immediate", () => {
    const r = assemble("  LD C,-1\n", "z80-zilog");
    expect([...r.binary]).toEqual([0x0e, 0xff]);
  });

  it("treats a line-start identifier before a directive as a label", () => {
    // z80-zilog requires colons for labels, but no mnemonic is ever followed by a
    // directive, so `SCREEN  .EQ ...` is unambiguous. The shipped TRS-80 examples
    // use this EDTASM-style form.
    const r = assemble("SCREEN  .EQ 0x3C00\n  LD H,SCREEN >> 8\n", "z80-zilog");
    expect(r.errors.filter((e) => e.severity === "error")).toEqual([]);
    expect([...r.binary]).toEqual([0x26, 0x3c]);
  });

  it("leaves indirect and indexed operands alone", () => {
    // These contain operators but must not be scanned as arithmetic.
    expect([...assemble("  LD A,(HL)\n", "z80-zilog").binary]).toEqual([0x7e]);
    expect([...assemble("  LD A,(IX+5)\n", "z80-zilog").binary]).toEqual([0xdd, 0x7e, 0x05]);
    expect([...assemble("  LDA ($10),Y\n", "m6502-standard").binary]).toEqual([0xb1, 0x10]);
  });
});

describe("`* = expr` sets the origin", () => {
  it("under DASM", () => {
    const r = assemble("* = $0300\n JMP $\n", "m6502-dasm");
    expect(r.errors.filter((e) => e.severity === "error")).toEqual([]);
    expect(r.origin).toBe(0x300);
    expect(r.binary).toEqual(new Uint8Array([0x4c, 0x00, 0x03]));
  });

  it("is a comment under Merlin, which sets the origin with ORG", () => {
    const r = assemble("* = $0300\n ORG $0300\n JMP $\n", "m6502-merlin");
    expect(r.errors.filter((e) => e.severity === "error")).toEqual([]);
    expect(r.origin).toBe(0x300);
    expect(r.binary).toEqual(new Uint8Array([0x4c, 0x00, 0x03]));
  });
});

describe("expression arithmetic at the operand boundary", () => {
  // Verified, not changed: the evaluator works in 32-bit signed arithmetic like ca65,
  // sjasm and DASM, and every result below is the right low word of the true value.
  it.each([
    [".DW -1 >> 1", [0xff, 0xff]],
    [".DW (-256) >> 8", [0xff, 0xff]],
    [".DW 0xFFFF >> 1", [0xff, 0x7f]],
    [".DW 0x10000 * 0x10000", [0x00, 0x00]],
    [".DW (0xFFFF * 0xFFFF) & 0xFFFF", [0x01, 0x00]],
    [".DW 1 << 15", [0x00, 0x80]],
    [".DW 0x8000 >> 15", [0x01, 0x00]],
  ])("%s", (src, bytes) => {
    const r = assemble(`${src}\n`, "z80-zilog");
    expect(r.errors.filter((e) => e.severity === "error")).toEqual([]);
    expect([...r.binary]).toEqual(bytes);
  });
});

describe("malformed numbers are errors, not prefixes", () => {
  it("rejects 1F instead of assembling it as 1", () => {
    const r = assemble("  LD A,1F\n", "z80-zilog");
    expect(r.success).toBe(false);
    expect(r.errors.some((e) => e.severity === "error" && /1F/.test(e.message))).toBe(true);
  });
});

/*
 * `SECTION`, `GLOBAL` and `EXTERN` are in the parser's directive list and in
 * the editor's suggestions, and every one of them was answered "<dir> is not
 * supported". Source written for an assembler with a linker would not build
 * until each was taken out.
 */
describe("GLOBAL and EXTERN", () => {
  it("are accepted, and change nothing: one assembly makes every name global", () => {
    const plain = assemble("  .ORG 4000H\nFOO:  LD A,1\n  RET\n", "z80-zilog");
    const result = assemble("  .GLOBAL FOO\n  .EXTERN BAR, BAZ\n  .ORG 4000H\nFOO:  LD A,1\n  RET\n", "z80-zilog");

    expect(result.errors).toEqual([]);
    expect(result.success).toBe(true);
    expect([...result.binary]).toEqual([...plain.binary]);
    expect(result.origin).toBe(0x4000);
    expect(result.symbols.get("FOO")).toBe(0x4000);
  });

  it("do not define a name: one that is declared and never defined is still unknown where it is used", () => {
    const result = assemble("  .EXTERN ELSEWHERE\n  JP ELSEWHERE\n", "z80-zilog");

    expect(result.success).toBe(false);
    expect(result.errors.map((e) => e.message).join("\n")).toMatch(/ELSEWHERE/);
  });

  it.each(["GLOBAL", "EXTERN"])("%s wants a name", (directive) => {
    const result = assemble(`  .${directive}\n  NOP\n`, "z80-zilog");

    expect(result.errors.map((e) => e.message)).toEqual([`${directive} expects 1 argument`]);
  });

  it("are accepted in every syntax that has them in its list", () => {
    expect(assemble("        GLOBAL START\nSTART   CLRB\n", "m6800-motorola").errors).toEqual([]);
    expect(assemble("    GLOBAL START\nSTART:\n    NOP\n", "i8080-intel").errors).toEqual([]);
  });
});

describe("SECTION", () => {
  it("gives each section its own place: code at its origin, data at its own", () => {
    const result = assemble(
      ["  .SECTION code", "  .ORG 4000H", "START: LD A,(VALUE)", "  RET", "  .SECTION data", "  .ORG 5000H", "VALUE: .DB 42", ""].join("\n"),
      "z80-zilog",
    );

    expect(result.errors).toEqual([]);
    expect(result.symbols.get("START")).toBe(0x4000);
    expect(result.symbols.get("VALUE")).toBe(0x5000);
    expect(result.segments!.map((segment) => [segment.address, [...segment.bytes]])).toEqual([
      [0x4000, [0x3a, 0x00, 0x50, 0xc9]],
      [0x5000, [42]],
    ]);
  });

  it("goes on where a section left off when the section is named again", () => {
    const result = assemble(
      [
        "  .SECTION code",
        "  .ORG 4000H",
        "START: LD A,1",
        "  .SECTION data",
        "  .ORG 5000H",
        "ONE: .DB 1",
        "  .SECTION code",
        "AGAIN: RET",
        "  .SECTION data",
        "TWO: .DB 2",
        "",
      ].join("\n"),
      "z80-zilog",
    );

    expect(result.errors).toEqual([]);
    // Each name is where its section had got to, not where the one before it stopped.
    expect(Object.fromEntries(result.symbols)).toMatchObject({ START: 0x4000, ONE: 0x5000, AGAIN: 0x4002, TWO: 0x5001 });
    expect(result.segments!.map((segment) => [segment.address, [...segment.bytes]])).toEqual([
      [0x4000, [0x3e, 0x01]],
      [0x5000, [1]],
      [0x4002, [0xc9]],
      [0x5001, [2]],
    ]);
  });

  it("starts a section where the program has got to, until it is given an origin", () => {
    const result = assemble(["  .ORG 4000H", "  NOP", "  .SECTION more", "HERE: NOP", ""].join("\n"), "z80-zilog");

    expect(result.errors).toEqual([]);
    expect(result.symbols.get("HERE")).toBe(0x4001);
    // One run of bytes: nothing moved.
    expect(result.segments!.map((segment) => [segment.address, [...segment.bytes]])).toEqual([[0x4000, [0x00, 0x00]]]);
  });

  it("names its sections without regard to case, and takes a name in quotes", () => {
    const result = assemble(['  .SECTION "Code"', "  .ORG 4000H", "  NOP", "  .SECTION data", "  .ORG 5000H", "  NOP", "  .SECTION CODE", "BACK: NOP", ""].join("\n"), "z80-zilog");

    expect(result.errors).toEqual([]);
    expect(result.symbols.get("BACK")).toBe(0x4001);
  });

  it("resolves a forward reference across sections", () => {
    const result = assemble(["  .SECTION code", "  .ORG 4000H", "  JP LATER", "  .SECTION data", "  .ORG 5000H", "  .DB 0", "  .SECTION code", "LATER: RET", ""].join("\n"), "z80-zilog");

    expect(result.errors).toEqual([]);
    expect([...result.segments![0]!.bytes]).toEqual([0xc3, 0x03, 0x40]);
  });

  it("wants a name", () => {
    const result = assemble("  .SECTION\n  NOP\n", "z80-zilog");

    expect(result.errors.map((e) => e.message)).toEqual(["SECTION expects 1 argument"]);
  });
});

describe("directives the assembler does not know", () => {
  it("names an unknown directive rather than ignoring it", () => {
    const result = assemble("  .NOTADIRECTIVE\n", "z80-zilog");

    expect(result.success).toBe(false);
    expect(result.errors.map((e) => e.message).join("\n")).toMatch(/NOTADIRECTIVE/i);
  });

  it("still assembles the instruction after a rejected directive is removed", () => {
    // The guard above must be about the directive, not about the file.
    const result = assemble("  NOP\n", "z80-zilog");
    expect(result.success).toBe(true);
  });
});

describe("an equate written without a colon", () => {
  /** Each syntax, with an instruction that loads the constant 10 and the bytes that makes. */
  const LOADS: [variant: SyntaxVariant, load: string, bytes: number[]][] = [
    ["z80-zilog", "LD A,COUNT", [0x3e, 0x0a]],
    ["z80-modern", "LD A,COUNT", [0x3e, 0x0a]],
    ["z80-edtasm", "LD A,COUNT", [0x3e, 0x0a]],
    ["z80-tdl", "LD A,COUNT", [0x3e, 0x0a]],
    ["z80-sjasm", "LD A,COUNT", [0x3e, 0x0a]],
    ["z80-tasm", "LD A,COUNT", [0x3e, 0x0a]],
    ["i8080-intel", "MVI A,COUNT", [0x3e, 0x0a]],
    ["i8085-intel", "MVI A,COUNT", [0x3e, 0x0a]],
    ["m6502-standard", "LDA #COUNT", [0xa9, 0x0a]],
    ["m6502-ca65", "LDA #COUNT", [0xa9, 0x0a]],
    ["m6502-dasm", "LDA #COUNT", [0xa9, 0x0a]],
    ["m6502-merlin", "LDA #COUNT", [0xa9, 0x0a]],
    ["m6800-motorola", "LDAA #COUNT", [0x86, 0x0a]],
    ["m6800-as", "LDAA #COUNT", [0x86, 0x0a]],
  ];
  const built = (source: string, variant: SyntaxVariant) => {
    const result = assemble(source, variant);
    return { errors: result.errors.map((error) => error.message), bytes: [...result.binary], count: result.symbols.get("COUNT") };
  };

  // `COUNT EQU 10` is how every one of these assemblers' manuals writes it. In
  // a syntax whose labels need a colon the name was taken for an instruction:
  // "Unknown instruction or invalid operands: COUNT EQU,10". That is the
  // default syntax of the Intel and TRS-80 machines.
  it.each(LOADS)("%s: NAME EQU value", (variant, load, bytes) => {
    expect(built(`COUNT EQU 10\n  ${load}\n`, variant)).toEqual({ errors: [], bytes, count: 10 });
  });

  it.each(LOADS)("%s: the same, indented", (variant, load, bytes) => {
    expect(built(`  COUNT EQU 10\n  ${load}\n`, variant)).toEqual({ errors: [], bytes, count: 10 });
  });

  it.each(LOADS)("%s: NAME = value", (variant, load, bytes) => {
    expect(built(`COUNT = 10\n  ${load}\n`, variant)).toEqual({ errors: [], bytes, count: 10 });
  });

  it("takes the value as it does after a colon: an expression, a name defined later", () => {
    expect(built("COUNT EQU LAST-1\nLAST EQU 11\n  LD A,COUNT\n", "z80-zilog")).toEqual({ errors: [], bytes: [0x3e, 0x0a], count: 10 });
    expect(built("COUNT = BASE+2\nBASE = 8\n  LDA #COUNT\n", "m6502-dasm")).toEqual({ errors: [], bytes: [0xa9, 0x0a], count: 10 });
  });

  it("reads the screen addresses the shipped machines' sources use", () => {
    expect([...assemble("SCREEN EQU 3C00H\n  LD HL,SCREEN\n", "z80-zilog").binary]).toEqual([0x21, 0x00, 0x3c]);
    expect([...assemble("SCREEN = $0400\n  LDA SCREEN\n", "m6502-dasm").binary]).toEqual([0xad, 0x00, 0x04]);
    expect([...assemble("SCREEN = $0400\n  LDA SCREEN\n", "m6502-ca65").binary]).toEqual([0xad, 0x00, 0x04]);
  });

  it("still takes an instruction whose operand is a label called EQ for an instruction", () => {
    // Nothing follows the EQ: an equate has a value.
    expect(built("EQ: NOP\n  JR EQ\n  JR EQ ; again\n", "z80-zilog")).toEqual({ errors: [], bytes: [0x00, 0x18, 0xfd, 0x18, 0xfb], count: undefined });
  });
});

describe("a directive's arguments", () => {
  const built = (source: string, variant: SyntaxVariant = "z80-zilog") => {
    const result = assemble(source, variant);
    return { success: result.success, origin: result.origin, bytes: [...result.binary], errors: result.errors.filter((error) => error.severity === "error").map((error) => error.message) };
  };

  describe("a number that is not one", () => {
    // A lone argument was read with Number(), which takes an exponent: 8E00,
    // an address with its H forgotten, is 8 times ten to the nought.
    it("is an error that names it, where ORG 8E00 put the program at 8", () => {
      const result = built("  ORG 8E00\n  NOP\n");

      expect(result.success).toBe(false);
      expect(result.errors).toEqual([expect.stringContaining("8E00")]);
    });

    it("is an error for a byte too, where DB 1E3 was a thousand", () => {
      const result = built("  DB 1E3\n");

      expect(result.success).toBe(false);
      expect(result.errors).toEqual([expect.stringContaining("1E3")]);
    });

    it("is still a number with its H on, or in any of the forms a number takes", () => {
      expect(built("  ORG 8E00H\n  DB 1EH,0x1E,30,00011110B\n")).toEqual({ success: true, origin: 0x8e00, bytes: [0x1e, 0x1e, 0x1e, 0x1e], errors: [] });
    });
  });

  describe("two values with nothing between them", () => {
    // The tokens of an argument were joined with nothing between: DEFB 10 20
    // was the one number 1020, cut to FCH.
    it.each([
      ["DEFB 10 20", "10 20"],
      ["DB 1 2 3", "1 2"],
      ["DW 1000H 2", "1000H 2"],
      ["DB 10H 20H", "10H 20H"],
      ["DB COUNT 2", "COUNT 2"],
      ["DB 2*(3+4) 5", ") 5"],
      ["DB 1,2 3", "2 3"],
    ])("are an error for %s, which names them", (line, pair) => {
      const result = built(`COUNT: EQU 1\n  ${line}\n`);

      expect(result.success).toBe(false);
      expect(result.errors).toEqual([`These have nothing between them: ${pair}. Separate two values with a comma, or join them with an operator.`]);
    });

    it("are still one expression with an operator between them, spaces or no", () => {
      expect(built("  DB 10 + 20, 2 * (3 + 4), -1, 10+20\n")).toEqual({ success: true, origin: 0, bytes: [30, 14, 0xff, 30], errors: [] });
    });

    it("are told from the star that is the address, in the syntaxes that write it so", () => {
      // Two bytes in, a star is 0202H. At 0204H, star minus star is nothing and twice star is 0408H.
      expect(built("  ORG $0200\n  FDB 1\n  FDB *\n  FDB *-*, 2**\n", "m6800-motorola").bytes).toEqual([0, 1, 0x02, 0x02, 0, 0, 0x04, 0x08]);
    });
  });

  describe("a character in an expression", () => {
    it("is its code: the last letter of a message with its top bit set", () => {
      // "O"+80H was two bytes, 4FH and 80H.
      expect(built('  DEFM "HELL","O"+80H\n').bytes).toEqual([0x48, 0x45, 0x4c, 0x4c, 0xcf]);
      expect(built("  DB 'A'+1, 80H+'A', 'A'\n").bytes).toEqual([0x42, 0xc1, 0x41]);
    });

    it("is still a string when it stands alone, or has more than one character", () => {
      expect(built('  DB "A", "AB", "A-B"\n').bytes).toEqual([0x41, 0x41, 0x42, 0x41, 0x2d, 0x42]);
    });
  });
});

describe("how much a directive may reserve", () => {
  // A reserve is one byte of output for each byte of it, made on the page's
  // own thread: `DS 1000000000` hung the tab and then ran out of memory. No
  // machine here has more than 64 KB to reserve.
  const errorsOf = (source: string, variant: SyntaxVariant = "z80-zilog") => {
    const result = assemble(source, variant);
    return { success: result.success, bytes: result.binary.length, errors: result.errors.filter((error) => error.severity === "error").map((error) => error.message) };
  };

  it.each([
    ["DS 70000", "z80-zilog", "DS"],
    ["DEFS 65537", "z80-zilog", "DEFS"],
    ["RMB 70000", "m6800-motorola", "RMB"],
  ] as const)("refuses %s, which is more than an address reaches", (line, variant, directive) => {
    expect(errorsOf(`  ${line}\n  NOP\n`, variant)).toEqual({
      success: false,
      bytes: 1,
      errors: [expect.stringMatching(new RegExp(`^${directive} reserves 65536 bytes at most.*${line.split(" ")[1]}`))],
    });
  });

  it.each([
    ["DS 1000000000", "z80-zilog"],
    ["RMB 1<<30", "m6800-motorola"],
    ["DS 1000000000,0FFH", "z80-zilog"],
  ] as const)("refuses %s at once, where it used to hang", (line, variant) => {
    const started = Date.now();

    const result = errorsOf(`  ${line}\n`, variant);

    expect(result.success).toBe(false);
    expect(result.errors).toEqual([expect.stringContaining("reserves 65536 bytes at most")]);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("refuses an ALIGN no address is a multiple of", () => {
    expect(errorsOf("  NOP\n  ALIGN 0x40000000\n")).toEqual({ success: false, bytes: 1, errors: ["ALIGN takes 65536 at most, which is all a 16-bit address reaches: 1073741824 is too much."] });
    // At an address that is a multiple of anything, too: it reserved nothing and said nothing.
    expect(errorsOf("  ALIGN 0x40000\n").errors).toEqual(["ALIGN takes 65536 at most, which is all a 16-bit address reaches: 262144 is too much."]);
  });

  it("refuses a reserve that runs past the top of memory", () => {
    expect(errorsOf("  ORG 0FFF0H\n  DS 100\n  NOP\n")).toEqual({ success: false, bytes: 1, errors: ["DS of 100 bytes at FFF0H runs past FFFFH, the last address there is."] });
  });

  it("still reserves up to the top of memory, and the whole of it", () => {
    expect(errorsOf("  ORG 0FFF0H\n  DS 16\n")).toEqual({ success: true, bytes: 16, errors: [] });
    expect(errorsOf("  DS 65536\n")).toEqual({ success: true, bytes: 0x10000, errors: [] });
    expect(errorsOf("  NOP\n  ALIGN 256\n  NOP\n")).toEqual({ success: true, bytes: 257, errors: [] });
  });
});
