import { slugify, isValidSlug, findSlugCollisions } from "@/resources/catalog/lib/slug";
import {
  filterComponents,
  groupByCategory,
  isFullyConfirmed,
  listTechnologies,
  toIndexEntry,
} from "@/resources/catalog/lib/search";
import { buildReplacementIndex, resolveReplacements } from "@/resources/catalog/lib/replacements";
import { validateCatalog, validateEntry } from "@/resources/catalog/lib/validate";
import type { ComponentEntry } from "@/resources/catalog/lib/types";

function makeEntry(overrides: Partial<ComponentEntry>): ComponentEntry {
  return {
    slug: "74ls00",
    id: "74LS00",
    kind: "part",
    category: "logic",
    technology: "TTL (Low-power Schottky)",
    description: "Quad 2-input NAND gate",
    partNumbers: [{ part: "SN74LS00", manufacturer: "Texas Instruments" }],
    datasheets: [],
    replacements: [],
    provenance: {
      description: { status: "unconfirmed", confidence: "high", source: "unified_ic_catalog.json" },
    },
    ...overrides,
  };
}

describe("slug layer", () => {
  it("slugifies the source catalog's awkward ids deterministically", () => {
    expect(slugify("74LS00")).toBe("74ls00");
    expect(slugify("Intel 2102 / 2102A")).toBe("intel-2102-2102a");
    expect(slugify("2114 family (e.g., MM2114, F2114)")).toBe("2114-family-e-g-mm2114-f2114");
    expect(slugify("6264 generic family (8K×8)")).toBe("6264-generic-family-8kx8");
    expect(slugify("HM-6508 / HM6508")).toBe("hm-6508-hm6508");
  });

  it("accepts only URL-safe slugs", () => {
    expect(isValidSlug("74ls00")).toBe(true);
    expect(isValidSlug("intel-2102-2102a")).toBe(true);
    expect(isValidSlug("74LS00")).toBe(false);
    expect(isValidSlug("a--b")).toBe(false);
    expect(isValidSlug("-a")).toBe(false);
    expect(isValidSlug("")).toBe(false);
  });

  it("reports each colliding slug once", () => {
    expect(findSlugCollisions(["a", "b", "a", "a", "c", "b"])).toEqual(["a", "b"]);
    expect(findSlugCollisions(["a", "b"])).toEqual([]);
  });
});

describe("search and filtering", () => {
  const entries = [
    makeEntry({}),
    makeEntry({
      slug: "2716",
      id: "2716",
      category: "rom",
      technology: "NMOS",
      description: "2K×8 UV EPROM",
      partNumbers: [{ part: "TMS2716", manufacturer: "Texas Instruments" }],
    }),
    makeEntry({
      slug: "2114-family",
      id: "2114 family",
      kind: "family",
      category: "sram",
      technology: "NMOS",
      description: "1K×4 static RAM family",
      provenance: { description: { status: "confirmed", confirmedBy: "manual", date: "2026-08-24" } },
    }),
  ];

  // The list view filters the projection, not the entries, so the suite does
  // too - which also pins that toIndexEntry carries everything a filter reads.
  const indexed = entries.map(toIndexEntry);

  it("matches queries against ids, descriptions and part numbers", () => {
    expect(filterComponents(indexed, { query: "nand" }).map((e) => e.slug)).toEqual(["74ls00"]);
    expect(filterComponents(indexed, { query: "TMS2716" }).map((e) => e.slug)).toEqual(["2716"]);
    expect(filterComponents(indexed, { query: "family" }).map((e) => e.slug)).toEqual(["2114-family"]);
  });

  it("filters by category, technology and kind together", () => {
    expect(filterComponents(indexed, { category: "sram", technology: "NMOS" }).map((e) => e.slug)).toEqual([
      "2114-family",
    ]);
    expect(filterComponents(indexed, { technology: "NMOS", kind: "part" }).map((e) => e.slug)).toEqual(["2716"]);
  });

  it("finds unverified entries - fully confirmed ones drop out", () => {
    expect(filterComponents(indexed, { unverifiedOnly: true }).map((e) => e.slug)).toEqual(["74ls00", "2716"]);
    expect(isFullyConfirmed(entries[2])).toBe(true);
    expect(isFullyConfirmed(makeEntry({ provenance: {} }))).toBe(false);
  });

  it("groups by category and lists technologies for dropdowns", () => {
    const groups = groupByCategory(indexed);
    expect([...groups.keys()]).toEqual(["logic", "rom", "sram"]);
    expect(groups.get("rom")).toHaveLength(1);
    expect(listTechnologies(indexed)).toEqual(["NMOS", "TTL (Low-power Schottky)"]);
  });
});

