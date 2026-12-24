/*
 * Why a search pattern cannot be searched for. The dialog said "Invalid
 * pattern format" of every one, from a yes or no, and left the reader to
 * find out what was wrong with it.
 */
import { patternProblem } from "../patternProblem";

describe("patternProblem", () => {
  it("has nothing to say about a pattern that can be searched for", () => {
    expect(patternProblem("hex", "FF 00 AB")).toBeNull();
    expect(patternProblem("hex", "0xFF,0x00")).toBeNull();
    expect(patternProblem("wildcard", "?? 00 ?F")).toBeNull();
    expect(patternProblem("text", "HELLO")).toBeNull();
    // Text is anything at all, hex or not.
    expect(patternProblem("text", "XYZ ??")).toBeNull();
  });

  it("has nothing to say before anything is typed", () => {
    expect(patternProblem("hex", "")).toBeNull();
    expect(patternProblem("text", "")).toBeNull();
  });

  it("asks for something to search for when only spaces are typed", () => {
    expect(patternProblem("text", "   ")).toBe("Enter something to search for.");
    expect(patternProblem("hex", " ")).toBe("Enter something to search for.");
  });

  it("says a hex pattern holds something that is not a hex digit", () => {
    expect(patternProblem("hex", "XYZ")).toBe("Hex takes only the digits 0-9 and A-F.");
    expect(patternProblem("hex", "FF 0G")).toBe("Hex takes only the digits 0-9 and A-F.");
  });

  it("says a hex pattern has half a byte over", () => {
    expect(patternProblem("hex", "FF0")).toBe("Hex needs pairs of digits, such as FF 00 AB.");
    expect(patternProblem("hex", "FF 00A")).toBe("Hex needs pairs of digits, such as FF 00 AB.");
  });

  it("says a wildcard pattern holds something that is neither a hex digit nor a question mark", () => {
    expect(patternProblem("wildcard", "FF ** 00")).toBe("A wildcard pattern takes hex digits and ? only.");
  });

  it("says a wildcard pattern has a byte that is not two characters", () => {
    expect(patternProblem("wildcard", "FF ? 00")).toBe("Each byte needs two characters, such as ?? 00 ?F.");
    expect(patternProblem("wildcard", "FF?")).toBe("Each byte needs two characters, such as ?? 00 ?F.");
  });
});
