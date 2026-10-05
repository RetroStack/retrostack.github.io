import { characterRows, parseCharacterRows } from "@/tools/character-editor/lib/glyphText";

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
