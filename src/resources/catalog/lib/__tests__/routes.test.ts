/**
 * Where a component's catalogue page is, and that only one place says so.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { CATALOG_SLUGS } from "@/resources/catalog/lib/data/slugs";
import { catalogHrefForKey, componentHref } from "../routes";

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
