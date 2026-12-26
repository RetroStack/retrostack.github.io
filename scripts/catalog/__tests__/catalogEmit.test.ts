/**
 * What the catalogue's scripts share: reading every entry back, the slug
 * index, and the stamp on a section nobody has confirmed.
 */
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, listExistingCategories, readAllEntries, readDataFile, slugsFileSource, unconfirmed } from "../catalogEmit";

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

    expect(slugsFileSource(readAllEntries())).toBe(committed);
  });

  /*
   * An entry says which part of the datasheet corpus it describes, and
   * nothing read it: the pages that come from the corpus guessed the entry's
   * address from the part's key, and missed every entry named otherwise.
   */
  it("lists, for each part of the corpus, the entries that say they describe it", () => {
    const source = slugsFileSource([
      { slug: "z80" },
      { slug: "mk41256", corpusKey: "41256" },
      { slug: "2716", corpusKey: "M2716" },
      { slug: "upd41256", corpusKey: "41256" },
    ]);

    expect(source).toContain('export const CATALOG_SLUGS: ReadonlySet<string> = new Set([\n  "z80",\n  "mk41256",\n  "2716",\n  "upd41256"\n]);');
    // One part there, several entries here; and an entry whose address is not the key.
    expect(source).toContain('export const CORPUS_KEY_SLUGS: ReadonlyMap<string, readonly string[]> = new Map([\n  ["41256", ["mk41256", "upd41256"]],\n  ["M2716", ["2716"]],\n]);');
  });

  it("writes the same file whatever order the entries with a key come in after their first", () => {
    const entries = [
      { slug: "a", corpusKey: "K1" },
      { slug: "b", corpusKey: "K2" },
      { slug: "c", corpusKey: "K1" },
    ];
    expect(slugsFileSource(entries)).toBe(slugsFileSource([...entries]));
    expect(slugsFileSource(entries)).toContain('["K1", ["a", "c"]],\n  ["K2", ["b"]],');
  });
});

describe("unconfirmed", () => {
  it("stamps a section with where it came from, at medium confidence unless told", () => {
    expect(unconfirmed("unified_ic_catalog.json")).toEqual({ status: "unconfirmed", confidence: "medium", source: "unified_ic_catalog.json" });
    expect(unconfirmed("ic_database: TTL Data Book", "high")).toEqual({ status: "unconfirmed", confidence: "high", source: "ic_database: TTL Data Book" });
  });
});
