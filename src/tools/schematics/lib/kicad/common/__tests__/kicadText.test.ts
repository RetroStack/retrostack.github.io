/** @jest-environment node */
import { escapeNetName, expandTextVariables, printableCharCount, strNumCompare, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";

describe("unescapeKicadString", () => {
  it("restores characters escaped in net and label names", () => {
    expect(unescapeKicadString("A{slash}B")).toBe("A/B");
    expect(unescapeKicadString("x{space}y{comma}z{brace}")).toBe("x y,z{");
  });

  it("keeps markup and variable braces verbatim", () => {
    expect(unescapeKicadString("~{MEM}")).toBe("~{MEM}");
    expect(unescapeKicadString("V_{CC}^{2}")).toBe("V_{CC}^{2}");
    expect(unescapeKicadString("${REFERENCE}")).toBe("${REFERENCE}");
  });

  it("leaves unknown brace groups alone", () => {
    expect(unescapeKicadString("{unknown}")).toBe("{unknown}");
    expect(unescapeKicadString("open{")).toBe("open{");
  });
});

describe("expandTextVariables", () => {
  const vars: Record<string, string> = { TITLE: "TRS-80", REV: "E1C", LABEL: "${TITLE} rev ${REV}" };
  const resolve = (name: string) => vars[name];

  it("replaces known variables and keeps unknown ones as written", () => {
    expect(expandTextVariables("Title: ${TITLE}", resolve)).toBe("Title: TRS-80");
    expect(expandTextVariables("${NOPE}", resolve)).toBe("${NOPE}");
  });

  it("resolves nested references", () => {
    expect(expandTextVariables("${LABEL}", resolve)).toBe("TRS-80 rev E1C");
  });

  it("stops on self-referencing variables", () => {
    expect(expandTextVariables("${LOOP}", (n) => (n === "LOOP" ? "${LOOP}" : undefined))).toBe("${LOOP}");
  });
});

describe("printableCharCount", () => {
  it("counts drawn characters without markup and tabs", () => {
    expect(printableCharCount("~{RD}")).toBe(2);
    expect(printableCharCount("V_{CC}^{2}")).toBe(4);
    expect(printableCharCount("A\tB")).toBe(2);
    expect(printableCharCount("{x}")).toBe(3);
    expect(printableCharCount("")).toBe(0);
  });
});

describe("escapeNetName", () => {
  it("escapes slashes and drops line breaks like KiCad's net-name context", () => {
    expect(escapeNetName("A/B\nC")).toBe("A{slash}BC");
  });
});

describe("strNumCompare", () => {
  it("orders digit runs by value and the rest by character", () => {
    const names = ["R10", "R2", "/D1", "/D10", "/D2", "Net-(U1B-A)", "GND", "+5V", "R2A"];
    expect([...names].sort(strNumCompare)).toEqual(["+5V", "/D1", "/D2", "/D10", "GND", "Net-(U1B-A)", "R2", "R2A", "R10"]);
    expect(strNumCompare("A1", "A01")).toBe(0);
  });
});

