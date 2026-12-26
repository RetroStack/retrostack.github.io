/**
 * Where the preprocessor's errors land, and what they say.
 *
 * It works on the program after its INCLUDEs are read and its macros
 * expanded, and reported some errors by the line in that text: an ENDIF with
 * no IF, after any macro, was marked on a line the user never wrote. An IF
 * never closed was on line 0, which is no line, and did not say which IF. An
 * error inside an included file was given that file's line number, in the
 * file that included it. And an ELSE with no IF was not mentioned at all.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";
import { preprocess } from "@/tools/ide/lib/core/assembler/preprocessor";

type Options = Parameters<typeof assemble>[2];
const build = (lines: string[], options?: Options) => {
  const result = assemble([...lines, ""].join("\n"), "z80-zilog", options);
  return { bytes: [...result.binary], said: result.errors.map((error) => `${error.severity} ${error.line}: ${error.message}`) };
};

const NOP = 0x00;
const HALT = 0x76;
/** A macro of three lines, called once: the expanded text is longer than what was written. */
const WITH_A_MACRO = ["THRICE MACRO", "  NOP", "  NOP", "  NOP", "  ENDM", "  THRICE"];

describe("an ENDIF with no IF", () => {
  it("is reported on the line it was written on, after a macro", () => {
    // Line 7 as written. It was "error 4", its place once the definition was taken out and the call expanded.
    expect(build([...WITH_A_MACRO, "  ENDIF", "  HALT"]).said).toEqual(["error 7: ENDIF without matching IF"]);
  });

  it("is reported on its line after an INCLUDE too", () => {
    const options: Options = { fileResolver: () => "  NOP\n  NOP\n  NOP\n" };

    expect(build(['  INCLUDE "three.asm"', "  ENDIF"], options).said).toEqual(["error 2: ENDIF without matching IF"]);
  });
});

describe("an IF that is never closed", () => {
  it("is reported on the IF's own line, and says which IF", () => {
    expect(build(["  NOP", "  IF 1", "  HALT"]).said).toEqual(["error 2: IF on line 2 has no ENDIF"]);
  });

  it("names each one, where there are several", () => {
    expect(build(["  IFDEF TURBO", "  NOP", "  IF 1", "  HALT"]).said).toEqual(["error 1: IFDEF on line 1 has no ENDIF", "error 3: IF on line 3 has no ENDIF"]);
  });

  it("gives the line as written, after a macro", () => {
    expect(build([...WITH_A_MACRO, "  IFNDEF TURBO", "  HALT"]).said).toEqual(["error 7: IFNDEF on line 7 has no ENDIF"]);
  });
});

describe("an ELSE that belongs to no IF", () => {
  it("is a warning on its line, and the program is assembled without it", () => {
    expect(build(["  NOP", "  ELSE", "  HALT"])).toEqual({ bytes: [NOP, HALT], said: ["warning 2: ELSE without matching IF; it was ignored."] });
  });

  it("is a warning where an IF already has one, and the first ELSE stands", () => {
    const result = build(["  IF 0", "  NOP", "  ELSE", "  HALT", "  ELSE", "  HALT", "  ENDIF"]);

    expect(result).toEqual({ bytes: [HALT, HALT], said: ["warning 5: The IF on line 1 already has an ELSE; this one was ignored."] });
  });
});

describe("an error inside an included file", () => {
  const files: Record<string, string> = {
    "outer.asm": '  NOP\n  NOP\n  INCLUDE "missing.asm"\n',
    "loop.asm": '  NOP\n  NOP\n  NOP\n  INCLUDE "loop.asm"\n',
  };
  const options: Options = { fileResolver: (name) => files[name] ?? null };

  it("is reported at the INCLUDE the user wrote, and names the file it is in", () => {
    // Line 3 was the INCLUDE's line inside outer.asm; the program has two lines.
    expect(build(["  HALT", '  INCLUDE "outer.asm"'], options).said).toEqual(['error 2: File not found: missing.asm (included from outer.asm)']);
  });

  it("says so of a file that includes itself", () => {
    expect(build(['  INCLUDE "loop.asm"'], options).said).toEqual(["error 1: Circular INCLUDE: loop.asm (included from loop.asm)"]);
  });

  it("still gives a missing file in the program itself its own line, with nothing added", () => {
    expect(build(["  NOP", '  INCLUDE "missing.asm"'], options).said).toEqual(["error 2: File not found: missing.asm"]);
  });

  it("reports INCLUDEs nested too deep at the INCLUDE the user wrote", () => {
    // Eleven files, each including the next: one more than is followed.
    const chain: Options = { fileResolver: (name) => `  INCLUDE "${Number(name.replace(/\D/g, "")) + 1}.asm"\n` };

    expect(build(["  NOP", "  NOP", '  INCLUDE "1.asm"'], chain).said).toEqual(["error 3: INCLUDE nesting too deep (max 10)"]);
  });
});

