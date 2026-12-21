/** @jest-environment node */
import fs from "node:fs";
import path from "node:path";
import { collectDatasheetTargets, parseLimit, uniqueByUrl } from "../check-datasheet-links";
import { listExistingCategories } from "../catalog-emit";

/**
 * `npm run check:datasheets` probes the catalogue's datasheet links. It read
 * every .ts file in the data folder as a list of entries, and the folder also
 * holds generated files that are not one (slugs.ts, index-entries.ts): the
 * script threw on the first of them, before it had probed a single link.
 */
describe("collectDatasheetTargets", () => {
  const DATA_DIR = path.join(process.cwd(), "src", "resources", "catalog", "lib", "data");

  it("reads the committed catalogue without throwing, though the folder holds more than entry lists", () => {
    // The files that are not lists of entries are really there.
    const notCategories = fs
      .readdirSync(DATA_DIR)
      .filter((file) => file.endsWith(".ts"))
      .map((file) => file.replace(/\.ts$/, ""))
      .filter((name) => !listExistingCategories().includes(name));
    expect(notCategories).toEqual(expect.arrayContaining(["slugs"]));

    const targets = collectDatasheetTargets();

    expect(targets.length).toBeGreaterThan(0);
  });

  it("gives each link with the entry it belongs to", () => {
    for (const target of collectDatasheetTargets()) {
      expect(target.slug).toMatch(/\S/);
      expect(target.url).toMatch(/^https?:\/\//);
    }
  });
});

describe("uniqueByUrl", () => {
  it("probes a link once however many entries cite it, keeping the first", () => {
    const targets = [
      { slug: "a", url: "https://example.test/1.pdf" },
      { slug: "b", url: "https://example.test/1.pdf" },
      { slug: "c", url: "https://example.test/2.pdf" },
    ];

    expect(uniqueByUrl(targets)).toEqual([targets[0], targets[2]]);
  });
});

describe("parseLimit", () => {
  it("is no limit when none is given", () => {
    expect(parseLimit([])).toBe(Infinity);
  });

  it("is the number after --limit", () => {
    expect(parseLimit(["--limit", "5"])).toBe(5);
  });

  it.each([["abc"], ["0"], ["-3"], ["2.5"], [""]])("refuses %p with how to call it, where it probed nothing and said so", (value) => {
    // Number("abc") is NaN, and slice(0, NaN) is empty: "Probing 0 unique datasheet URLs".
    expect(() => parseLimit(["--limit", value])).toThrow(/Usage: npm run check:datasheets/);
  });

  it("refuses a --limit with nothing after it", () => {
    expect(() => parseLimit(["--limit"])).toThrow(/Usage: npm run check:datasheets/);
  });
});
