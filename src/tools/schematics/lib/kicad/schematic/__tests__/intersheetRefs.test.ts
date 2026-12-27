/** @jest-environment node */
/**
 * Intersheet references: beside a global label, the pages its name is on.
 *
 * The rules are KiCad's (`SCHEMATIC::RecomputeIntersheetRefs` and
 * `SCH_GLOBALLABEL::ResolveTextVar`): a label is known by the text it shows,
 * a page is a sheet's place in the sheet list, and what is written is the
 * sheet's own page number.
 */
import { buildPageRefs, intersheetRefsText, MAX_REFS_TEXT, type IntersheetRefSettings } from "@/tools/schematics/lib/kicad/schematic/intersheetRefs";

const SETTINGS: IntersheetRefSettings = { intersheetRefsOwnPage: true, intersheetRefsShort: false, intersheetRefsPrefix: "[", intersheetRefsSuffix: "]" };
/** Five sheets in the order of the sheet list; CLK is on the first, third and fifth, RESET on the second alone. */
const REFS = buildPageRefs([["CLK", "CLK"], ["RESET"], ["CLK"], [], ["CLK"]]);
const PAGES = ["1", "2", "3", "4", "5"];

describe("buildPageRefs", () => {
  it("lists each label's pages once, by the sheet's place in the list from 1", () => {
    expect([...REFS.get("CLK")!]).toEqual([1, 3, 5]);
    expect([...REFS.get("RESET")!]).toEqual([2]);
    expect(REFS.has("VCC")).toBe(false);
  });
});

describe("intersheetRefsText", () => {
  const text = (label: string, page: number, settings: Partial<IntersheetRefSettings> = {}, pages = PAGES) => intersheetRefsText(label, page, REFS, pages, { ...SETTINGS, ...settings });

  it("joins the pages with commas, between the prefix and the suffix", () => {
    expect(text("CLK", 1)).toBe("[1,3,5]");
    expect(text("CLK", 1, { intersheetRefsPrefix: "(p. ", intersheetRefsSuffix: ")" })).toBe("(p. 1,3,5)");
  });

  it("leaves the label's own page out where the project says so, and writes an empty list where that was its only page", () => {
    expect(text("CLK", 3, { intersheetRefsOwnPage: false })).toBe("[1,5]");
    expect(text("RESET", 2, { intersheetRefsOwnPage: false })).toBe("[]");
    // On another page nothing is left out.
    expect(text("RESET", 4, { intersheetRefsOwnPage: false })).toBe("[2]");
  });

  it("writes the first and last page for the short form, and only for more than two pages", () => {
    expect(text("CLK", 1, { intersheetRefsShort: true })).toBe("[1..5]");
    // Two pages are left once the label's own is out: no shorter than the list.
    expect(text("CLK", 3, { intersheetRefsShort: true, intersheetRefsOwnPage: false })).toBe("[1,5]");
  });

  it("writes a question mark for a label that is on no page", () => {
    expect(text("VCC", 1)).toBe("[?]");
  });

  it("writes each sheet's own page number, in the order of the sheet list", () => {
    // Pages numbered by hand: the list's order stands, whatever the numbers say.
    expect(text("CLK", 1, {}, ["A", "B", "10", "C", "2"])).toBe("[A,10,2]");
    expect(text("CLK", 1, { intersheetRefsShort: true }, ["A", "B", "10", "C", "2"])).toBe("[A..2]");
  });

  it("is held to a length: a project file's prefix, suffix and page numbers are its own to choose", () => {
    const long = "x".repeat(100_000);

    expect(text("CLK", 1, { intersheetRefsPrefix: long })).toHaveLength(MAX_REFS_TEXT);
    expect(text("CLK", 1, { intersheetRefsSuffix: long }).length).toBeLessThanOrEqual(MAX_REFS_TEXT);
    expect(text("CLK", 1, {}, [long, long, long, long, long]).length).toBeLessThanOrEqual(MAX_REFS_TEXT);
    // What fits is kept as it is.
    expect(text("CLK", 1, { intersheetRefsSuffix: long }).startsWith("[1,3,5x")).toBe(true);
  });
});
