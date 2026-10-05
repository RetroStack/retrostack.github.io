import { characterRows, parseCharacterRows, textLines, textRows } from "@/tools/character-editor/lib/glyphText";

describe("glyph text", () => {
  const glyph = { pixels: [[true, false], [false, true]] };

  it("writes a glyph as rows of # and .", () => {
    expect(characterRows(glyph)).toEqual(["#.", ".#"]);
  });

  it("reads rows back, accepting the usual marks for lit and dark", () => {
    expect(parseCharacterRows(["#.", ".#"], 2, 2)).toEqual(glyph);
    expect(parseCharacterRows(["X-", "_1"], 2, 2)).toEqual(glyph);
  });

  it("says when the rows do not fit the character", () => {
    expect(parseCharacterRows(["#."], 2, 2)).toBe("A character has 2 rows; 1 were given.");
    expect(parseCharacterRows(["#..", ".#"], 2, 2)).toBe("Row 1 has 3 pixels; a character is 2 wide.");
    expect(parseCharacterRows(["#?", ".#"], 2, 2)).toBe('Row 1 has "?"; use # for a lit pixel and . for a dark one.');
  });
});

describe("text set in the font", () => {
  // Character 65 is "A"; everything else is blank, and character 0 a dot.
  const characters = Array.from({ length: 128 }, (_, code) => ({ pixels: [[code === 65, code === 0], [code === 65, false]] }));

  it("finds each character by its code, and draws a code past the set's end as character 0", () => {
    const [line] = textLines(characters, "A\u00e9");
    expect(line).toEqual([characters[65], characters[0]]);
  });

  it("draws each line of text as rows of the font's height", () => {
    expect(textRows(characters, { width: 2, height: 2 }, "AA\nB")).toEqual(["#.#.", "#.#.", "..", ".."]);
  });
});
