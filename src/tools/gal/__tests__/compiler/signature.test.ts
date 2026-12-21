import { compile } from "@/tools/gal/lib/compiler/index";
import { formatError } from "@/tools/gal/lib/compiler/errors";
import { tokenize } from "@/tools/gal/lib/compiler/lexer";

/**
 * Line 2 of a source file is the signature: up to eight characters of free
 * text that the chip stores. It is not code. It used to be read as code all
 * the same, so a signature that happened not to be a legal pin name failed
 * the whole compile with an error about pin names, and one with a space or a
 * semicolon in it was stored as something else.
 */

/** A small design with `line2` as its signature line. */
const design = (line2: string, typeLine = "GAL16V8") =>
  [typeLine, line2, "", "B  C   D   E   F  G  H  I  J  GND", "K  NC  NC  NC  Z  Y  X  W  A  VCC", "", " W = A * B * C", "", "DESCRIPTION", ""].join("\n");

/** The signature a design is burned with, read back from its sixty-four bits. */
function burned(source: string): string {
  const result = compile(source);
  if (!result.success) throw new Error(result.errors.map(formatError).join("\n"));
  const bytes = Array.from({ length: 8 }, (_, i) => parseInt(result.jedec.signature.slice(i * 8, i * 8 + 8).join(""), 2));
  return String.fromCharCode(...bytes.filter((byte) => byte !== 0));
}

describe("the signature line", () => {
  it.each([
    ["Counter16", "Counter1", "longer than a pin name may be: the first eight characters are kept"],
    ["4-bit", "4-bit", "with a character no equation may hold"],
    ["My Chip", "My Chip", "with a space, which is part of it"],
    ["A;B", "A;B", "with a semicolon, which starts a comment anywhere else"],
    ["Rev.T", "Rev.T", "that reads like a pin with a suffix"],
    ["GAL22V10", "GAL22V10", "that is the name of another chip"],
    ["/OE * 2", "/OE * 2", "that reads like an equation's right side"],
    ["Bsp.1", "Bsp.1", "as the bundled examples write theirs"],
  ])("%s is burned as %s (%s)", (line2, signature) => {
    expect(burned(design(line2))).toBe(signature);
  });

  it("may be left empty", () => {
    expect(burned(design(""))).toBe("");
    expect(burned(design("   "))).toBe("");
  });

  it("is taken without the space around it, as it always was", () => {
    expect(burned(design("  Sig\t "))).toBe("Sig");
    expect(burned(design("Sig\r").replace(/\n/g, "\r\n"))).toBe("Sig");
  });

  it("leaves no trailing space behind when the eighth character is one", () => {
    expect(burned(design("Counter by ten"))).toBe("Counter");
  });

  it("keeps only printable ASCII, a byte for each of the chip's eight", () => {
    expect(burned(design("Zähler Ω1"))).toBe("Zhler1");
  });

  it("does not hide a DESCRIPTION that follows it: the word on line 2 is a signature, not the keyword", () => {
    // As code, DESCRIPTION on line 2 swallowed the rest of the file.
    const result = compile(design("DESCRIPT"));
    expect(result.success).toBe(true);
    expect(burned(design("DESCRIPTION"))).toBe("DESCRIPT");
  });

  it("does not change what follows a comment on the type line", () => {
    expect(burned(design("Sig", "GAL16V8 ; an eight-output part"))).toBe("Sig");
  });
});

describe("tokenize - the signature", () => {
  it("is one token holding the line as written, after the type's own line", () => {
    const { tokens, errors } = tokenize("GAL16V8\nMy Chip; v2\nA B\n");

    expect(errors).toEqual([]);
    expect(tokens.map((token) => [token.type, token.value])).toEqual([
      ["GAL_TYPE", "GAL16V8"],
      ["NEWLINE", "\n"],
      ["SIGNATURE", "My Chip; v2"],
      ["NEWLINE", "\n"],
      ["IDENTIFIER", "A"],
      ["IDENTIFIER", "B"],
      ["NEWLINE", "\n"],
      ["EOF", ""],
    ]);
    expect(tokens[2]).toMatchObject({ line: 2, column: 1 });
  });

  it("is only the line after a type that opens the file: a type's name further down is not followed by one", () => {
    const types = tokenize("A B\nGAL16V8\nC D\n").tokens.map((token) => token.type);

    expect(types).not.toContain("SIGNATURE");
  });

  it("is absent when the file ends with its first line", () => {
    expect(tokenize("GAL16V8").tokens.map((token) => token.type)).toEqual(["GAL_TYPE", "EOF"]);
  });
});
