/** @jest-environment node */
import { isBusLabel, parseBusGroup, parseBusVector } from "@/tools/schematics/lib/kicad/connectivity/busSyntax";

describe("parseBusVector", () => {
  it("expands a range in ascending order whichever way it is written", () => {
    expect(parseBusVector("D[0..3]")).toEqual({ prefix: "D", members: ["D0", "D1", "D2", "D3"] });
    expect(parseBusVector("A[2..0]")?.members).toEqual(["A0", "A1", "A2"]);
  });

  it("keeps markup in the members, also when it wraps the range as KiCad 9 reads it", () => {
    expect(parseBusVector("~{D}[0..1]")?.members).toEqual(["~{D}0", "~{D}1"]);
    // The Jap20/Jap50 boards join ~{CS1}…~{CS4} across sheets through a ~{CS[1..4]} bus.
    expect(parseBusVector("~{CS[1..4]}")?.members).toEqual(["~{CS1}", "~{CS2}", "~{CS3}", "~{CS4}"]);
    expect(parseBusVector("D_{[1..2]}")?.members).toEqual(["D_{1}", "D_{2}"]);
  });

  it("allows a polarity suffix and quoted or escaped spaces", () => {
    expect(parseBusVector("LVDS[0..1]P")?.members).toEqual(["LVDS0P", "LVDS1P"]);
    expect(parseBusVector('"MY BUS"[0..1]')?.members).toEqual(["MY BUS0", "MY BUS1"]);
    expect(parseBusVector("MY\\ BUS[0..1]")?.prefix).toBe("MY BUS");
  });

  it("rejects single-member ranges, bare braces, spaces and other suffixes", () => {
    for (const text of ["D[1..1]", "{D}[0..1]", "MY BUS[0..1]", "D[0..1]x", "D[a..b]", "~{WR}", "D0", "~{CS[1..4]"]) expect(parseBusVector(text)).toBeUndefined();
  });
});

describe("parseBusGroup", () => {
  it("splits members on spaces and commas, keeping markup and nested vectors", () => {
    expect(parseBusGroup("CTRL{RD WR,~{CS}}")).toEqual({ name: "CTRL", members: ["RD", "WR", "~{CS}"] });
    expect(parseBusGroup("{D[0..7] CLK}")).toEqual({ name: "", members: ["D[0..7]", "CLK"] });
  });

  it("escapes members as net names", () => {
    expect(parseBusGroup("{A/B}")?.members).toEqual(["A{slash}B"]);
  });

  it("rejects overbar nets, unterminated groups and spaces in the name", () => {
    for (const text of ["~{RESET}", "X{A B", "X Y{A}", "X[1]{A}"]) expect(parseBusGroup(text)).toBeUndefined();
  });
});

describe("isBusLabel", () => {
  it("recognises escaped label text as KiCad stores it", () => {
    expect(isBusLabel("D[0..7]")).toBe(true);
    expect(isBusLabel("MEM{A B}")).toBe(true);
    expect(isBusLabel("~{RESET}")).toBe(false);
    expect(isBusLabel("A{slash}B[0..1]")).toBe(true);
  });
});
