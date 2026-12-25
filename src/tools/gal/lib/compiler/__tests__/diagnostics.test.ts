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
