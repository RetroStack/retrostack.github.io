/** @jest-environment node */
import { compileNewstroke, mmToMilScaled, parseGlyphLibrary, pyRound, removeDuplicatePoints } from "../newstrokeCompiler";

describe("numeric helpers", () => {
  it("rounds half to even like Python", () => {
    expect([0.5, 1.5, 2.5, -1.5, 2.4, 2.6].map(pyRound)).toEqual([0, 2, 2, -2, 2, 3]);
  });

  it("converts library millimetres to the 50-mil glyph grid with floor division", () => {
    expect(mmToMilScaled(1.27)).toBe(1);
    expect(mmToMilScaled(2.54)).toBe(2);
    expect(mmToMilScaled(12.7)).toBe(10);
    expect(mmToMilScaled(-1.27)).toBe(-1);
    expect(mmToMilScaled(-12.7)).toBe(-10);
  });
});

describe("removeDuplicatePoints", () => {
  it("joins a stroke that restarts where the previous one ended", () => {
    expect(removeDuplicatePoints("R[RQ RRQSQ")).toBe("R[RQSQ");
  });

  it("drops the last aligned repeated point once", () => {
    expect(removeDuplicatePoints("ABABCDCD")).toBe("ABABCD");
    expect(removeDuplicatePoints("ABCD")).toBe("ABCD");
  });
});

const LIBRARY = `(kicad_symbol_lib
  (symbol "DEL" (symbol "DEL_0_1"
    (polyline (pts (xy 0 0) (xy 1.27 0)))
    (pin passive line (at -1.27 0 0) (length 0) (name "~"))
    (pin passive line (at 2.54 0 180) (length 0) (name "~"))))
  (symbol "0" (symbol "0_0_1"))
  (symbol "BAR__U+0021" (symbol "BAR_0_1"
    (polyline (pts (xy 0 0) (xy 0 12.7)))
    (pin passive line (at -2.54 0 0) (length 0) (name "~"))
    (pin passive line (at 2.54 0 0) (length 0) (name "~"))
    (pin passive line (at 0 12.7 0) (length 0) (name "TOP"))))
  (symbol "DOT" (symbol "DOT_0_1"
    (polyline (pts (xy 0 0) (xy 1.27 0)))
    (pin passive line (at 0 0 0) (length 0) (name "BASE")))))`;

describe("compileNewstroke", () => {
  const glyphs = parseGlyphLibrary(LIBRARY);

  it("strips readable suffixes from glyph names and reads anchors", () => {
    expect([...glyphs.keys()]).toEqual(["DEL", "0", "BAR", "DOT"]);
  });

  it("encodes metrics, strokes, mirroring, skipped codes and anchored accents", () => {
    const charlist = [
      "startchar 32",
      "font test",
      "// comment line",
      "+ BAR",
      "+ !BAR",
      "skipcodes 1 0",
      "+ BAR DOT TOP=BASE # accent on top",
      "+ BAR",
      "+| BAR",
      "",
    ].join("\n");
    expect(compileNewstroke(glyphs, charlist).glyphs).toEqual(["PTR[RQ", "PTR[RQ", "QTR[S[", "PTR[RQSQ", "PXR[RQ RV[VQ"]);
  });

  it("drops the last character of a line without '#' exactly like fontconv.py", () => {
    // "+ BARX" loses its final "X" (no newline at end of file), naming the BAR glyph.
    expect(compileNewstroke(glyphs, "startchar 32\n+ BARX").glyphs).toEqual(["PTR[RQ"]);
  });

  it("reports missing glyph names and renders them with the DEL glyph", () => {
    const compiled = compileNewstroke(glyphs, "startchar 32\n+ NOPE\n");
    expect(compiled.missing).toEqual(["NOPE"]);
    expect(compiled.glyphs).toEqual(["QTR[S["]);
  });

  it("stops at the end codepoint", () => {
    expect(compileNewstroke(glyphs, "startchar 32\n+ BAR\n+ BAR\n+ BAR\n", 0x20, 0x22).glyphs).toHaveLength(2);
  });
});