describe("replacement resolution", () => {
  const hct00 = makeEntry({ slug: "74hct00", id: "74HCT00", partNumbers: [{ part: "CD74HCT00", manufacturer: "TI" }] });
  const ls00 = makeEntry({
    replacements: [
      { part: "74HCT00", kind: "drop-in", note: "CMOS, TTL-compatible inputs" },
      { part: "CD74HCT00", kind: "drop-in" },
      { part: "74HCT00", kind: "drop-in", slug: "74hct00" },
      { part: "Some obsolete part", kind: "functional" },
    ],
  });
  const index = buildReplacementIndex([ls00, hct00]);

  it("resolves by explicit slug, by id and by manufacturer part number", () => {
    const resolved = resolveReplacements(ls00, index);
    expect(resolved[0].entry?.slug).toBe("74hct00"); // by id lookup
    expect(resolved[1].entry?.slug).toBe("74hct00"); // by part number
    expect(resolved[2].entry?.slug).toBe("74hct00"); // by explicit slug
    expect(resolved[3].entry).toBeUndefined(); // free text stays free
  });
});

describe("catalog validation", () => {
  it("accepts a sound entry", () => {
    expect(validateEntry(makeEntry({}))).toEqual([]);
  });

  it("rejects malformed slugs, empty descriptions and missing part numbers", () => {
    const problems = validateCatalog([
      makeEntry({ slug: "Bad Slug", description: " ", partNumbers: [] }),
    ]);
    expect(problems.some((p) => p.includes("not URL-safe"))).toBe(true);
    expect(problems.some((p) => p.includes("description is empty"))).toBe(true);
    expect(problems.some((p) => p.includes("no part numbers"))).toBe(true);
  });

  it("enforces the pinout integrity rule - absent or exactly pinCount long", () => {
    const pinoutProvenance = {
      description: { status: "unconfirmed", confidence: "high", source: "test" },
      pinout: { status: "unconfirmed", confidence: "high", source: "test" },
    } as const;
    expect(
      validateEntry(makeEntry({ pinCount: 14, pinout: new Array(14).fill("NC"), provenance: pinoutProvenance })),
    ).toEqual([]);
    expect(validateEntry(makeEntry({ pinCount: 14, pinout: ["1A"] }))[0]).toContain("pinout has 1 names for 14 pins");
    expect(validateEntry(makeEntry({ pinout: ["1A"] }))[0]).toContain("pinCount missing");
    expect(validateEntry(makeEntry({ pinCount: 14 }))).toEqual([]); // absent pinout is fine
  });

  it("requires provenance on every present section, dated when confirmed", () => {
    const missing = validateEntry(makeEntry({ howItWorks: "It NANDs.", provenance: {} }));
    expect(missing.some((p) => p.includes('"description" has content but no provenance'))).toBe(true);
    expect(missing.some((p) => p.includes('"howItWorks" has content but no provenance'))).toBe(true);

    const undated = validateEntry(
      makeEntry({
        provenance: { description: { status: "confirmed", confirmedBy: "manual", date: "yesterday" } },
      }),
    );
    expect(undated[0]).toContain("confirmed without a YYYY-MM-DD date");
  });

  it("rejects duplicate slugs, dangling replacement slugs and non-https links", () => {
    const problems = validateCatalog([
      makeEntry({}),
      makeEntry({
        id: "74LS00 (again)",
        replacements: [{ part: "Ghost", kind: "modern", slug: "no-such-entry" }],
        datasheets: [{ url: "http://insecure.example.com/ds.pdf" }],
        provenance: {
          description: { status: "unconfirmed", confidence: "low", source: "test" },
          replacements: { status: "unconfirmed", confidence: "low", source: "test" },
          datasheets: { status: "unconfirmed", confidence: "low", source: "test" },
        },
      }),
    ]);
    expect(problems.some((p) => p.includes('slug "74ls00" is used by more than one'))).toBe(true);
    expect(problems.some((p) => p.includes('references unknown slug "no-such-entry"'))).toBe(true);
    expect(problems.some((p) => p.includes("not https"))).toBe(true);
  });
});
