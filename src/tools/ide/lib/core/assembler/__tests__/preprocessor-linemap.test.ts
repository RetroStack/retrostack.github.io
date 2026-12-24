/**
 * Line provenance through the preprocessor.
 *
 * INCLUDE adds two marker lines per file, MACRO adds two per expansion and removes the
 * definition entirely, and IF drops dead branches — so every line after the first of these
 * shifts. Diagnostics are raised against the *expanded* text, which means every Monaco
 * marker and every listing row was wrong once a macro was used.
 */
import { preprocess } from "@/tools/ide/lib/core/assembler/preprocessor";
import { assemble } from "@/tools/ide/lib/assembler-service";

describe("preprocessor line map", () => {
  it("is an identity map when nothing expands", () => {
    const src = "  NOP\n  NOP\n  NOP\n";
    const r = preprocess(src, {});
    for (let n = 1; n <= 3; n++) expect(r.lineMap[n]).toBe(n);
  });

  it("maps every expanded macro line back to the invocation site", () => {
    const src = [
      "PUSHALL MACRO", // 1
      "  PUSH AF", //     2
      "  PUSH BC", //     3
      "ENDM", //          4
      "  NOP", //         5
      "  PUSHALL", //     6
      "  HALT", //        7
    ].join("\n");

    const r = preprocess(src, {});
    const lines = r.source.split("\n");

    const halt = lines.findIndex((l) => l.includes("HALT")) + 1;
    expect(r.lineMap[halt]).toBe(7);

    // Every line the expansion contributed reports at line 6, where the user wrote it.
    const pushAf = lines.findIndex((l) => l.includes("PUSH AF")) + 1;
    expect(r.lineMap[pushAf]).toBe(6);
  });

  it("maps lines after a dropped conditional branch correctly", () => {
    const src = [
      "  NOP", //     1
      "  IFDEF FOO", // 2
      "  HALT", //    3
      "  ENDIF", //   4
      "  RET", //     5
    ].join("\n");

    const r = preprocess(src, {}); // FOO undefined → the HALT is dropped
    const lines = r.source.split("\n");
    const ret = lines.findIndex((l) => l.includes("RET")) + 1;
    expect(r.lineMap[ret]).toBe(5);
  });

  it("attributes included content to the INCLUDE directive", () => {
    const src = ['  INCLUDE "lib.asm"', "  HALT"].join("\n");
    const r = preprocess(src, {}, () => "  NOP\n  NOP\n");
    const lines = r.source.split("\n");

    const firstNop = lines.findIndex((l) => l.trim() === "NOP") + 1;
    expect(r.lineMap[firstNop]).toBe(1);

    const halt = lines.findIndex((l) => l.includes("HALT")) + 1;
    expect(r.lineMap[halt]).toBe(2);
  });
});

describe("assembler reports errors at original line numbers", () => {
  it("reports a bad instruction after a macro at the line the user wrote", () => {
    const src = [
      "PUSHALL MACRO", // 1
      "  PUSH AF", //     2
      "  PUSH BC", //     3
      "ENDM", //          4
      "  PUSHALL", //     5
      "  NOTANOP", //     6  <- the error belongs here
    ].join("\n");

    const result = assemble(src, "z80-zilog");
    const errors = result.errors.filter((e) => e.severity === "error");
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].line).toBe(6);
  });

  it("keeps source-map rows aligned with the original source", () => {
    const src = [
      "PUSHALL MACRO", // 1
      "  PUSH AF", //     2
      "ENDM", //          3
      "  PUSHALL", //     4
      "  HALT", //        5
    ].join("\n");

    const result = assemble(src, "z80-zilog");
    // The HALT must be attributed to line 5, not to wherever it landed after expansion.
    expect(result.sourceMap.some((e) => e.line === 5)).toBe(true);
    expect(result.sourceMap.every((e) => e.line <= 5)).toBe(true);
  });
});
