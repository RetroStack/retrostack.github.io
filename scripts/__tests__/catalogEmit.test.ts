/**
 * What the catalogue's scripts share: reading every entry back, the slug
 * index, and the stamp on a section nobody has confirmed.
 */
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, listExistingCategories, readAllEntries, readDataFile, slugsFileSource, unconfirmed } from "../catalog-emit";

describe("readAllEntries", () => {
  it("is every category's entries, category by category", () => {
    const expected = listExistingCategories().flatMap((category) => readDataFile<{ slug: string }>(category));

    expect(expected.length).toBeGreaterThan(100);
    expect(readAllEntries().map((entry) => entry.slug)).toEqual(expected.map((entry) => entry.slug));
  });
});

describe("the slug index", () => {
  // The generator wrote this file inline. Written from here, it is the same file to the byte.
  it("is, for the entries that are committed, the file that is committed", () => {
    const committed = fs.readFileSync(path.join(DATA_DIR, "slugs.ts"), "utf8");

    expect(slugsFileSource(readAllEntries().map((entry) => entry.slug))).toBe(committed);
  });
});

describe("unconfirmed", () => {
  it("stamps a section with where it came from, at medium confidence unless told", () => {
    expect(unconfirmed("unified_ic_catalog.json")).toEqual({ status: "unconfirmed", confidence: "medium", source: "unified_ic_catalog.json" });
    expect(unconfirmed("ic_database: TTL Data Book", "high")).toEqual({ status: "unconfirmed", confidence: "high", source: "ic_database: TTL Data Book" });
  });
});
