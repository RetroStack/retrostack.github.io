/**
 * Macros that are not closed, macros that call macros, and the directives
 * written with a dot.
 *
 * - A MACRO with no ENDM took every line after it as its body: the rest of
 *   the file was gone and the program assembled, to less, without a word.
 * - A call inside a macro's body was passed on as an instruction nobody knew.
 * - `.MACRO`, `.ENDM`, `.IF`, `.IFDEF`, `.IFNDEF`, `.ELSE` and `.ENDIF` were
 *   not read, though `.INCLUDE` was. In the syntaxes whose directives take a
 *   dot, that is how they are written.
 */
import { preprocess } from "@/tools/ide/lib/core/assembler/preprocessor";
import { assemble } from "@/tools/ide/lib/assembler-service";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

function built(lines: string[], variant: SyntaxVariant = "z80-zilog") {
  const result = assemble(lines.join("\n"), variant);
  return { bytes: [...result.binary], errors: result.errors.filter((error) => error.severity === "error").map((error) => `${error.line}: ${error.message}`) };
}

describe("a MACRO with no ENDM", () => {
  it("is said, at the line that opens it, and the program does not assemble to what is left", () => {
    const result = built(["  NOP", "SAVE MACRO", "  PUSH AF", "  NOP", "  HALT"]);

    expect(result.errors).toContain("2: SAVE MACRO has no ENDM.");
  });

  it("does not take the lines after it for itself: what is wrong in them is still said", () => {
    const { errors } = preprocess(["SAVE MACRO", "  PUSH AF", "OTHER MACRO", "  NOP", "  ENDM"].join("\n"), {});

    // The first is not closed. The second is, and is a macro of its own.
    expect(errors.map((error) => `${error.line}: ${error.message}`)).toEqual(["1: SAVE MACRO has no ENDM."]);
  });

  it("says nothing of a macro that is closed", () => {
    expect(built(["SAVE MACRO", "  PUSH AF", "  ENDM", "  SAVE"])).toEqual({ bytes: [0xf5], errors: [] });
  });
});

describe("a macro that calls another", () => {
  const PAIR = ["ONE MACRO REG", "  PUSH REG", "  ENDM", "BOTH MACRO", "  ONE AF", "  ONE BC", "  ENDM"];

  it("expands the call inside its body, with that call's own arguments", () => {
    expect(built([...PAIR, "  BOTH"])).toEqual({ bytes: [0xf5, 0xc5], errors: [] });
  });

  it("passes its own argument on to the macro it calls", () => {
    expect(built(["ONE MACRO REG", "  PUSH REG", "  ENDM", "TWICE MACRO R", "  ONE R", "  ONE R", "  ENDM", "  TWICE HL"])).toEqual({ bytes: [0xe5, 0xe5], errors: [] });
  });

  it("finds a macro defined below the one that calls it", () => {
    expect(built(["BOTH MACRO", "  ONE AF", "  ENDM", "ONE MACRO REG", "  PUSH REG", "  ENDM", "  BOTH"])).toEqual({ bytes: [0xf5], errors: [] });
  });

  it("reports what is wrong inside at the line of the call the user wrote", () => {
    const result = built([...PAIR.slice(0, 3), "BAD MACRO", "  ONE", "  ENDM", "  NOP", "  BAD"]);

    // ONE takes an argument, and the call in BAD gives none: said at line 8, where BAD is called.
    expect(result.errors).toEqual(["8: ONE takes 1 argument (REG). This call has none."]);
  });

  it("keeps each expansion's own local labels apart", () => {
    const source = ["WAIT MACRO", ".again:", "  DJNZ .again", "  ENDM", "TWO MACRO", "  WAIT", "  WAIT", "  ENDM", "  TWO"];

    // Two loops, each back to its own start.
    expect(built(source)).toEqual({ bytes: [0x10, 0xfe, 0x10, 0xfe], errors: [] });
  });
});

describe("a macro that calls itself", () => {
  it("is refused by name, not expanded until something gives out", () => {
    const result = built(["LOOP MACRO", "  NOP", "  LOOP", "  ENDM", "  LOOP"]);

    expect(result.errors).toEqual(["5: LOOP MACRO calls itself (LOOP > LOOP)."]);
  });

  it("is refused when it comes back to itself through another", () => {
    const result = built(["A MACRO", "  B", "  ENDM", "B MACRO", "  A", "  ENDM", "  A"]);

    expect(result.errors).toEqual(["7: A MACRO calls itself (A > B > A)."]);
  });

  it("is refused past sixteen deep, with no macro calling itself", () => {
    // M0 calls M1 calls M2 and so on: seventeen macros deep.
    const chain = Array.from({ length: 18 }, (_, n) => [`M${n} MACRO`, n < 17 ? `  M${n + 1}` : "  NOP", "  ENDM"]).flat();
    const result = built([...chain, "  M0"]);

    expect(result.errors).toEqual([`${chain.length + 1}: Macros are nested more than 16 deep at M16.`]);
    // Sixteen deep is taken.
    expect(built([...chain, "  M2"])).toEqual({ bytes: [0x00], errors: [] });
  });
});

describe("directives written with a dot", () => {
  it("define and close a macro", () => {
    expect(built(["SAVE .MACRO", "  PUSH AF", "  .ENDM", "  SAVE"])).toEqual({ bytes: [0xf5], errors: [] });
    expect(built(["  .MACRO SAVE", "  PUSH AF", "  .ENDM", "  SAVE"])).toEqual({ bytes: [0xf5], errors: [] });
  });

  it("assemble one branch of a condition", () => {
    const source = (debug: number) => [`DEBUG EQU ${debug}`, "  .IF DEBUG", "  NOP", "  .ELSE", "  HALT", "  .ENDIF"];

    expect(built(source(1))).toEqual({ bytes: [0x00], errors: [] });
    expect(built(source(0))).toEqual({ bytes: [0x76], errors: [] });
  });

  it("test whether a name is defined", () => {
    expect(built(["FAST EQU 1", "  .IFDEF FAST", "  NOP", "  .ENDIF", "  .IFNDEF FAST", "  HALT", "  .ENDIF"])).toEqual({ bytes: [0x00], errors: [] });
  });

  it("are read in a syntax whose own directives take the dot", () => {
    // ca65 writes every directive with a dot.
    expect(built(["  .if 1", "  nop", "  .else", "  brk", "  .endif"], "m6502-ca65")).toEqual({ bytes: [0xea], errors: [] });
    expect(built(["  .if 0", "  nop", "  .else", "  brk", "  .endif"], "m6502-ca65")).toEqual({ bytes: [0x00], errors: [] });
  });
});