/*
 * A file included several times is read each time, and ten levels of files
 * are followed. Files that each include the next a few times multiply: a
 * project of a dozen short files, from an archive someone was sent, was a
 * build of millions of lines that never came back. What INCLUDE may bring in
 * is bounded as a whole, not only in depth.
 */
describe("INCLUDEs that multiply", () => {
  it("stop at a thousand files read, with one error", () => {
    // Seven files, each including the next three times: 3,279 files read if nothing stops it.
    let read = 0;
    const tree: Options = {
      fileResolver: (name) => {
        read++;
        const level = Number(name.replace(/\D/g, ""));
        return level === 7 ? "  NOP\n" : `  INCLUDE "${level + 1}.asm"\n`.repeat(3);
      },
    };

    const { said, bytes } = build(["  NOP", '  INCLUDE "1.asm"'], tree);

    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/^error 2: INCLUDE reads more than 1,000 files\. A file included several times is read each time\. \(included from \d\.asm\)$/);
    expect(read).toBe(1000);
    expect(bytes).toEqual([]);
  });

  it("stop at two hundred thousand lines brought in", () => {
    // 500 lines, 500 times over.
    const big: Options = { fileResolver: () => "  NOP\n".repeat(499) + "  NOP" };

    const { said, bytes } = build(Array.from({ length: 500 }, () => '  INCLUDE "big.asm"'), big);

    // Four hundred of them are the two hundred thousand: the next one's first line is over.
    expect(said).toEqual(["error 401: INCLUDE brings in more than 200,000 lines. (included from big.asm)"]);
    expect(bytes).toEqual([]);
  });

  it("stop at four million characters brought in, however few the lines", () => {
    const long: Options = { fileResolver: () => `; ${"a".repeat(1_000_000)}` };

    const { said } = build(Array.from({ length: 5 }, () => '  INCLUDE "long.asm"'), long);

    // Found as the fourth is read, on the line that asked for it.
    expect(said).toEqual(["error 4: INCLUDE brings in more than 4,000,000 characters."]);
  });

  /*
   * The bounds were charged when a line was kept. A line that is read and not
   * kept cost nothing: one that includes its own file, or the body of a macro
   * in a branch that is left out.
   */
  it("count the lines read, kept or not: a file of INCLUDEs of itself, included over and over", () => {
    // 2,000 lines, each an error and nothing kept, 500 times: a million lines read if nothing stops it.
    const files: Record<string, string> = { "self.asm": Array.from({ length: 2000 }, () => '  INCLUDE "self.asm"').join("\n") };

    const { said } = build(Array.from({ length: 500 }, () => '  INCLUDE "self.asm"'), { fileResolver: (name) => files[name] ?? null });

    // Not an error for each of them either: the Problems panel is a list someone reads.
    expect(said).toHaveLength(101);
    expect(said[0]).toBe("error 1: Circular INCLUDE: self.asm (included from self.asm)");
    expect(said[100]).toBe("error 1: INCLUDE has more than 100 errors. The rest are not listed. (included from self.asm)");
  });

  it("count the body of a macro in a branch that is left out", () => {
    // 3,004 lines of which two are kept, 500 times: a million and a half read.
    const dropped = ["  IF 0", "X MACRO", ...Array.from({ length: 3000 }, () => "  NOP"), "  ENDM", "  ENDIF"].join("\n");

    const { said } = build(Array.from({ length: 500 }, () => '  INCLUDE "dropped.asm"'), { fileResolver: () => dropped });

    // Sixty-six of them are 198,264 lines.
    expect(said).toEqual(["error 67: INCLUDE brings in more than 200,000 lines. (included from dropped.asm)"]);
  });

  it("count a file's characters when it is read, before it is split into lines", () => {
    let read = 0;
    const huge: Options = { fileResolver: () => (read++, "\n".repeat(5_000_000)) };

    const { said } = build(['  INCLUDE "huge.asm"', '  INCLUDE "huge.asm"'], huge);

    expect(said).toEqual(["error 1: INCLUDE brings in more than 4,000,000 characters."]);
    expect(read).toBe(1);
  });

  it("leave alone a program that includes one file many times within the bounds", () => {
    const { said, bytes } = build(Array.from({ length: 200 }, () => '  INCLUDE "one.asm"'), { fileResolver: () => "  NOP\n" });

    expect(said).toEqual([]);
    expect(bytes).toHaveLength(200);
  });
});

