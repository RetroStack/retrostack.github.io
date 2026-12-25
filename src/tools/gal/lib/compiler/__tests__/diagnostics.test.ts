import { compile } from "@/tools/gal/lib/compiler/compile";
import { tokenize } from "@/tools/gal/lib/compiler/lexer";
import { parse, Parser } from "@/tools/gal/lib/compiler/parser";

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

/*
 * The stock text of an error could not say which pin, how many or where the
 * other one is: "Unknown pin name", "Too many product terms for this output".
 * And an error about an equation as a whole was put at column 1 of its line,
 * wherever the equation began.
 */
describe("an error that names what it is about", () => {
  const first = (source: string) => {
    const result = compile(source);
    if (result.success) throw new Error("the design compiled");
    return result.errors[0];
  };

  it("names the pin an equation uses and no row declares, on either side of the =", () => {
    expect(first(design(PINS, "Y = NOPE"))).toEqual({
      code: 11,
      message: 'Unknown pin name "NOPE"; declare it in the pin rows',
      line: 7,
      column: 5,
      length: 4,
    });
    expect(first(design(PINS, "NOPE = A"))).toMatchObject({ code: 11, message: 'Unknown pin name "NOPE"; declare it in the pin rows', column: 1, length: 4 });
  });

  it("names a pin name given twice and the pin that has it, over the whole of the second", () => {
    const twice: [string, string] = ["A  B  C  D  E  F  G  H  A  GND", PINS[1]];

    expect(first(design(twice, "Y = B"))).toEqual({
      code: 9,
      message: 'Pin name "A" is defined twice; pin 1 already has it',
      line: 4,
      column: 25,
      length: 1,
    });
  });

  it("names the pin that cannot be an output, where the equation starts", () => {
    expect(first(design(PINS, "  A = B"))).toEqual({ code: 15, message: "A (pin 1) cannot be used as output", line: 7, column: 3, length: 1 });
  });

  it("says where an output was already defined", () => {
    expect(first(design(PINS, "Y = A", "  Y = B"))).toEqual({
      code: 16,
      message: "Y is defined as an output twice; it is already defined on line 7",
      line: 8,
      column: 3,
      length: 1,
    });
  });

  it("counts the product terms an output has against what its pin allows, and says in which mode", () => {
    // Nine terms on pin 19 of a GAL16V8 in its simple mode, which has eight rows for each output.
    expect(first(design(PINS, "Y = A + B + C + D + E + F + G + H + I"))).toEqual({
      code: 30,
      message: "Y has 9 product terms; pin 19 allows 8 in mode 1",
      line: 7,
      column: 1,
      length: 1,
    });
    // A tristate output gives one of its rows to the enable: seven are left, in mode 2.
    expect(first(design(PINS, "Y.T = A + B + C + D + E + F + G + H"))).toMatchObject({
      code: 30,
      message: "Y has 8 product terms; pin 19 allows 7 in mode 2",
    });
  });

  it("leaves the mode out for a chip that has none", () => {
    const pins: [string, string] = ["CLK A  B  C  D  E  F  G  H  I  J  GND", "K  NC NC NC NC NC NC NC NC NC Y  VCC"];
    const source = ["GAL22V10", "Diag", "", ...pins, "", "Y = A + B + C + D + E + F + G + H + I", "", "DESCRIPTION", ""].join("\n");

    // Pin 23 of a GAL22V10 has eight rows.
    expect(first(source)).toMatchObject({ code: 30, message: "Y has 9 product terms; pin 23 allows 8" });
  });

  it("puts every error about an equation where the equation starts, not at column 1", () => {
    // An enable before its output, an enable given twice and a control with two terms, each indented by four.
    expect(refused(design(PINS, "    Y.E = A"))).toEqual([[17, 7, 5]]);
    expect(refused(design(PINS, "Y.T = A", "Y.E = B", "    Y.E = C"))).toEqual([[22, 9, 5]]);
    expect(refused(design(PINS, "Y.T = C", "    Y.E = A + B"))).toEqual([[29, 8, 5]]);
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

  /*
   * The loop over the equations caught whatever an equation threw and went on
   * to the next line. A fault inside one (a TypeError, not a refusal) left the
   * design short of that equation with no error to say so: the compile came
   * back clean, for a different design.
   */
  describe("inside an equation", () => {
    const bug = new TypeError("Cannot read properties of undefined (reading 'pin')");
    const parser = Parser.prototype as unknown as { parseEquation(galType: string): unknown };
    const reading = parser.parseEquation;
    let logged: jest.SpyInstance;

    /** Make the parser fault on reading its `nth` equation, as a bug in it would. */
    function faultOn(nth: number) {
      let read = 0;
      parser.parseEquation = function (this: Parser, galType: string) {
        read += 1;
        if (read === nth) throw bug;
        return reading.call(this, galType);
      };
    }

    beforeEach(() => {
      logged = jest.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => {
      parser.parseEquation = reading;
      logged.mockRestore();
    });

    it("is reported as a fault and logged, where the equation was dropped and the compile came back clean", () => {
      faultOn(1);

      const { ir, errors } = parse(tokenize(design(PINS, "Y = A")).tokens);

      expect(ir).toBeNull();
      expect(errors.map((error) => error.code)).toEqual([50]);
      expect(errors[0].message).toBe("Internal compiler error: Cannot read properties of undefined (reading 'pin')");
      expect(logged).toHaveBeenCalledWith("[gal] the parser failed:", bug);
    });

    it("is reported beside an error the source earned, since it is not that error", () => {
      // The first equation is refused for its unknown pin; the fault is in reading the second.
      faultOn(2);

      const { errors } = parse(tokenize(design(PINS, "Y = NOPE", "Y = A")).tokens);

      expect(errors.map((error) => error.code)).toEqual([11, 50]);
    });

    it("leaves a refusal the parser made itself to be recovered from, as before", () => {
      const { errors } = parse(tokenize(design(PINS, "Y = NOPE", "Y = ALSO")).tokens);

      // Both lines are read and refused: the first refusal does not end the parse.
      expect(errors.map((error) => [error.code, error.line])).toEqual([
        [11, 7],
        [11, 8],
      ]);
      expect(logged).not.toHaveBeenCalled();
    });
  });
});
