/**
 * Where a component's catalogue page is, and that only one place says so.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { CATALOG_SLUGS, CORPUS_KEY_SLUGS } from "@/resources/catalog/lib/data/slugs";
import { catalogHrefForKey, catalogSlugsForKey, componentHref, datasheetsHrefForKey, finderHrefForKey } from "../routes";

describe("componentHref", () => {
  it("is the entry's page under the catalogue", () => {
    expect(componentHref("z80")).toBe("/resources/components/z80");
  });
});

describe("catalogHrefForKey", () => {
  const slug = [...CATALOG_SLUGS][0];

  it("finds the page for a part by its key, whatever the case", () => {
    expect(catalogHrefForKey(slug)).toBe(`/resources/components/${slug}`);
    expect(catalogHrefForKey(slug.toUpperCase())).toBe(`/resources/components/${slug}`);
  });

  it("is null for a part the catalogue has no entry for", () => {
    expect(catalogHrefForKey("no-such-part-9999")).toBeNull();
    expect(catalogHrefForKey("")).toBeNull();
  });
});

/*
 * A part of the datasheet corpus was matched to the catalogue by guessing
 * that the entry's address is the part's key in lower case. Fourteen keys
 * have no entry at that address and seventeen entries were never reached:
 * the entry for the corpus's M2716 is "2716", and its 41256 is five entries,
 * one a vendor. The entries say which part they describe, and nothing read it.
 */
describe("a part of the datasheet corpus, in the catalogue", () => {
  it("is every entry that says it describes that part", () => {
    expect(CORPUS_KEY_SLUGS.get("41256")).toHaveLength(5);
    expect(catalogSlugsForKey("41256")).toEqual(CORPUS_KEY_SLUGS.get("41256"));
    expect(catalogHrefForKey("41256")).toBe(`/resources/components/${CORPUS_KEY_SLUGS.get("41256")![0]}`);
  });

  it("is found where the entry's address is not the key", () => {
    expect(CATALOG_SLUGS.has("m2716")).toBe(false);
    expect(catalogSlugsForKey("M2716")).toEqual(["2716"]);
    expect(catalogHrefForKey("M2716")).toBe("/resources/components/2716");
  });

  it("puts the entry at the key's own address first, where there is one among them", () => {
    // The generic part before the vendors' numbers for it.
    expect(CORPUS_KEY_SLUGS.get("51256")).toEqual(["msm51256", "51256"]);
    expect(catalogSlugsForKey("51256")).toEqual(["51256", "msm51256"]);
    expect(catalogHrefForKey("51256")).toBe("/resources/components/51256");
  });

  it("is the entry at the key's address for a key no entry names, and nothing where there is none", () => {
    const unnamed = [...CATALOG_SLUGS].find((slug) => ![...CORPUS_KEY_SLUGS.values()].flat().includes(slug))!;
    expect(catalogSlugsForKey(unnamed.toUpperCase())).toEqual([unnamed]);
    expect(catalogSlugsForKey("no-such-part-9999")).toEqual([]);
    // A name every object has is not a part.
    expect(catalogSlugsForKey("constructor")).toEqual([]);
  });

  it("names only entries the catalogue has, each under one part", () => {
    const named = [...CORPUS_KEY_SLUGS.values()].flat();
    expect(named.filter((slug) => !CATALOG_SLUGS.has(slug))).toEqual([]);
    expect(new Set(named).size).toBe(named.length);
  });

  it("gives the part's page in Datasheets and in the Finder, with the key as the address carries it", () => {
    expect(datasheetsHrefForKey("M2716")).toBe("/resources/datasheets?part=M2716");
    expect(finderHrefForKey("M2716")).toBe("/tools/substitute-finder?part=M2716");
    expect(datasheetsHrefForKey("AM27C64 A")).toBe("/resources/datasheets?part=AM27C64%20A");
  });
});

/*
 * The address was written out at seven places, two of them the same helper
 * under two names in two tools. A page that moves is found in one.
 */
describe("the catalogue page's address", () => {
  function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "__tests__" || entry.name === "data" ? [] : sources(full);
      return /\.tsx?$/.test(entry.name) ? [full] : [];
    });
  }

  it("is built in routes.ts and nowhere else", () => {
    const root = path.join(process.cwd(), "src");
    const building = sources(root)
      .filter((file) => readFileSync(file, "utf8").includes("/resources/components/${"))
      .map((file) => path.relative(root, file));

    expect(building).toEqual(["resources/catalog/lib/routes.ts"]);
  });
});
