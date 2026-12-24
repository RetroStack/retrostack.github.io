import { tokenize } from "@/tools/gal/lib/compiler/lexer";
import type { Token, TokenType } from "@/tools/gal/lib/compiler/types";

/**
 * The lexer is reached only through compile() everywhere else, so a fault in
 * it - a dropped negation, a column off by one - surfaces as a parser error
 * pointing at the wrong place, or as a golden-file byte diff. These tests hit
 * it directly.
 *
 * Unlike the parser, the lexer consumes at least one character on every scan,
 * so it cannot loop; these run in-process rather than through
 * helpers/compile-in-child.ts.
 */

/** Token types and values, with NEWLINE and EOF dropped for readability. */
function shapeOf(source: string): Array<[TokenType, string]> {
  const { tokens } = tokenize(source);
  return tokens
    .filter((t) => t.type !== "NEWLINE" && t.type !== "EOF")
    .map((t) => [t.type, t.value] as [TokenType, string]);
}

function typesOf(source: string): TokenType[] {
  return tokenize(source).tokens.map((t) => t.type);
}

function codesOf(source: string): number[] {
  return tokenize(source).errors.map((e) => e.code);
}

function find(source: string, value: string): Token | undefined {
  return tokenize(source).tokens.find((t) => t.value === value);
}

describe("tokenize - structure", () => {
  it("always terminates the stream with EOF, even for empty source", () => {
    expect(typesOf("")).toEqual(["EOF"]);
    expect(typesOf("   \t  ")).toEqual(["EOF"]);
  });

  it("produces no errors for empty source", () => {
    expect(tokenize("").errors).toEqual([]);
  });

  it("tokenizes the documented example one token per unit", () => {
    expect(shapeOf("Y = A * B")).toEqual([
      ["IDENTIFIER", "Y"],
      ["EQUALS", "="],
      ["IDENTIFIER", "A"],
      ["AND", "*"],
      ["IDENTIFIER", "B"],
    ]);
  });

  it("keeps newlines as tokens, because line structure carries meaning", () => {
    expect(typesOf("A\nB")).toEqual(["IDENTIFIER", "NEWLINE", "IDENTIFIER", "EOF"]);
  });

  it("does not emit a token for spaces or tabs between units", () => {
    expect(shapeOf("A \t  B")).toEqual([
      ["IDENTIFIER", "A"],
      ["IDENTIFIER", "B"],
    ]);
  });
});

describe("tokenize - line endings", () => {
  it("normalizes CRLF to a single newline token", () => {
    expect(typesOf("A\r\nB")).toEqual(["IDENTIFIER", "NEWLINE", "IDENTIFIER", "EOF"]);
  });

  it("normalizes a lone CR to a newline token", () => {
    expect(typesOf("A\rB")).toEqual(["IDENTIFIER", "NEWLINE", "IDENTIFIER", "EOF"]);
  });

  it("keeps line numbers correct across CRLF, so errors point at the right line", () => {
    // Without normalization a CRLF would advance the line counter twice.
    expect(find("A\r\nB", "B")?.line).toBe(2);
  });
});

describe("tokenize - operators", () => {
  it("accepts both spellings of AND", () => {
    expect(shapeOf("A * B & C")).toEqual([
      ["IDENTIFIER", "A"],
      ["AND", "*"],
      ["IDENTIFIER", "B"],
      ["AND", "&"],
      ["IDENTIFIER", "C"],
    ]);
  });

  it("accepts both spellings of OR", () => {
    expect(shapeOf("A + B # C")).toEqual([
      ["IDENTIFIER", "A"],
      ["OR", "+"],
      ["IDENTIFIER", "B"],
      ["OR", "#"],
      ["IDENTIFIER", "C"],
    ]);
  });
});

