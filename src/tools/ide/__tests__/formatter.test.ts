/**
 * Format Document, which every assembly language in the editor offers.
 *
 * It lines the label, mnemonic, operands and comment of each line up in
 * columns. It also changed programs: it cut a line at every run of spaces and
 * joined the pieces with one, so a string lost its own spaces; it padded a
 * field up to its column and added nothing when the text was already past it,
 * so a long label ran into its instruction; and it took every quote for the
 * start or end of a string, so the one in AF' swallowed the rest of the line.
 *
 * What it must never do is change what a program assembles to: the last block
 * formats every example the machines ship with and compares the bytes.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { formatAssembly } from "@/tools/ide/lib/core/assembler/formatter";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

/** What a source assembles to, and what the assembler said of it. */
const built = (source: string, syntax: SyntaxVariant) => {
  const result = assemble(source, syntax);
  return { bytes: [...result.binary], origin: result.origin, errors: result.errors.map((error) => error.message) };
};

/** That formatting leaves a program the same program, and one that assembles. */
function expectSameProgram(source: string, syntax: SyntaxVariant) {
  const before = built(source, syntax);
  expect(before.errors).toEqual([]);
  expect(built(formatAssembly(source), syntax)).toEqual(before);
}

describe("the columns", () => {
  it("puts the label at 0, the mnemonic at 8, the operands at 16 and the comment at 40", () => {
    expect(formatAssembly("start: ld a,1 ; one\n ret")).toBe(["start:  ld      a,1                     ; one", "        ret"].join("\n"));
  });

  it("leaves blank lines and whole-line comments as they are", () => {
    expect(formatAssembly("; a title\n\n* and a Motorola one\n   ; indented")).toBe("; a title\n\n* and a Motorola one\n; indented");
  });

  it("upper-cases the mnemonic alone when asked to", () => {
    expect(formatAssembly("start: ld a,b ; copy", { uppercase: true })).toBe("start:  LD      a,b                     ; copy");
  });

  it("gives the same text when run again", () => {
    const once = formatAssembly('LOOP:   DEFM "A  B" ; text\nPRINT_LOOP_X: CALL X\n  EX AF,AF\' ; swap');
    expect(formatAssembly(once)).toBe(once);
  });
});

describe("a field that is already past its column", () => {
  it("keeps a space between a long label and its instruction", () => {
    // An eight-character label ends where the mnemonic begins: MAINLOOPLDA.
    expect(formatAssembly("MAINLOOP LDA #0")).toBe("MAINLOOP LDA    #0");
    expect(formatAssembly("PRINT_LOOP_X: CALL X")).toBe("PRINT_LOOP_X: CALL X");
    expectSameProgram("MAINLOOP LDA #0\n JMP MAINLOOP\n", "m6502-dasm");
    expectSameProgram("PRINT_LOOP_X: CALL X\nX: RET\n", "z80-zilog");
  });

  it("keeps a space between long operands and the comment", () => {
    expect(formatAssembly(' DEFM "a line as long as the comment column" ; note')).toBe('        DEFM    "a line as long as the comment column" ; note');
  });
});

describe("a string", () => {
  it("keeps its own spaces", () => {
    // Two spaces in a string became one, and the program two bytes shorter.
    expect(formatAssembly('  DEFM "A  B   C"')).toBe('        DEFM    "A  B   C"');
    expectSameProgram('  DEFM "A  B   C"\n', "z80-zilog");
  });

  it("is not cut where it holds a semicolon, or the other kind of quote", () => {
    expect(formatAssembly("  DEFM \"it's; fine\" ; note")).toBe("        DEFM    \"it's; fine\"            ; note");
    expect(formatAssembly("  LD A,';' ; a semicolon")).toBe("        LD      A,';'                   ; a semicolon");
    expectSameProgram("  DEFM \"it's; fine\" ; note\n  LD A,';' ; a semicolon\n", "z80-zilog");
  });

  it("is kept whole when the line starts with its directive", () => {
    // At column 0 the directive is taken for a label, and the string for the mnemonic.
    expect(formatAssembly('DEFM "A  B"')).toBe('DEFM    "A  B"');
    expectSameProgram('DEFM "A  B"\n', "z80-zilog");
  });
});

describe("a quote that is not a string's", () => {
  it("is part of AF', so the comment after it is still a comment", () => {
    expect(formatAssembly("  EX AF,AF' ; swap them")).toBe("        EX      AF,AF'                  ; swap them");
    expectSameProgram("  EX AF,AF' ; swap them\n  EX AF,AF'\n", "z80-zilog");
  });

  it("leaves the rest of the line as written when it cannot tell", () => {
    // AF' and then a quote in the comment: that may be a string, so nothing after the operands is moved.
    expect(formatAssembly("  EX AF,AF' ; it's swapped")).toBe("        EX      AF,AF' ; it's swapped");
    // A Motorola character is one quote and no second.
    expect(formatAssembly("  LDAA #'A ; the letter")).toBe("        LDAA    #'A ; the letter");
  });
});

describe("every example the machines ship with", () => {
  const MACHINES_DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
  const examples = readdirSync(MACHINES_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .flatMap((file) => {
      const config = JSON.parse(readFileSync(path.join(MACHINES_DIR, file), "utf8")) as MachineConfig;
      return (config.examples ?? []).map((example) => ({
        name: `${config.id}: ${example.title}`,
        source: Array.isArray(example.source) ? example.source.join("\n") : example.source,
        syntax: config.defaultSyntax,
      }));
    });

  it("has examples to format", () => {
    expect(examples.length).toBeGreaterThan(10);
  });

  it.each(examples)("$name assembles to the same bytes after formatting, and again after formatting twice", ({ source, syntax }) => {
    const before = built(source, syntax);
    const once = formatAssembly(source);

    expect(built(once, syntax)).toEqual(before);
    expect(formatAssembly(once)).toBe(once);
  });
});
