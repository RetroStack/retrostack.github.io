/** @jest-environment node */
/**
 * Which net class a net is in.
 *
 * A project names a class for a net with a flag on its wires or with a
 * pattern on its name. The class was read from the project file, with its
 * colour, and no net was ever given one.
 */
import { matchesNetPattern, MAX_NET_CLASS_PATTERNS, netClassResolver, unmatchedPatterns } from "@/tools/schematics/lib/kicad/project/netClasses";
import type { NetClassSettings } from "@/tools/schematics/lib/kicad/project/parseKicadPro";

const cls = (name: string): NetClassSettings => ({ name, wireWidth: 0.1524, busWidth: 0.3048, lineStyle: 0 });
const CLASSES = [cls("Default"), cls("Power"), cls("Fast")];

describe("matchesNetPattern", () => {
  it("matches a whole name, with * for any run of characters and ? for one", () => {
    expect(matchesNetPattern("GND", "GND")).toBe(true);
    expect(matchesNetPattern("GND", "AGND")).toBe(false);
    expect(matchesNetPattern("GND", "GND1")).toBe(false);
    expect(matchesNetPattern("/CPU/D*", "/CPU/D7")).toBe(true);
    expect(matchesNetPattern("/CPU/D*", "/CPU/D")).toBe(true);
    expect(matchesNetPattern("/CPU/D*", "/RAM/D7")).toBe(false);
    expect(matchesNetPattern("*CLK*", "/Video/DOTCLK2")).toBe(true);
    expect(matchesNetPattern("D?", "D7")).toBe(true);
    expect(matchesNetPattern("D?", "D10")).toBe(false);
    expect(matchesNetPattern("D?", "D")).toBe(false);
    expect(matchesNetPattern("*", "")).toBe(true);
    expect(matchesNetPattern("", "")).toBe(true);
    expect(matchesNetPattern("", "x")).toBe(false);
  });

  it("tells capitals from small letters, as net names do", () => {
    expect(matchesNetPattern("clk", "CLK")).toBe(false);
  });

  it("reads everything else as it is written: a name's brackets and dots are no pattern", () => {
    expect(matchesNetPattern("Net-(U1-Pad3)", "Net-(U1-Pad3)")).toBe(true);
    expect(matchesNetPattern("/~{RESET}", "/~{RESET}")).toBe(true);
    expect(matchesNetPattern("A.B", "AxB")).toBe(false);
    expect(matchesNetPattern("D[0-9]+", "D7")).toBe(false);
    expect(matchesNetPattern("D[0-9]+", "D[0-9]+")).toBe(true);
  });

  it("answers at once for a pattern made to be slow: it is no regular expression to run", () => {
    const pattern = `${"*a".repeat(200)}*b`;
    const name = "a".repeat(400);
    const started = performance.now();

    expect(matchesNetPattern(pattern, name)).toBe(false);
    expect(matchesNetPattern(`(${"a+".repeat(30)})+$`, name)).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("netClassResolver", () => {
  const patterns = [
    { netClass: "Power", pattern: "+5V" },
    { netClass: "Default", pattern: "/CPU/CLK" },
    { netClass: "Fast", pattern: "*CLK*" },
    { netClass: "Power", pattern: "/CPU/*" },
  ];
  const classOf = (name: string, flagged?: Map<string, string>, rules = patterns) => netClassResolver({ netClasses: CLASSES, netClassPatterns: rules }, flagged)(name)?.name;

  it("gives a net the class of the first pattern its name matches, and Default where none does", () => {
    expect(classOf("+5V")).toBe("Power");
    expect(classOf("/Video/DOTCLK")).toBe("Fast");
    expect(classOf("/CPU/D0")).toBe("Power");
    // An earlier pattern stands, though a later one matches as well.
    expect(classOf("/CPU/CLK")).toBe("Default");
    expect(classOf("/RAM/D0")).toBe("Default");
  });

  it("puts a flag on the net's wires before any pattern", () => {
    expect(classOf("/CPU/D0", new Map([["/CPU/D0", "Fast"]]))).toBe("Fast");
    // A flag that names no class of the project decides nothing.
    expect(classOf("/CPU/D0", new Map([["/CPU/D0", "Gone"]]))).toBe("Power");
  });

  it("passes over a pattern whose class the project does not have", () => {
    expect(classOf("/CPU/D0", undefined, [{ netClass: "Gone", pattern: "/CPU/*" }, { netClass: "Fast", pattern: "*D0" }])).toBe("Fast");
  });

  it("matches a name given outright as that name alone", () => {
    const rules = [{ netClass: "Power", pattern: "IRQ*", exact: true as const }, { netClass: "Fast", pattern: "IRQ?" }];

    expect(classOf("IRQ*", undefined, rules)).toBe("Power");
    expect(classOf("IRQ1", undefined, rules)).toBe("Fast");
  });

  it("has no class for a project without a Default one, and none is made up", () => {
    expect(netClassResolver({ netClasses: [] })("GND")).toBeUndefined();
    expect(netClassResolver({ netClasses: [cls("Default")] })("GND")?.name).toBe("Default");
  });

  it("reads what a project file may hold and no more: so many patterns, of such a length, and only text", () => {
    const many = [...Array.from({ length: MAX_NET_CLASS_PATTERNS }, () => ({ netClass: "Power", pattern: "nothing" })), { netClass: "Fast", pattern: "GND" }];
    expect(classOf("GND", undefined, many)).toBe("Default");

    const long = [{ netClass: "Fast", pattern: `${"?".repeat(5000)}*` }];
    expect(classOf("x".repeat(5000), undefined, long)).toBe("Default");

    // A bundle in a project file can hold anything where the patterns should be.
    const odd = [null, 7, { netClass: 7, pattern: "GND" }, { netClass: "Fast", pattern: ["GND"] }, { netClass: "Fast", pattern: "GND" }] as never;
    expect(classOf("GND", undefined, odd)).toBe("Fast");
    expect(netClassResolver({ netClasses: CLASSES, netClassPatterns: "GND" as never })("GND")?.name).toBe("Default");
  });
});

describe("unmatchedPatterns", () => {
  it("lists the patterns that match no net and look like regular expressions, which are not read as such", () => {
    const rules = [
      { netClass: "Power", pattern: "/CPU/D[0-9]+" },
      { netClass: "Power", pattern: "Net-(U1-Pad3)" },
      { netClass: "Fast", pattern: "*CLK*" },
      { netClass: "Fast", pattern: "NOPE" },
    ];

    // The bracketed name matches its net as it is written; NOPE matches nothing and is no expression.
    expect(unmatchedPatterns({ netClasses: CLASSES, netClassPatterns: rules }, ["/CPU/D0", "Net-(U1-Pad3)", "CLK"])).toEqual(["/CPU/D[0-9]+"]);
  });
});
