/**
 * A macro call: its label, its arguments, and the comments beside them.
 *
 * - A call's label was dropped with the call: `START: PUSHALL` left START
 *   undefined, and where a label needs no colon `LOOP PUSHALL` was not taken
 *   for a call at all.
 * - A comment on a call was part of its last argument, and a comment on the
 *   MACRO line was part of its last parameter's name, which then never
 *   matched. A bracket in one threw, and left the Assemble button dead.
 * - Arguments were cut at every comma, one in quotes or in brackets too.
 * - An argument that was not given was a "0".
 */
import { preprocess } from "@/tools/ide/lib/core/assembler/preprocessor";
import { assemble } from "@/tools/ide/lib/assembler-service";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

function built(lines: string[], variant: SyntaxVariant = "z80-zilog") {
  const result = assemble(lines.join("\n"), variant);
  return { bytes: [...result.binary], errors: result.errors.filter((error) => error.severity === "error").map((error) => `${error.line}: ${error.message}`) };
}

const PUSHALL = ["PUSHALL MACRO", "  PUSH AF", "  PUSH BC", "  ENDM"];

describe("a call with a label", () => {
  it("keeps the label, at the address the expansion starts", () => {
    expect(built([...PUSHALL, "  NOP", "START: PUSHALL", "  JP START"])).toEqual({ bytes: [0x00, 0xf5, 0xc5, 0xc3, 0x01, 0x00], errors: [] });
  });

  it("is not confused by a label that has the macro's name in it", () => {
    // The arguments were looked for after the first "PUSHALL" on the line: `2: PUSHALL` was one.
    expect(built([...PUSHALL, "PUSHALL2: PUSHALL", "  JP PUSHALL2"])).toEqual({ bytes: [0xf5, 0xc5, 0xc3, 0x00, 0x00], errors: [] });
  });

  it("is a call where a label needs no colon, from the first column", () => {
    expect(built([...PUSHALL, "  NOP", "LOOP PUSHALL", "  JP LOOP"], "z80-edtasm")).toEqual({ bytes: [0x00, 0xf5, 0xc5, 0xc3, 0x01, 0x00], errors: [] });
    expect(built(["SAVE MACRO", "  PSHA", "  ENDM", "LOOP SAVE", "  BRA LOOP"], "m6800-motorola")).toEqual({ bytes: [0x36, 0x20, 0xfd], errors: [] });
  });

  it("is not one where a label needs its colon: the first word is the instruction", () => {
    // DELAY is a macro and a subroutine's name. `CALL DELAY` is a call of the subroutine.
    const result = built(["WAIT MACRO", "  NOP", "  ENDM", "CALL WAIT", "WAIT: RET"]);

    expect(result).toEqual({ bytes: [0xcd, 0x03, 0x00, 0xc9], errors: [] });
  });

  it("reports the label's line and the expansion's at the line of the call", () => {
    const expanded = preprocess([...PUSHALL, "START: PUSHALL"].join("\n"), {});
    const lines = expanded.source.split("\n");

    expect(lines.slice(0, 2)).toEqual(["START:", "; --- MACRO PUSHALL ---"]);
    expect(lines.map((_, index) => expanded.lineMap[index + 1])).toEqual(lines.map(() => 5));
  });
});

describe("a comment beside a macro", () => {
  const PRINTAT = (header: string) => [header, "  LD B,COL+1", "  LD C,ROW", "  ENDM"];
  const AT_5_10 = [0x06, 11, 0x0e, 5];

  it("is no part of the call's last argument", () => {
    // `LD B,COL+1` became `LD B,10 ; top+1`, and assembled as LD B,10.
    expect(built([...PRINTAT("PRINTAT MACRO ROW,COL"), "  PRINTAT 5,10 ; top"])).toEqual({ bytes: AT_5_10, errors: [] });
  });

  it("is no part of the last parameter's name", () => {
    expect(built([...PRINTAT("PRINTAT MACRO ROW,COL ; where the cursor goes"), "  PRINTAT 5,10"])).toEqual({ bytes: AT_5_10, errors: [] });
  });

  it("may hold a bracket, which used to throw", () => {
    expect(built([...PRINTAT("PRINTAT MACRO ROW,COL ; (row, column"), "  PRINTAT 5,10 ; (top"])).toEqual({ bytes: AT_5_10, errors: [] });
  });

  it("is not opened by a semicolon inside quotes", () => {
    expect(built(["TEXT MACRO S,END", "  DEFM S", "  DEFB END", "  ENDM", '  TEXT "A;B",0 ; a string'])).toEqual({ bytes: [0x41, 0x3b, 0x42, 0x00], errors: [] });
  });
});

describe("a call's arguments", () => {
  it("are cut at the commas between them, not at one in quotes", () => {
    expect(built(["TEXT MACRO S,END", "  DEFM S", "  DEFB END", "  ENDM", '  TEXT "A,B",0'])).toEqual({ bytes: [0x41, 0x2c, 0x42, 0x00], errors: [] });
  });

  it("are not cut at a comma in brackets", () => {
    expect(built(["LOADI MACRO ADDR,REST", "  LDA ADDR", "  .BYTE REST", "  .ENDM", "  LOADI ($20,X),7"], "m6502-ca65").errors).toEqual([]);
    expect(built(["LOADI MACRO ADDR,REST", "  LDA ADDR", "  .BYTE REST", "  ENDM", "  LOADI ($20,X),7"], "m6502-standard")).toEqual({ bytes: [0xa1, 0x20, 0x07], errors: [] });
  });

  it.each([
    ["  PRINTAT 5", "6: PRINTAT takes 2 arguments (ROW, COL). This call has 1."],
    ["  PRINTAT 1,2,3", "6: PRINTAT takes 2 arguments (ROW, COL). This call has 3."],
    ["  PRINTAT", "6: PRINTAT takes 2 arguments (ROW, COL). This call has none."],
    ["  PUSHONE 4", "6: PUSHONE takes no arguments. This call has 1."],
  ])("are an error when there are not as many as the macro takes: %s", (call, error) => {
    // One not given was a "0": `PRINTAT 5` put the cursor in column 1 of row 5 without a word.
    const source = ["PRINTAT MACRO ROW,COL", "  LD B,COL+1", "  ENDM", "PUSHONE MACRO", "  ENDM", call, "  NOP"];

    expect(built(source)).toEqual({ bytes: [], errors: [error] });
  });

  it("is one argument for a macro of one, whatever it holds", () => {
    expect(built(["LOAD MACRO VALUE", "  LD A,VALUE", "  ENDM", "  LOAD 2*(3+4)"])).toEqual({ bytes: [0x3e, 14], errors: [] });
  });
});

describe("a macro's parameters", () => {
  it("are names: anything else is said, and nothing is thrown", () => {
    const result = built(["BAD MACRO A+B,(C", "  NOP", "  ENDM", "  NOP"]);

    expect(result.errors).toEqual(['1: BAD MACRO: "A+B" cannot be the name of a parameter. A name is letters, digits and underscores.', '1: BAD MACRO: "(C" cannot be the name of a parameter. A name is letters, digits and underscores.']);
  });
});
