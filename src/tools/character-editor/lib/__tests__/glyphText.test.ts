import { allCharacterLines, characterRows, parseCharacterRows, textLines, textRows, glyphPage } from "@/tools/character-editor/lib/glyphText";
import type { Character } from "@/tools/character-editor/lib/types";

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

describe("glyphPage", () => {
  const lit = { pixels: [[true]] };
  const dark = { pixels: [[false]] };
  const characters = [lit, dark, lit, lit, dark];

  it("gives a run of characters as text, each with its place in the set", () => {
    expect(glyphPage(characters, 1, 3)).toEqual([
      { index: 1, rows: ["."] },
      { index: 2, rows: ["#"] },
      { index: 3, rows: ["#"] },
    ]);
  });

  it("stops at the end of the set", () => {
    expect(glyphPage(characters, 3, 16)).toEqual([
      { index: 3, rows: ["#"] },
      { index: 4, rows: ["."] },
    ]);
  });

  it("is empty past the end, and for no characters asked", () => {
    expect(glyphPage(characters, 5, 16)).toEqual([]);
    expect(glyphPage(characters, 0, 0)).toEqual([]);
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

/*
 * The preview's All Characters was made as text, one code to a character,
 * and read back as text: code 10 is a line break. Character 10 was never
 * drawn, and the first line broke in two after ten characters.
 */
describe("allCharacterLines", () => {
  const set = (count: number): Character[] => Array.from({ length: count }, (_, index) => ({ pixels: [[index % 2 === 0]] }));

  it("gives every character in its order, sixteen to a line, the tenth among them", () => {
    const characters = set(40);

    const lines = allCharacterLines(characters);

    expect(lines.map((line) => line.length)).toEqual([16, 16, 8]);
    expect(lines.flat()).toEqual(characters);
    expect(lines[0]![10]).toBe(characters[10]);
  });

  it("gives no line for a set of none", () => {
    expect(allCharacterLines([])).toEqual([]);
  });
});

