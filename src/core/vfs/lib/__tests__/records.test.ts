import { MAX_FACETS } from "../types";
import { isVfsError } from "../errors";
import {
  NO_PARENT,
  ROOT_ID,
  assertValidFacets,
  createRootRecord,
  facetIndexKey,
  toNode,
  withName,
} from "../records";
import { fileRecord, resetTestIds } from "./helpers/records";

beforeEach(resetTestIds);

describe("createRootRecord", () => {
  it("anchors the tree at a fixed id with no parent", () => {
    const root = createRootRecord(1234);

    expect(root.id).toBe(ROOT_ID);
    expect(root.parentId).toBe(NO_PARENT);
    expect(root.kind).toBe("folder");
    expect(root.name).toBe("");
  });

  it("is writable, so seeded folders can be created inside it", () => {
    const root = createRootRecord(0);
    expect(root.readOnly).toBe(false);
    expect(root.locked).toBe(false);
  });
});

describe("toNode", () => {
  it("presents the root's absent parent as null rather than the stored empty string", () => {
    // The empty string is a storage detail: null is not a valid IndexedDB key,
    // and a record whose index key is null drops out of that index entirely.
    const node = toNode(createRootRecord(0), "/");
    expect(node.parentId).toBeNull();
  });

  it("keeps a real parent id", () => {
    const node = toNode(fileRecord({ parentId: "songs" }), "/Songs/a.chr");
    expect(node.parentId).toBe("songs");
  });

  it("carries the derived path through, since the record has none", () => {
    const node = toNode(fileRecord({ name: "a.chr" }), "/Deep/Nested/a.chr");
    expect(node.path).toBe("/Deep/Nested/a.chr");
  });

  it("does not leak the storage-only name key", () => {
    const node = toNode(fileRecord({ name: "Mixed.CHR" }), "/Mixed.CHR");
    expect(node).not.toHaveProperty("nameKey");
    expect(node.name).toBe("Mixed.CHR");
  });
});

describe("withName", () => {
  it("keeps the fold key in step, so the two can never disagree", () => {
    const renamed = withName(fileRecord({ name: "old.chr" }), "New Name.CHR", "chr");

    expect(renamed.name).toBe("New Name.CHR");
    expect(renamed.nameKey).toBe("new name.chr");
    expect(renamed.ext).toBe("chr");
  });

  it("updates the extension alongside the name", () => {
    const renamed = withName(fileRecord({ name: "a.chr", ext: "chr" }), "a.bin", "bin");
    expect(renamed.ext).toBe("bin");
  });
});

describe("facetIndexKey", () => {
  it("separates key from value with a character a value cannot contain", () => {
    // A printable separator would let the value "a:b" forge the key for facet
    // "a" with value "b".
    const forged = facetIndexKey("manufacturer", "Commodore");
    const distinct = facetIndexKey("manufacturer:Commodore", "");
    expect(forged).not.toBe(distinct);
  });

  it("distinguishes a number from the string that looks like it", () => {
    expect(facetIndexKey("width", 8)).toBe(facetIndexKey("width", "8"));
  });
});

describe("assertValidFacets", () => {
  it("accepts strings and finite numbers", () => {
    const facets = { manufacturer: "Commodore", width: 8, height: 8 };
    expect(assertValidFacets(facets)).toBe(facets);
  });

  it("accepts an empty set", () => {
    expect(assertValidFacets({})).toEqual({});
  });

  it("accepts exactly the maximum number of facets", () => {
    const facets: Record<string, number> = {};
    for (let i = 0; i < MAX_FACETS; i += 1) facets[`f${i}`] = i;
    expect(() => assertValidFacets(facets)).not.toThrow();
  });

  it("rejects one facet past the maximum", () => {
    const facets: Record<string, number> = {};
    for (let i = 0; i <= MAX_FACETS; i += 1) facets[`f${i}`] = i;
    expect(() => assertValidFacets(facets)).toThrow(/at most/);
  });

  it("rejects an array, which is what would put bulky data on the hot path", () => {
    // Facets are held in memory for every node; a regions array here would be
    // paid for on every listing.
    expect.assertions(2);
    try {
      assertValidFacets({ regions: [1, 2, 3] } as never, "/Binary ROMs/a.bin");
    } catch (error) {
      expect(isVfsError(error)).toBe(true);
      expect((error as Error).message).toMatch(/meta/);
    }
  });

  it("rejects a nested object", () => {
    expect(() => assertValidFacets({ config: { width: 8 } } as never)).toThrow(/string or number/);
  });

  it("rejects a non-finite number, which cannot survive a round trip", () => {
    expect(() => assertValidFacets({ ratio: Number.NaN })).toThrow(/finite/);
    expect(() => assertValidFacets({ ratio: Number.POSITIVE_INFINITY })).toThrow(/finite/);
  });

  it("names the file in the error, so the toast can say which one", () => {
    expect.assertions(1);
    try {
      assertValidFacets({ bad: null } as never, "/Songs/intro.rsong.json");
    } catch (error) {
      expect((error as { target?: string }).target).toBe("/Songs/intro.rsong.json");
    }
  });
});
