/** @jest-environment node */
import { markupToPlainText, parseMarkup } from "@/tools/schematics/lib/kicad/common/textMarkup";

describe("parseMarkup", () => {
  it("returns plain text as a single node", () => {
    expect(parseMarkup("CLK")).toEqual([{ kind: "text", text: "CLK" }]);
  });

  it("parses an overbar in the middle of text", () => {
    expect(parseMarkup("Z40-~{M1}-Pad27")).toEqual([
      { kind: "text", text: "Z40-" },
      { kind: "overbar", children: [{ kind: "text", text: "M1" }] },
      { kind: "text", text: "-Pad27" },
    ]);
  });

  it("parses nested subscript and superscript", () => {
    expect(parseMarkup("~{V_{CC}}")).toEqual([
      { kind: "overbar", children: [{ kind: "text", text: "V" }, { kind: "subscript", children: [{ kind: "text", text: "CC" }] }] },
    ]);
    expect(parseMarkup("x^{2}")[1]).toEqual({ kind: "superscript", children: [{ kind: "text", text: "2" }] });
  });

  it("keeps unmatched openers and stray braces as literal text", () => {
    expect(markupToPlainText(parseMarkup("~{open"))).toBe("~{open");
    expect(parseMarkup("a}b")).toEqual([{ kind: "text", text: "a}b" }]);
    expect(parseMarkup("~x")).toEqual([{ kind: "text", text: "~x" }]);
  });

  it("still parses markup that follows an unclosed opener", () => {
    expect(parseMarkup("~{a ^{b}")).toEqual([
      { kind: "text", text: "~{a " },
      { kind: "superscript", children: [{ kind: "text", text: "b" }] },
    ]);
  });

  it("drops empty groups without joining the text around them", () => {
    expect(parseMarkup("A~{}B")).toEqual([
      { kind: "text", text: "A" },
      { kind: "text", text: "B" },
    ]);
    expect(parseMarkup("~{_{}}")).toEqual([]);
  });

  it("treats {identifier} inside a group as text rather than its end", () => {
    expect(parseMarkup("~{A{x}B}")).toEqual([{ kind: "overbar", children: [{ kind: "text", text: "A{x}B" }] }]);
    expect(parseMarkup("~{A{ B}")).toEqual([{ kind: "overbar", children: [{ kind: "text", text: "A{ B" }] }]);
  });

  it("handles long runs of unclosed openers quickly", () => {
    const text = `${"~{".repeat(400)}x`;
    expect(markupToPlainText(parseMarkup(text))).toBe(text);
  });
});

describe("markupToPlainText", () => {
  it("strips markup characters", () => {
    expect(markupToPlainText(parseMarkup("~{RESET}_{n}"))).toBe("RESETn");
  });
});
