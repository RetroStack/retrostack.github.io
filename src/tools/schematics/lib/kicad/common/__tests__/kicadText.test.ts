/** @jest-environment node */
import { escapeNetName, expandTextVariables, MAX_EXPANDED_GROWTH, printableCharCount, strNumCompare, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import { sheetVariableResolver } from "@/tools/schematics/lib/render/wks/drawingSheet";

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

  it("stops growing when variables multiply each other, and keeps what it has expanded", () => {
    // A is a thousand B, B a thousand C, C a thousand D: a few kilobytes of
    // project file that asked for a gigabyte of text, pass by pass, on the
    // import worker and again whenever a sheet was drawn.
    const chain: Record<string, string> = { A: "${B}".repeat(1000), B: "${C}".repeat(1000), C: "${D}".repeat(1000), D: "x".repeat(10) };
    let lookups = 0;
    const resolveChain = (name: string) => {
      lookups++;
      return chain[name];
    };

    const expanded = expandTextVariables("Title: ${A}", resolveChain);

    expect(expanded.startsWith("Title: ")).toBe(true);
    expect(expanded.length).toBeLessThanOrEqual("Title: ${A}".length + MAX_EXPANDED_GROWTH);
    expect(lookups).toBeLessThan(5000);
  });

  it("leaves a reference as written when its value alone would take the text past the limit", () => {
    // The limit was looked at before a value went in, so one long value
    // went in whole: a megabyte of variable, once in each of a sheet's texts.
    const big = "y".repeat(2 * MAX_EXPANDED_GROWTH);
    const resolveBig = (name: string) => (name === "BIG" ? big : name === "REV" ? "E1C" : undefined);

    expect(expandTextVariables("${BIG}", resolveBig)).toBe("${BIG}");
    // What still fits is still expanded, after the one that did not.
    expect(expandTextVariables("${BIG} rev ${REV}", resolveBig)).toBe("${BIG} rev E1C");
    // Exactly the growth allowed still goes in: the reference's own six characters, and 4,096 more.
    const fits = "z".repeat("${BIG}".length + MAX_EXPANDED_GROWTH);
    expect(expandTextVariables("${BIG}", (name) => (name === "BIG" ? fits : undefined))).toBe(fits);
    expect(expandTextVariables("${BIG}", (name) => (name === "BIG" ? `${fits}z` : undefined))).toBe("${BIG}");
  });

  it("still expands a variable in a text that is long to begin with", () => {
    const notes = `${"Build notes. ".repeat(1000)}Revision \${REV}.`;

    expect(expandTextVariables(notes, resolve).endsWith("Revision E1C.")).toBe(true);
  });

  it("leaves a name every object has as written, whichever resolver looks it up", () => {
    // A lookup in a plain object finds `constructor` and `toString` on it,
    // and the function it found was drawn on the sheet as its source text.
    const inherited = "${constructor} ${toString} ${__proto__} ${hasOwnProperty}";
    const sheet = sheetVariableResolver({
      titleBlock: { comments: {} } as never,
      paper: "A4",
      pageNumber: "1",
      sheetCount: 1,
      sheetName: "Root",
      sheetPath: "/",
      fileName: "a.kicad_sch",
      kicadVersion: "9",
      project: { REV: "E1C" },
    });

    expect(expandTextVariables(inherited, resolve)).toBe(inherited);
    expect(expandTextVariables(inherited, sheet)).toBe(inherited);
    expect(expandTextVariables("${REV} ${SHEETNAME}", sheet)).toBe("E1C Root");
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

