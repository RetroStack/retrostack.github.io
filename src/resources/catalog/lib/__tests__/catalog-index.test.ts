/**
 * The generated list index.
 *
 * The list page is a client component, so whatever it imports ships to the
 * browser. This suite is the standing gate on that: the index must cover every
 * entry, agree with the entries it was projected from, and carry nothing the
 * cards and filters do not read.
 */
import { CATALOG_INDEX } from "@/resources/catalog/lib/data/index-entries";
import { ALL_COMPONENTS } from "@/resources/catalog/lib/catalog";
import { isFullyConfirmed, toIndexEntry } from "@/resources/catalog/lib/search";
import type { CatalogIndexEntry } from "@/resources/catalog/lib/types";

/** Exactly what CatalogCard draws and CatalogFilter matches on. */
const ALLOWED_KEYS: ReadonlyArray<keyof CatalogIndexEntry> = [
  "slug",
  "id",
  "kind",
  "category",
  "subcategory",
  "technology",
  "description",
  "pinCount",
  "commonality",
  "availability",
  "partNumbers",
  "confirmed",
];

describe("generated catalog index", () => {
  it("covers every catalog entry exactly once", () => {
    expect(CATALOG_INDEX).toHaveLength(ALL_COMPONENTS.length);
    expect(new Set(CATALOG_INDEX.map((e) => e.slug))).toEqual(new Set(ALL_COMPONENTS.map((e) => e.slug)));
  });

  it("is the projection of the entries it was generated from", () => {
    const bySlug = new Map(CATALOG_INDEX.map((e) => [e.slug, e]));
    for (const entry of ALL_COMPONENTS) {
      expect(bySlug.get(entry.slug)).toEqual(toIndexEntry(entry));
    }
  });

  it("answers the unverified filter without shipping provenance", () => {
    const bySlug = new Map(CATALOG_INDEX.map((e) => [e.slug, e]));
    for (const entry of ALL_COMPONENTS) {
      expect(bySlug.get(entry.slug)?.confirmed).toBe(isFullyConfirmed(entry));
    }
  });

  it("carries no field the list view does not read", () => {
    const stray = new Set<string>();
    for (const entry of CATALOG_INDEX) {
      for (const key of Object.keys(entry)) {
        if (!ALLOWED_KEYS.includes(key as keyof CatalogIndexEntry)) stray.add(key);
      }
    }
    expect([...stray]).toEqual([]);
  });

  it("leaves out the heavy sections - that is the point", () => {
    for (const entry of CATALOG_INDEX as unknown as Record<string, unknown>[]) {
      expect(entry.pinout).toBeUndefined();
      expect(entry.howItWorks).toBeUndefined();
      expect(entry.functionTable).toBeUndefined();
      expect(entry.provenance).toBeUndefined();
      expect(entry.datasheets).toBeUndefined();
      expect(entry.replacements).toBeUndefined();
    }
  });
});