describe("tokenize - negation", () => {
  it.each([
    ["/", "/A"],
    ["!", "!A"],
  ])("folds %s before a name into the identifier itself", (_prefix, source) => {
    expect(shapeOf(source)).toEqual([["IDENTIFIER", "/A"]]);
  });

  it("normalizes ! to / in the identifier value, so the parser sees one spelling", () => {
    expect(shapeOf("!Q0")).toEqual([["IDENTIFIER", "/Q0"]]);
  });

  it("emits a bare NOT when no name follows", () => {
    expect(shapeOf("/ ")).toEqual([["NOT", "/"]]);
    expect(shapeOf("/1")).toEqual([
      ["NOT", "/"],
      ["IDENTIFIER", "1"],
    ]);
  });

  it("anchors a negated identifier at the slash, not at the name", () => {
    const token = find("  /Data", "/Data");
    expect(token?.column).toBe(3);
  });
});

describe("tokenize - keywords", () => {
  it.each(["GAL16V8", "GAL20V8", "GAL22V10", "GAL20RA10"])("recognizes %s as a GAL type", (type) => {
    expect(shapeOf(type)).toEqual([["GAL_TYPE", type]]);
  });

  it("upper-cases a lower-case GAL type, so the parser matches on one form", () => {
    expect(shapeOf("gal16v8")).toEqual([["GAL_TYPE", "GAL16V8"]]);
  });

  it.each([
    ["NC", "NC"],
    ["GND", "GND"],
    ["VCC", "VCC"],
    ["AR", "AR"],
    ["SP", "SP"],
  ])("recognizes %s as its own token type", (word, type) => {
    expect(typesOf(word)[0]).toBe(type);
  });

  it("recognizes keywords case-insensitively", () => {
    expect(typesOf("gnd")[0]).toBe("GND");
    expect(typesOf("Vcc")[0]).toBe("VCC");
  });

  it("keeps the negation on NC, which is a legal pin spelling", () => {
    expect(shapeOf("/NC")).toEqual([["NC", "/NC"]]);
  });

  it("does not treat a name merely starting with a keyword as that keyword", () => {
    expect(typesOf("NCOUNT")[0]).toBe("IDENTIFIER");
    expect(typesOf("ARM")[0]).toBe("IDENTIFIER");
  });
});

describe("tokenize - suffixes", () => {
  it.each(["T", "R", "E", "CLK", "ARST", "APRST"])("accepts the .%s suffix", (suffix) => {
    expect(shapeOf(`Q0.${suffix}`)).toEqual([
      ["IDENTIFIER", "Q0"],
      ["SUFFIX", suffix],
    ]);
  });

  it("upper-cases a lower-case suffix", () => {
    expect(shapeOf("Q0.clk")).toEqual([
      ["IDENTIFIER", "Q0"],
      ["SUFFIX", "CLK"],
    ]);
  });

  it("reports an unknown suffix and still emits a DOT, so parsing continues", () => {
    const { tokens, errors } = tokenize("Q0.XYZ");
    expect(errors.map((e) => e.code)).toEqual([13]);
    // A DOT rather than nothing: the parser needs a token to resynchronize on.
    expect(tokens.map((t) => t.type)).toEqual(["IDENTIFIER", "DOT", "EOF"]);
  });

  it("spans the dot and the suffix when reporting an unknown suffix", () => {
    const [error] = tokenize("Q0.XYZ").errors;
    expect(error.length).toBe(4);
  });

  it("emits a bare DOT with no error when nothing follows the dot", () => {
    const { tokens, errors } = tokenize("Q0.");
    expect(errors).toEqual([]);
    expect(tokens.map((t) => t.type)).toEqual(["IDENTIFIER", "DOT", "EOF"]);
  });
});

describe("tokenize - comments", () => {
  it("drops everything after a semicolon", () => {
    expect(shapeOf("A ; this is B * C")).toEqual([["IDENTIFIER", "A"]]);
  });

  it("stops the comment at the newline, not at the end of the file", () => {
    expect(shapeOf("A ; note\nB")).toEqual([
      ["IDENTIFIER", "A"],
      ["IDENTIFIER", "B"],
    ]);
  });

  it("keeps the newline that ends a comment", () => {
    expect(typesOf("A ; note\nB")).toEqual(["IDENTIFIER", "NEWLINE", "IDENTIFIER", "EOF"]);
  });

  it("tolerates a comment with no trailing newline", () => {
    expect(typesOf("A ; note")).toEqual(["IDENTIFIER", "EOF"]);
  });
});