/*
 * A macro's body is written out once for each call, with the call's
 * arguments in it: a long body called often, or a long argument used often,
 * is a program many times the size of what was written. Nothing bounded it.
 */
describe("macros that multiply", () => {
  const expand = (lines: string[]) => {
    const result = preprocess(lines.join("\n"), {});
    return { said: result.errors.map((error) => `${error.severity} ${error.line}: ${error.message}`), size: result.source.length };
  };

  it("stop at two hundred thousand lines written out", () => {
    // A thousand lines, three hundred times.
    const program = ["BIG MACRO", ...Array.from({ length: 1000 }, () => "  NOP"), "  ENDM", ...Array.from({ length: 300 }, () => "  BIG")];

    const { said, size } = expand(program);

    // Each call writes 1,002 lines with its two markers: the two hundredth crosses, on line 1,202.
    expect(said).toEqual(["error 1202: BIG MACRO: the program's macros write out more than 200,000 lines."]);
    expect(size).toBe(0);
  });

  it("stop at four million characters written out, where an argument is used over and over", () => {
    const program = ["WIDE MACRO P", `  DB ${"P,".repeat(999)}P`, "  ENDM", ...Array.from({ length: 6 }, () => `  WIDE ${"1".repeat(1000)}`)];

    const { said, size } = expand(program);

    // A million characters a call: the fourth crosses, on line 7.
    expect(said).toEqual(["error 7: WIDE MACRO: the program's macros write out more than 4,000,000 characters."]);
    expect(size).toBe(0);
  });

  /*
   * The bound was on what is written. A long line read to write a short one
   * cost nothing, and each parameter was a pass of its own over every line.
   */
  it("count a long line that is read to write a short one", () => {
    // A parameter with a name a thousand characters long, two thousand times in a line: two million read, four thousand written.
    const name = "P".repeat(1000);
    const program = [`SHRINK MACRO ${name}`, `  DB ${Array.from({ length: 2000 }, () => name).join(",")}`, "  ENDM", ...Array.from({ length: 20 }, () => "  SHRINK 1")];

    const { said, size } = expand(program);

    expect(said).toEqual(["error 5: SHRINK MACRO: the program's macros write out more than 4,000,000 characters."]);
    expect(size).toBe(0);
  });

  it("leave alone a macro called often within the bounds", () => {
    const { said } = expand(["TWICE MACRO", "  NOP", "  NOP", "  ENDM", ...Array.from({ length: 2000 }, () => "  TWICE")]);

    expect(said).toEqual([]);
  });
});

/*
 * Each parameter was replaced in turn, in what the ones before it had left:
 * an argument that is another parameter's name was replaced a second time,
 * by that parameter's argument.
 */
describe("a macro's arguments", () => {
  it("are put in once each: one that is another parameter's name is not taken for that parameter", () => {
    // LD B,A. It was LD A,A: A became B, and then every B became A.
    expect(build(["SWAP MACRO A, B", "  LD A,B", "  ENDM", "  SWAP B, A"]).bytes).toEqual([0x47]);
  });

  it("are found whatever the case of the name, and only as whole words", () => {
    // LD A,5 and then LD B,5: the N in "nn" and in a longer name is not the parameter.
    expect(build(["LOAD MACRO N", "  LD A,n", "  LD B,N", "NN: NOP", "  ENDM", "  LOAD 5"]).bytes).toEqual([0x3e, 0x05, 0x06, 0x05, 0x00]);
  });

  it("go to the first of two parameters with one name", () => {
    expect(build(["TWIN MACRO V, V", "  LD A,V", "  ENDM", "  TWIN 1, 2"]).bytes).toEqual([0x3e, 0x01]);
  });
});

describe("a directive the preprocessor left for the assembler", () => {
  it("says what the directive needs, where it said only that it was not resolved", () => {
    // With a label before it, an IF is not the preprocessor's.
    expect(build(["HERE: ENDIF"]).said).toEqual(["error 1: ENDIF must be the first word on its line, with no label before it."]);
    expect(build(["  ENDM"]).said).toEqual(["error 1: ENDM without a MACRO before it."]);
    // Built with nothing to read files from, as a program outside a project is.
    expect(build(['  INCLUDE "lib.asm"']).said).toEqual(["error 1: INCLUDE was not read. It needs a file name in quotes, first on its line, and a project that holds the file."]);
    expect(build(["  IF"]).said).toEqual(["error 1: IF needs a number or a name to test."]);
  });
});
