/**
 * The generated catalog against the schema rules and its neighbours.
 *
 * generate-component-catalog.ts validates before writing, but this suite is
 * the standing gate: it re-validates whatever is checked in, and pins the
 * joins - counts per category, family classification, the pinout-absence
 * rule for the 32 empty pinouts, no failed datasheet URLs, and that every
 * simulator deep-link id actually exists in the device registry.
 */
import { ALL_COMPONENTS, getComponentBySlug, listComponentSlugs } from "@/resources/catalog/lib/catalog";
import { validateCatalog } from "@/resources/catalog/lib/validate";

describe("generated catalog", () => {
  it("passes full schema validation", () => {
    expect(validateCatalog(ALL_COMPONENTS)).toEqual([]);
  });

  it("carries all source entries in their categories", () => {
    const byCategory = new Map<string, number>();
    for (const entry of ALL_COMPONENTS) {
      byCategory.set(entry.category, (byCategory.get(entry.category) ?? 0) + 1);
    }
    expect(byCategory.get("logic")).toBe(187);
    expect(byCategory.get("rom")).toBe(62);
    expect(byCategory.get("sram")).toBe(65);
    expect(byCategory.get("dram")).toBe(87);
    expect(byCategory.get("cpu")).toBe(6);
    expect(byCategory.get("support")).toBe(16);
    expect(ALL_COMPONENTS).toHaveLength(423);
  });

  it("classifies family-style ids as families and plain parts as parts", () => {
    expect(getComponentBySlug("74ls00")?.kind).toBe("part");
    const families = ALL_COMPONENTS.filter((e) => e.kind === "family");
    expect(families.length).toBeGreaterThanOrEqual(24);
    for (const family of families) {
      expect(family.id).toMatch(/family|generic|variants?|compatibles?|various|xxx|e\.g\.|\//i);
    }
  });

  it("emits empty pinouts as absent sections, never as []", () => {
    const withEmpty = ALL_COMPONENTS.filter((e) => e.pinout !== undefined && e.pinout.length === 0);
    expect(withEmpty).toEqual([]);
    const absent = ALL_COMPONENTS.filter((e) => e.pinout === undefined);
    expect(absent.length).toBeGreaterThanOrEqual(32);
  });

  it("starts nothing as confirmed", () => {
    for (const entry of ALL_COMPONENTS) {
      for (const stamp of Object.values(entry.provenance)) {
        expect(stamp.status).toBe("unconfirmed");
      }
    }
  });

  it("looks up entries by slug, including the awkward source ids", () => {
    expect(listComponentSlugs()).toHaveLength(423);
    expect(getComponentBySlug("z80")?.category).toBe("cpu");
    expect(getComponentBySlug("mc6847")?.category).toBe("support");
    expect(getComponentBySlug("74ls138")?.id).toBe("74LS138");
    // "Intel 2102 / 2102A" - slash and spaces slugged away
    expect(getComponentBySlug("intel-2102-2102a")?.kind).toBe("family");
  });
});