describe("tokenize - DESCRIPTION", () => {
  it("stops scanning at DESCRIPTION, because the rest of the file is free text", () => {
    const { tokens, errors } = tokenize("A\nDESCRIPTION:\n@#$%^ anything at all\n");
    expect(tokens.map((t) => t.type)).toEqual(["IDENTIFIER", "NEWLINE", "DESCRIPTION", "EOF"]);
    // Free text is not source: it must not produce unexpected-character errors.
    expect(errors).toEqual([]);
  });

  it("recognizes DESCRIPTION case-insensitively", () => {
    expect(typesOf("description\nZZZ")).toEqual(["DESCRIPTION", "EOF"]);
  });

  it("preserves the keyword as written, so the source can be echoed back", () => {
    expect(find("Description", "Description")?.type).toBe("DESCRIPTION");
  });
});

describe("tokenize - errors", () => {
  it("rejects a pin name longer than eight characters", () => {
    expect(codesOf("ABCDEFGHI")).toEqual([4]);
    expect(codesOf("ABCDEFGH")).toEqual([]);
  });

  it("still emits the over-long identifier, so the parser can carry on", () => {
    expect(shapeOf("ABCDEFGHI")).toEqual([["IDENTIFIER", "ABCDEFGHI"]]);
  });

  it("reports the whole name as the span of an over-long-name error", () => {
    const [error] = tokenize("ABCDEFGHI").errors;
    expect(error.length).toBe(9);
  });

  it.each([
    ["/GND", 25],
    ["!VCC", 25],
  ])("rejects %s, which cannot be negated", (source, code) => {
    expect(codesOf(source)).toEqual([code]);
  });

  it.each([
    ["/AR", "AR"],
    ["!SP", "SP"],
  ])("passes %s on with its negation, for the parser to judge: only it knows whether the chip has an AR and an SP", (source, type) => {
    // On a GAL22V10 a negated AR is error 32; on a GAL16V8 /AR is a pin like any other.
    expect(codesOf(source)).toEqual([]);
    expect(shapeOf(source)).toEqual([[type, `/${type}`]]);
  });

  it("emits the token anyway when a supply or control pin is negated", () => {
    // The error is reported, but scanning continues so later lines still parse.
    expect(typesOf("/GND")).toEqual(["GND", "EOF"]);
  });

  it("reports an unexpected printable character", () => {
    expect(codesOf("A @ B")).toEqual([5]);
  });

  it("names the offending character in the message", () => {
    expect(tokenize("A @ B").errors[0].message).toContain("'@'");
  });

  it("ignores non-printable characters silently rather than erroring", () => {
    // Stray control bytes in a pasted file should not bury the real errors.
    const withControlByte = `A${String.fromCharCode(1)}B`;
    expect(tokenize(withControlByte).errors).toEqual([]);
  });

  it("does not stop at the first error", () => {
    expect(codesOf("@ $ ABCDEFGHI")).toEqual([5, 5, 4]);
  });
});

describe("tokenize - positions", () => {
  it("numbers lines from one and columns from one", () => {
    const first = tokenize("Y = A").tokens[0];
    expect([first.line, first.column]).toEqual([1, 1]);
  });

  it("gives each token of the documented example its stated column", () => {
    const columns = tokenize("Y = A * B")
      .tokens.filter((t) => t.type !== "EOF")
      .map((t) => t.column);
    expect(columns).toEqual([1, 3, 5, 7, 9]);
  });

  it("restarts the column count on a new line", () => {
    expect(find("XX\nB", "B")).toMatchObject({ line: 2, column: 1 });
  });

  it("counts a tab as one column, matching the editor's own tab handling", () => {
    expect(find("A\tB", "B")?.column).toBe(3);
  });

  it("points an error at the character that caused it", () => {
    const [error] = tokenize("A = @").errors;
    expect([error.line, error.column]).toEqual([1, 5]);
  });

  it("keeps positions correct on the line after a comment", () => {
    expect(find("A ; a long comment here\nB", "B")).toMatchObject({ line: 2, column: 1 });
  });
});
