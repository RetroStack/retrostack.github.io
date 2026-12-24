import { compile } from "@/tools/gal/lib/compiler/compile";
import { tokenize } from "@/tools/gal/lib/compiler/lexer";
import { parse } from "@/tools/gal/lib/compiler/parser";

/**
 * A slip in the source is to be reported as what it is, where it is. Several
 * of the compiler's messages could not be reached at all, and the slips they
 * were written for were reported as something else: a lone "/" as an unknown
 * pin, a pin glued to the next by a "/" as a missing "=" at the end of the
 * line, and a letter the language does not have was dropped without a word,
 * leaving a different design to compile.
 */

const PINS: [string, string] = ["A  B  C  D  E  F  G  H  I  GND", "J  NC NC NC NC NC NC NC Y  VCC"];
/** A GAL16V8 design: pins on lines 4 and 5, equations from line 7. */
const design = (pins: [string, string], ...equations: string[]) => ["GAL16V8", "Diag", "", ...pins, "", ...equations, "", "DESCRIPTION", ""].join("\n");

/** What a source is refused with: each error's code, line and column. */
function refused(source: string): [number, number, number][] {
  const result = compile(source);
  return result.success ? [] : result.errors.map((error) => [error.code, error.line, error.column]);
}
const messages = (source: string) => {
  const result = compile(source);
  return result.success ? [] : result.errors.map((error) => error.message);
};

describe('a "/" that negates nothing (error 3)', () => {
  it("is reported where a pin is read in an equation", () => {
    expect(refused(design(PINS, "Y = / A"))).toEqual([[3, 7, 5]]);
  });

  it("is reported where an equation's output is read", () => {
    expect(refused(design(PINS, "/ Y = A"))).toEqual([[3, 7, 1]]);
  });

  it("is reported in the pin declarations, once, with the pins after it still in their places", () => {
    // It was "illegal character", then one error for every pin it had pushed along.
    expect(refused(design(["/ A B  C  D  E  F  G  H  I  GND", PINS[1]], "Y = B"))).toEqual([[3, 4, 1]]);
  });
});

describe('a "/" in the middle of a name (error 10)', () => {
  it("is reported in an equation, where it was a missing '=' at the end of the line", () => {
    expect(refused(design(PINS, "Y = A/B"))).toEqual([[10, 7, 6]]);
  });

  it("is reported in the pin declarations, once", () => {
    expect(refused(design(["A/B  C  D  E  F  G  H  I  X  GND", PINS[1]], "Y = C"))).toEqual([[10, 4, 2]]);
  });

  it("is not reported for a negated pin that stands apart", () => {
    expect(compile(design(["A /B  C  D  E  F  G  H  I  GND", PINS[1]], "Y = A * /C"))).toMatchObject({ success: true });
  });
});

describe("two pins with nothing between them (error 49)", () => {
  it("is invalid equation syntax, at the second, where it was a missing '=' at the end of the line", () => {
    expect(refused(design(PINS, "Y = A B"))).toEqual([[49, 7, 7]]);
  });

  it("still lets a second equation follow on the same line, as it always could", () => {
    expect(compile(design(["A  B  C  D  E  F  G  H  I  GND", "J  NC NC NC NC NC NC X  Y  VCC"], "Y = A  X = B"))).toMatchObject({ success: true });
  });

  it("still lets a sum run on over the lines", () => {
    expect(compile(design(PINS, "Y = A * B", "  + C", "  * D"))).toMatchObject({ success: true });
  });
});

describe('a "." with no suffix after it', () => {
  it("says a suffix is expected, where it asked for an '='", () => {
    expect(refused(design(PINS, "Y. = A"))).toEqual([[13, 7, 2]]);
    expect(messages(design(PINS, "Y. = A"))[0]).toMatch(/^Suffix expected after "\."/);
  });
});

describe("a character the language does not have", () => {
  it("is reported, where it was dropped and the rest compiled as some other design", () => {
    // "ÄB" was read as the pin B.
    expect(refused(design(PINS, "Y = ÄB"))).toEqual([[5, 7, 5]]);
    expect(messages(design(PINS, "Y = ÄB"))[0]).toBe("Unexpected character: 'Ä' (U+00C4)");
  });

  it("is reported in a pin's name as well", () => {
    expect(refused(design(["Größe B  C  D  E  F  G  H  I  GND", PINS[1]], "Y = B"))[0]).toEqual([5, 4, 3]);
  });

  it("is not reported for a space of another kind, which is still a space", () => {
    // A no-break space comes with text copied from a web page; a byte-order mark with a saved file.
    expect(compile(`﻿${design(PINS, "Y = A * B")}`)).toMatchObject({ success: true });
  });

  it("is not looked for in the signature, a comment or the description", () => {
    const source = ["GAL16V8", "Zähler", "", ...PINS, "", "Y = A ; größer", "", "DESCRIPTION", "Zähler für …", ""].join("\n");

    expect(compile(source)).toMatchObject({ success: true });
  });
});

describe("a pin named twice (error 9)", () => {
  it("is reported at the second, where it was reported at the pin after it", () => {
    // The second A is the ninth name on line 4, at column 25; GND follows at 28.
    expect(refused(design(["A  B  C  D  E  F  G  H  A  GND", PINS[1]], "Y = B"))).toEqual([[9, 4, 25]]);
  });
});

describe("a control equation with more than one term (error 29)", () => {
  it("is refused as that, where it was refused as having too many terms", () => {
    expect(refused(design(["A  B  C  D  E  F  G  H  I  GND", "J  NC NC NC NC NC NC NC Y  VCC"], "Y.T = C", "Y.E = A + B"))).toEqual([[29, 8, 1]]);
  });
});

describe("a fault in the parser itself (error 50)", () => {
  it("is reported as one, where the page showed a failed compile with no errors under it", () => {
    // No stream the lexer makes is without its EOF; one that is makes the parser read past its end.
    const { ir, errors } = parse(tokenize("GAL16V8\nSig\n").tokens.filter((token) => token.type !== "EOF"));

    expect(ir).toBeNull();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ code: 50, message: expect.stringMatching(/^Internal compiler error: /) });
  });

  it("is not added to an error the parser already gave", () => {
    expect(refused(design(PINS, "Y = NOPE"))).toEqual([[11, 7, 5]]);
  });
});
