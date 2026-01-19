/**
 * Shared Filter Utilities - Unit Tests
 *
 * Comprehensive tests for the generic filter and sort functions
 * used across different tools in the application.
 */

import {
  matchesOptionalStringFilter,
  matchesArrayFilter,
  matchesPinnedFilter,
  sortWithPinnedFirst,
  getUniqueOptionalStrings,
  getUniqueTags,
  getUniqueNumbers,
  getSystemsForManufacturers,
  removeInvalidSystemFilters,
  countNonEmptyArrays,
  hasAnyNonEmptyArray,
} from "../utils";

import type { IsPinnedFilterValue, SortDirection } from "../types";

// ============================================================================
// Test Data Types
// ============================================================================

interface TestDocument {
  id: string;
  name: string;
  manufacturer?: string;
  system?: string;
  tags: string[];
  isPinned: boolean;
  value: number;
}

// ============================================================================
// Test Fixtures
// ============================================================================

const createTestDocument = (overrides: Partial<TestDocument> = {}): TestDocument => ({
  id: "doc-1",
  name: "Test Document",
  manufacturer: "Acme Corp",
  system: "Model A",
  tags: ["utility", "modern"],
  isPinned: false,
  value: 100,
  ...overrides,
});

const sampleDocuments: TestDocument[] = [
  createTestDocument({
    id: "doc-1",
    name: "Document Alpha",
    manufacturer: "Acme Corp",
    system: "Model A",
    tags: ["utility", "modern"],
    isPinned: true,
    value: 100,
  }),
  createTestDocument({
    id: "doc-2",
    name: "Document Beta",
    manufacturer: "Acme Corp",
    system: "Model B",
    tags: ["game", "retro"],
    isPinned: false,
    value: 200,
  }),
  createTestDocument({
    id: "doc-3",
    name: "Document Gamma",
    manufacturer: "Beta Industries",
    system: "System X",
    tags: ["utility"],
    isPinned: false,
    value: 150,
  }),
  createTestDocument({
    id: "doc-4",
    name: "Document Delta",
    manufacturer: undefined,
    system: undefined,
    tags: [],
    isPinned: true,
    value: 50,
  }),
  createTestDocument({
    id: "doc-5",
    name: "Document Epsilon",
    manufacturer: "Gamma LLC",
    system: "System Y",
    tags: ["game", "modern", "popular"],
    isPinned: false,
    value: 300,
  }),
];

// ============================================================================
// matchesOptionalStringFilter
// ============================================================================

describe("matchesOptionalStringFilter", () => {
  const getManufacturer = (doc: TestDocument) => doc.manufacturer;

  describe("empty filters", () => {
    it("matches all items when filters array is empty", () => {
      expect(matchesOptionalStringFilter(sampleDocuments[0], [], getManufacturer)).toBe(true);
      expect(matchesOptionalStringFilter(sampleDocuments[1], [], getManufacturer)).toBe(true);
      expect(matchesOptionalStringFilter(sampleDocuments[3], [], getManufacturer)).toBe(true);
    });

    it("matches items with undefined field value when filters are empty", () => {
      const docWithUndefined = createTestDocument({ manufacturer: undefined });
      expect(matchesOptionalStringFilter(docWithUndefined, [], getManufacturer)).toBe(true);
    });
  });

  describe("single filter value", () => {
    it("matches when field value is in filters", () => {
      expect(matchesOptionalStringFilter(sampleDocuments[0], ["Acme Corp"], getManufacturer)).toBe(true);
      expect(matchesOptionalStringFilter(sampleDocuments[2], ["Beta Industries"], getManufacturer)).toBe(true);
    });

    it("returns false when field value is not in filters", () => {
      expect(matchesOptionalStringFilter(sampleDocuments[0], ["Beta Industries"], getManufacturer)).toBe(false);
      expect(matchesOptionalStringFilter(sampleDocuments[2], ["Acme Corp"], getManufacturer)).toBe(false);
    });

    it("returns false when field value is undefined", () => {
      expect(matchesOptionalStringFilter(sampleDocuments[3], ["Acme Corp"], getManufacturer)).toBe(false);
    });
  });

  describe("multiple filter values", () => {
    it("matches when field value is in any of the filters (OR logic)", () => {
      expect(
        matchesOptionalStringFilter(sampleDocuments[0], ["Acme Corp", "Beta Industries"], getManufacturer),
      ).toBe(true);
      expect(
        matchesOptionalStringFilter(sampleDocuments[2], ["Acme Corp", "Beta Industries"], getManufacturer),
      ).toBe(true);
    });

    it("returns false when field value is not in any filter", () => {
      expect(
        matchesOptionalStringFilter(sampleDocuments[4], ["Acme Corp", "Beta Industries"], getManufacturer),
      ).toBe(false);
    });
  });

  describe("case sensitivity", () => {
    it("is case sensitive by default", () => {
      expect(matchesOptionalStringFilter(sampleDocuments[0], ["acme corp"], getManufacturer)).toBe(false);
      expect(matchesOptionalStringFilter(sampleDocuments[0], ["ACME CORP"], getManufacturer)).toBe(false);
    });
  });

  describe("different field getters", () => {
    it("works with system field", () => {
      const getSystem = (doc: TestDocument) => doc.system;
      expect(matchesOptionalStringFilter(sampleDocuments[0], ["Model A"], getSystem)).toBe(true);
      expect(matchesOptionalStringFilter(sampleDocuments[0], ["Model B"], getSystem)).toBe(false);
    });

    it("works with name field", () => {
      const getName = (doc: TestDocument) => doc.name;
      expect(matchesOptionalStringFilter(sampleDocuments[0], ["Document Alpha"], getName)).toBe(true);
    });
  });
});

// ============================================================================
// matchesArrayFilter
// ============================================================================

describe("matchesArrayFilter", () => {
  const getTags = (doc: TestDocument) => doc.tags;

  describe("empty filters", () => {
    it("matches all items when filters array is empty", () => {
      expect(matchesArrayFilter(sampleDocuments[0], [], getTags)).toBe(true);
      expect(matchesArrayFilter(sampleDocuments[3], [], getTags)).toBe(true); // Empty tags array
    });
  });

  describe("single filter value", () => {
    it("matches when filter value exists in item array", () => {
      expect(matchesArrayFilter(sampleDocuments[0], ["utility"], getTags)).toBe(true);
      expect(matchesArrayFilter(sampleDocuments[0], ["modern"], getTags)).toBe(true);
    });

    it("returns false when filter value does not exist in item array", () => {
      expect(matchesArrayFilter(sampleDocuments[0], ["game"], getTags)).toBe(false);
      expect(matchesArrayFilter(sampleDocuments[0], ["retro"], getTags)).toBe(false);
    });

    it("returns false when item array is empty", () => {
      expect(matchesArrayFilter(sampleDocuments[3], ["utility"], getTags)).toBe(false);
    });
  });

  describe("multiple filter values (OR logic)", () => {
    it("matches when any filter value exists in item array", () => {
      expect(matchesArrayFilter(sampleDocuments[0], ["utility", "game"], getTags)).toBe(true);
      expect(matchesArrayFilter(sampleDocuments[1], ["utility", "game"], getTags)).toBe(true);
    });

    it("matches when multiple filter values exist in item array", () => {
      expect(matchesArrayFilter(sampleDocuments[0], ["utility", "modern"], getTags)).toBe(true);
    });

    it("returns false when no filter values exist in item array", () => {
      expect(matchesArrayFilter(sampleDocuments[2], ["game", "retro"], getTags)).toBe(false);
    });
  });

  describe("edge cases", () => {
    it("handles items with many tags", () => {
      expect(matchesArrayFilter(sampleDocuments[4], ["popular"], getTags)).toBe(true);
      expect(matchesArrayFilter(sampleDocuments[4], ["rare"], getTags)).toBe(false);
    });

    it("is case sensitive", () => {
      expect(matchesArrayFilter(sampleDocuments[0], ["Utility"], getTags)).toBe(false);
      expect(matchesArrayFilter(sampleDocuments[0], ["MODERN"], getTags)).toBe(false);
    });
  });
});

// ============================================================================
// matchesPinnedFilter
// ============================================================================

describe("matchesPinnedFilter", () => {
  const getIsPinned = (doc: TestDocument) => doc.isPinned;

  describe("empty filters", () => {
    it("matches all items when filters array is empty", () => {
      expect(matchesPinnedFilter(sampleDocuments[0], [], getIsPinned)).toBe(true); // isPinned: true
      expect(matchesPinnedFilter(sampleDocuments[1], [], getIsPinned)).toBe(true); // isPinned: false
    });
  });

  describe("pinned filter", () => {
    it("matches pinned items when filter is 'pinned'", () => {
      expect(matchesPinnedFilter(sampleDocuments[0], ["pinned"], getIsPinned)).toBe(true);
      expect(matchesPinnedFilter(sampleDocuments[3], ["pinned"], getIsPinned)).toBe(true);
    });

    it("does not match non-pinned items when filter is 'pinned'", () => {
      expect(matchesPinnedFilter(sampleDocuments[1], ["pinned"], getIsPinned)).toBe(false);
      expect(matchesPinnedFilter(sampleDocuments[2], ["pinned"], getIsPinned)).toBe(false);
    });
  });

  describe("not-pinned filter", () => {
    it("matches non-pinned items when filter is 'not-pinned'", () => {
      expect(matchesPinnedFilter(sampleDocuments[1], ["not-pinned"], getIsPinned)).toBe(true);
      expect(matchesPinnedFilter(sampleDocuments[2], ["not-pinned"], getIsPinned)).toBe(true);
    });

    it("does not match pinned items when filter is 'not-pinned'", () => {
      expect(matchesPinnedFilter(sampleDocuments[0], ["not-pinned"], getIsPinned)).toBe(false);
      expect(matchesPinnedFilter(sampleDocuments[3], ["not-pinned"], getIsPinned)).toBe(false);
    });
  });

  describe("both filters (OR logic)", () => {
    it("matches all items when both filters are active", () => {
      const filters: IsPinnedFilterValue[] = ["pinned", "not-pinned"];
      expect(matchesPinnedFilter(sampleDocuments[0], filters, getIsPinned)).toBe(true);
      expect(matchesPinnedFilter(sampleDocuments[1], filters, getIsPinned)).toBe(true);
    });
  });

  describe("edge cases", () => {
    it("returns false for unknown filter values", () => {
      // Type assertion to test runtime behavior with invalid values
      const invalidFilters = ["unknown" as IsPinnedFilterValue];
      expect(matchesPinnedFilter(sampleDocuments[0], invalidFilters, getIsPinned)).toBe(false);
    });
  });
});

// ============================================================================
// sortWithPinnedFirst
// ============================================================================

describe("sortWithPinnedFirst", () => {
  const getIsPinned = (doc: TestDocument) => doc.isPinned;
  const compareByName = (a: TestDocument, b: TestDocument) => a.name.localeCompare(b.name);
  const compareByValue = (a: TestDocument, b: TestDocument) => a.value - b.value;

  describe("pinned items priority", () => {
    it("places pinned items before non-pinned items", () => {
      const result = sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByName, "asc");

      // First items should be pinned
      const pinnedItems = result.filter((doc) => doc.isPinned);
      const nonPinnedItems = result.filter((doc) => !doc.isPinned);

      // All pinned items should come before all non-pinned items
      const lastPinnedIndex = result.findIndex((doc) => !doc.isPinned) - 1;
      expect(result.slice(0, lastPinnedIndex + 1)).toEqual(expect.arrayContaining(pinnedItems));
    });

    it("pinned items come first regardless of sort direction", () => {
      const ascResult = sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByName, "asc");
      const descResult = sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByName, "desc");

      expect(ascResult[0].isPinned || ascResult[1].isPinned).toBe(true);
      expect(descResult[0].isPinned || descResult[1].isPinned).toBe(true);
    });
  });

  describe("sorting within groups", () => {
    it("sorts pinned items by compare function in ascending order", () => {
      const result = sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByName, "asc");

      const pinnedItems = result.filter((doc) => doc.isPinned);
      for (let i = 1; i < pinnedItems.length; i++) {
        expect(pinnedItems[i].name.localeCompare(pinnedItems[i - 1].name)).toBeGreaterThanOrEqual(0);
      }
    });

    it("sorts non-pinned items by compare function in ascending order", () => {
      const result = sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByName, "asc");

      const nonPinnedItems = result.filter((doc) => !doc.isPinned);
      for (let i = 1; i < nonPinnedItems.length; i++) {
        expect(nonPinnedItems[i].name.localeCompare(nonPinnedItems[i - 1].name)).toBeGreaterThanOrEqual(0);
      }
    });

    it("sorts non-pinned items by compare function in descending order", () => {
      const result = sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByName, "desc");

      const nonPinnedItems = result.filter((doc) => !doc.isPinned);
      for (let i = 1; i < nonPinnedItems.length; i++) {
        expect(nonPinnedItems[i].name.localeCompare(nonPinnedItems[i - 1].name)).toBeLessThanOrEqual(0);
      }
    });

    it("sorts by numeric value correctly", () => {
      const result = sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByValue, "asc");

      const nonPinnedItems = result.filter((doc) => !doc.isPinned);
      for (let i = 1; i < nonPinnedItems.length; i++) {
        expect(nonPinnedItems[i].value).toBeGreaterThanOrEqual(nonPinnedItems[i - 1].value);
      }
    });
  });

  describe("sort direction", () => {
    it("respects ascending direction", () => {
      const result = sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByValue, "asc");
      const nonPinned = result.filter((doc) => !doc.isPinned);

      for (let i = 1; i < nonPinned.length; i++) {
        expect(nonPinned[i].value).toBeGreaterThanOrEqual(nonPinned[i - 1].value);
      }
    });

    it("respects descending direction", () => {
      const result = sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByValue, "desc");
      const nonPinned = result.filter((doc) => !doc.isPinned);

      for (let i = 1; i < nonPinned.length; i++) {
        expect(nonPinned[i].value).toBeLessThanOrEqual(nonPinned[i - 1].value);
      }
    });
  });

  describe("immutability", () => {
    it("does not mutate the original array", () => {
      const original = [...sampleDocuments];
      const originalOrder = sampleDocuments.map((doc) => doc.id);

      sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByName, "asc");

      expect(sampleDocuments.map((doc) => doc.id)).toEqual(originalOrder);
      expect(sampleDocuments).toEqual(original);
    });

    it("returns a new array instance", () => {
      const result = sortWithPinnedFirst(sampleDocuments, getIsPinned, compareByName, "asc");
      expect(result).not.toBe(sampleDocuments);
    });
  });

  describe("edge cases", () => {
    it("handles empty array", () => {
      const result = sortWithPinnedFirst([], getIsPinned, compareByName, "asc");
      expect(result).toEqual([]);
    });

    it("handles single item array", () => {
      const single = [sampleDocuments[0]];
      const result = sortWithPinnedFirst(single, getIsPinned, compareByName, "asc");
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(single[0]);
    });

    it("handles array with only pinned items", () => {
      const pinnedOnly = sampleDocuments.filter((doc) => doc.isPinned);
      const result = sortWithPinnedFirst(pinnedOnly, getIsPinned, compareByName, "asc");

      expect(result).toHaveLength(pinnedOnly.length);
      expect(result.every((doc) => doc.isPinned)).toBe(true);
    });

    it("handles array with only non-pinned items", () => {
      const nonPinnedOnly = sampleDocuments.filter((doc) => !doc.isPinned);
      const result = sortWithPinnedFirst(nonPinnedOnly, getIsPinned, compareByName, "asc");

      expect(result).toHaveLength(nonPinnedOnly.length);
      expect(result.every((doc) => !doc.isPinned)).toBe(true);
    });
  });
});

// ============================================================================
// getUniqueOptionalStrings
// ============================================================================

describe("getUniqueOptionalStrings", () => {
  const getManufacturer = (doc: TestDocument) => doc.manufacturer;
  const getSystem = (doc: TestDocument) => doc.system;

  describe("unique value extraction", () => {
    it("returns unique values from manufacturer field", () => {
      const result = getUniqueOptionalStrings(sampleDocuments, getManufacturer);

      expect(result).toContain("Acme Corp");
      expect(result).toContain("Beta Industries");
      expect(result).toContain("Gamma LLC");
    });

    it("returns unique values without duplicates", () => {
      const result = getUniqueOptionalStrings(sampleDocuments, getManufacturer);

      // Acme Corp appears twice in sampleDocuments but should only appear once
      const acmeCount = result.filter((m) => m === "Acme Corp").length;
      expect(acmeCount).toBe(1);
    });

    it("returns values sorted alphabetically", () => {
      const result = getUniqueOptionalStrings(sampleDocuments, getManufacturer);
      const sorted = [...result].sort();
      expect(result).toEqual(sorted);
    });
  });

  describe("empty and undefined handling", () => {
    it("filters out undefined values", () => {
      const result = getUniqueOptionalStrings(sampleDocuments, getManufacturer);
      expect(result).not.toContain(undefined);
    });

    it("filters out empty string values", () => {
      const docsWithEmpty = [
        ...sampleDocuments,
        createTestDocument({ id: "empty", manufacturer: "" }),
      ];
      const result = getUniqueOptionalStrings(docsWithEmpty, getManufacturer);
      expect(result).not.toContain("");
    });

    it("returns empty array for empty input", () => {
      const result = getUniqueOptionalStrings([], getManufacturer);
      expect(result).toEqual([]);
    });

    it("returns empty array when all values are undefined", () => {
      const allUndefined = [
        createTestDocument({ manufacturer: undefined }),
        createTestDocument({ manufacturer: undefined }),
      ];
      const result = getUniqueOptionalStrings(allUndefined, getManufacturer);
      expect(result).toEqual([]);
    });
  });

  describe("different field getters", () => {
    it("works with system field", () => {
      const result = getUniqueOptionalStrings(sampleDocuments, getSystem);

      expect(result).toContain("Model A");
      expect(result).toContain("Model B");
      expect(result).toContain("System X");
      expect(result).toContain("System Y");
    });
  });
});

// ============================================================================
// getUniqueTags
// ============================================================================

describe("getUniqueTags", () => {
  const getTags = (doc: TestDocument) => doc.tags;

  describe("unique tag extraction", () => {
    it("returns all unique tags from items", () => {
      const result = getUniqueTags(sampleDocuments, getTags);

      expect(result).toContain("utility");
      expect(result).toContain("modern");
      expect(result).toContain("game");
      expect(result).toContain("retro");
      expect(result).toContain("popular");
    });

    it("returns unique tags without duplicates", () => {
      const result = getUniqueTags(sampleDocuments, getTags);

      // "utility" appears in multiple documents
      const utilityCount = result.filter((t) => t === "utility").length;
      expect(utilityCount).toBe(1);

      // "modern" appears in multiple documents
      const modernCount = result.filter((t) => t === "modern").length;
      expect(modernCount).toBe(1);
    });

    it("returns tags sorted alphabetically", () => {
      const result = getUniqueTags(sampleDocuments, getTags);
      const sorted = [...result].sort();
      expect(result).toEqual(sorted);
    });
  });

  describe("edge cases", () => {
    it("returns empty array for empty input", () => {
      const result = getUniqueTags([], getTags);
      expect(result).toEqual([]);
    });

    it("handles items with empty tags arrays", () => {
      const result = getUniqueTags([sampleDocuments[3]], getTags); // doc-4 has empty tags
      expect(result).toEqual([]);
    });

    it("handles mix of items with and without tags", () => {
      const mixedDocs = [sampleDocuments[0], sampleDocuments[3]]; // One with tags, one without
      const result = getUniqueTags(mixedDocs, getTags);

      expect(result).toContain("utility");
      expect(result).toContain("modern");
      expect(result).toHaveLength(2);
    });
  });
});

// ============================================================================
// getUniqueNumbers
// ============================================================================

describe("getUniqueNumbers", () => {
  const getValue = (doc: TestDocument) => doc.value;

  describe("unique number extraction", () => {
    it("returns all unique numeric values", () => {
      const result = getUniqueNumbers(sampleDocuments, getValue);

      expect(result).toContain(50);
      expect(result).toContain(100);
      expect(result).toContain(150);
      expect(result).toContain(200);
      expect(result).toContain(300);
    });

    it("returns values sorted in ascending order", () => {
      const result = getUniqueNumbers(sampleDocuments, getValue);

      for (let i = 1; i < result.length; i++) {
        expect(result[i]).toBeGreaterThan(result[i - 1]);
      }
    });

    it("returns unique values without duplicates", () => {
      const docsWithDuplicates = [
        createTestDocument({ value: 100 }),
        createTestDocument({ value: 100 }),
        createTestDocument({ value: 200 }),
      ];
      const result = getUniqueNumbers(docsWithDuplicates, getValue);

      expect(result).toHaveLength(2);
      expect(result).toEqual([100, 200]);
    });
  });

  describe("edge cases", () => {
    it("returns empty array for empty input", () => {
      const result = getUniqueNumbers([], getValue);
      expect(result).toEqual([]);
    });

    it("handles single item", () => {
      const single = [createTestDocument({ value: 42 })];
      const result = getUniqueNumbers(single, getValue);
      expect(result).toEqual([42]);
    });

    it("handles zero values", () => {
      const withZero = [createTestDocument({ value: 0 }), createTestDocument({ value: 10 })];
      const result = getUniqueNumbers(withZero, getValue);
      expect(result).toContain(0);
      expect(result[0]).toBe(0);
    });

    it("handles negative values", () => {
      const withNegative = [
        createTestDocument({ value: -10 }),
        createTestDocument({ value: 0 }),
        createTestDocument({ value: 10 }),
      ];
      const result = getUniqueNumbers(withNegative, getValue);
      expect(result).toEqual([-10, 0, 10]);
    });
  });
});

// ============================================================================
// getSystemsForManufacturers
// ============================================================================

describe("getSystemsForManufacturers", () => {
  const getManufacturer = (doc: TestDocument) => doc.manufacturer;
  const getSystem = (doc: TestDocument) => doc.system;

  describe("no manufacturer filter", () => {
    it("returns all systems when manufacturer filter is empty", () => {
      const result = getSystemsForManufacturers(sampleDocuments, [], getManufacturer, getSystem);

      expect(result).toContain("Model A");
      expect(result).toContain("Model B");
      expect(result).toContain("System X");
      expect(result).toContain("System Y");
    });

    it("returns systems sorted alphabetically", () => {
      const result = getSystemsForManufacturers(sampleDocuments, [], getManufacturer, getSystem);
      const sorted = [...result].sort();
      expect(result).toEqual(sorted);
    });

    it("excludes items without system value", () => {
      const result = getSystemsForManufacturers(sampleDocuments, [], getManufacturer, getSystem);
      expect(result).not.toContain(undefined);
      expect(result).not.toContain("");
    });
  });

  describe("with manufacturer filter", () => {
    it("returns only systems from selected manufacturer", () => {
      const result = getSystemsForManufacturers(sampleDocuments, ["Acme Corp"], getManufacturer, getSystem);

      expect(result).toContain("Model A");
      expect(result).toContain("Model B");
      expect(result).not.toContain("System X");
      expect(result).not.toContain("System Y");
    });

    it("returns systems from multiple selected manufacturers", () => {
      const result = getSystemsForManufacturers(
        sampleDocuments,
        ["Acme Corp", "Beta Industries"],
        getManufacturer,
        getSystem,
      );

      expect(result).toContain("Model A");
      expect(result).toContain("Model B");
      expect(result).toContain("System X");
      expect(result).not.toContain("System Y");
    });

    it("returns empty array when no items match manufacturer", () => {
      const result = getSystemsForManufacturers(sampleDocuments, ["Nonexistent"], getManufacturer, getSystem);
      expect(result).toEqual([]);
    });
  });

  describe("edge cases", () => {
    it("returns empty array for empty input", () => {
      const result = getSystemsForManufacturers([], [], getManufacturer, getSystem);
      expect(result).toEqual([]);
    });

    it("handles items where manufacturer matches but system is undefined", () => {
      const docsWithMissingSystem = [
        createTestDocument({ manufacturer: "Acme Corp", system: undefined }),
        createTestDocument({ manufacturer: "Acme Corp", system: "Model A" }),
      ];
      const result = getSystemsForManufacturers(
        docsWithMissingSystem,
        ["Acme Corp"],
        getManufacturer,
        getSystem,
      );

      expect(result).toEqual(["Model A"]);
    });

    it("handles items where system exists but manufacturer is undefined", () => {
      const docsWithMissingManufacturer = [
        createTestDocument({ manufacturer: undefined, system: "Orphan System" }),
      ];
      const result = getSystemsForManufacturers(
        docsWithMissingManufacturer,
        ["Acme Corp"],
        getManufacturer,
        getSystem,
      );

      expect(result).toEqual([]);
    });
  });
});

// ============================================================================
// removeInvalidSystemFilters
// ============================================================================

describe("removeInvalidSystemFilters", () => {
  describe("basic functionality", () => {
    it("keeps system filters that are in valid systems", () => {
      const currentFilters = ["Model A", "Model B"];
      const validSystems = ["Model A", "Model B", "System X"];
      const result = removeInvalidSystemFilters(currentFilters, validSystems);

      expect(result).toContain("Model A");
      expect(result).toContain("Model B");
      expect(result).toHaveLength(2);
    });

    it("removes system filters that are not in valid systems", () => {
      const currentFilters = ["Model A", "Removed System"];
      const validSystems = ["Model A", "Model B"];
      const result = removeInvalidSystemFilters(currentFilters, validSystems);

      expect(result).toContain("Model A");
      expect(result).not.toContain("Removed System");
      expect(result).toHaveLength(1);
    });

    it("removes all filters when none are valid", () => {
      const currentFilters = ["Invalid 1", "Invalid 2"];
      const validSystems = ["Model A", "Model B"];
      const result = removeInvalidSystemFilters(currentFilters, validSystems);

      expect(result).toEqual([]);
    });
  });

  describe("edge cases", () => {
    it("returns empty array when current filters is empty", () => {
      const result = removeInvalidSystemFilters([], ["Model A", "Model B"]);
      expect(result).toEqual([]);
    });

    it("returns empty array when valid systems is empty", () => {
      const result = removeInvalidSystemFilters(["Model A", "Model B"], []);
      expect(result).toEqual([]);
    });

    it("handles both arrays being empty", () => {
      const result = removeInvalidSystemFilters([], []);
      expect(result).toEqual([]);
    });

    it("preserves order of valid filters", () => {
      const currentFilters = ["System X", "Model A", "Model B"];
      const validSystems = ["Model A", "Model B", "System X"];
      const result = removeInvalidSystemFilters(currentFilters, validSystems);

      expect(result[0]).toBe("System X");
      expect(result[1]).toBe("Model A");
      expect(result[2]).toBe("Model B");
    });
  });
});

// ============================================================================
// countNonEmptyArrays
// ============================================================================

describe("countNonEmptyArrays", () => {
  describe("basic counting", () => {
    it("returns 0 when all arrays are empty", () => {
      expect(countNonEmptyArrays([], [], [])).toBe(0);
    });

    it("returns correct count for single non-empty array", () => {
      expect(countNonEmptyArrays([1], [], [])).toBe(1);
      expect(countNonEmptyArrays([], ["a"], [])).toBe(1);
      expect(countNonEmptyArrays([], [], [true])).toBe(1);
    });

    it("returns correct count for multiple non-empty arrays", () => {
      expect(countNonEmptyArrays([1], ["a"], [])).toBe(2);
      expect(countNonEmptyArrays([1], ["a"], [true])).toBe(3);
    });

    it("counts all non-empty arrays correctly", () => {
      expect(countNonEmptyArrays([1, 2], ["a", "b", "c"], [true], [])).toBe(3);
    });
  });

  describe("edge cases", () => {
    it("handles no arguments", () => {
      expect(countNonEmptyArrays()).toBe(0);
    });

    it("handles single empty array", () => {
      expect(countNonEmptyArrays([])).toBe(0);
    });

    it("handles single non-empty array", () => {
      expect(countNonEmptyArrays([1, 2, 3])).toBe(1);
    });

    it("handles arrays with different types", () => {
      const stringArray = ["a", "b"];
      const numberArray = [1, 2, 3];
      const objectArray = [{ id: 1 }];
      const emptyArray: unknown[] = [];

      expect(countNonEmptyArrays(stringArray, numberArray, objectArray, emptyArray)).toBe(3);
    });
  });
});

// ============================================================================
// hasAnyNonEmptyArray
// ============================================================================

describe("hasAnyNonEmptyArray", () => {
  describe("basic functionality", () => {
    it("returns false when all arrays are empty", () => {
      expect(hasAnyNonEmptyArray([], [], [])).toBe(false);
    });

    it("returns true when any array is non-empty", () => {
      expect(hasAnyNonEmptyArray([1], [], [])).toBe(true);
      expect(hasAnyNonEmptyArray([], ["a"], [])).toBe(true);
      expect(hasAnyNonEmptyArray([], [], [true])).toBe(true);
    });

    it("returns true when multiple arrays are non-empty", () => {
      expect(hasAnyNonEmptyArray([1], ["a"], [true])).toBe(true);
    });
  });

  describe("edge cases", () => {
    it("handles no arguments", () => {
      expect(hasAnyNonEmptyArray()).toBe(false);
    });

    it("handles single empty array", () => {
      expect(hasAnyNonEmptyArray([])).toBe(false);
    });

    it("handles single non-empty array", () => {
      expect(hasAnyNonEmptyArray([1])).toBe(true);
    });

    it("handles arrays with different types", () => {
      expect(hasAnyNonEmptyArray(["string"], [42], [{ key: "value" }], [])).toBe(true);
    });
  });
});

// ============================================================================
// Integration Tests
// ============================================================================

describe("Integration", () => {
  describe("cascading filters workflow", () => {
    it("filters systems based on manufacturer selection and removes invalid system filters", () => {
      const getManufacturer = (doc: TestDocument) => doc.manufacturer;
      const getSystem = (doc: TestDocument) => doc.system;

      // Initial state: no filters, all systems available
      const initialSystems = getSystemsForManufacturers(sampleDocuments, [], getManufacturer, getSystem);
      expect(initialSystems).toHaveLength(4);

      // User selects manufacturer filter
      const manufacturerFilters = ["Acme Corp"];
      const validSystems = getSystemsForManufacturers(
        sampleDocuments,
        manufacturerFilters,
        getManufacturer,
        getSystem,
      );
      expect(validSystems).toEqual(["Model A", "Model B"]);

      // User had System X selected, which is now invalid
      const currentSystemFilters = ["Model A", "System X"];
      const updatedSystemFilters = removeInvalidSystemFilters(currentSystemFilters, validSystems);

      expect(updatedSystemFilters).toEqual(["Model A"]);
      expect(updatedSystemFilters).not.toContain("System X");
    });
  });

  describe("filter state helpers integration", () => {
    it("countNonEmptyArrays and hasAnyNonEmptyArray are consistent", () => {
      const arrays1: unknown[][] = [[], [], []];
      const arrays2: unknown[][] = [[1], [], []];
      const arrays3: unknown[][] = [[1], [2], [3]];

      // When count is 0, hasAny should be false
      expect(countNonEmptyArrays(...arrays1)).toBe(0);
      expect(hasAnyNonEmptyArray(...arrays1)).toBe(false);

      // When count > 0, hasAny should be true
      expect(countNonEmptyArrays(...arrays2)).toBe(1);
      expect(hasAnyNonEmptyArray(...arrays2)).toBe(true);

      expect(countNonEmptyArrays(...arrays3)).toBe(3);
      expect(hasAnyNonEmptyArray(...arrays3)).toBe(true);
    });
  });

  describe("combined filtering and sorting", () => {
    it("filters items and sorts with pinned first", () => {
      const getManufacturer = (doc: TestDocument) => doc.manufacturer;
      const getIsPinned = (doc: TestDocument) => doc.isPinned;
      const compareByName = (a: TestDocument, b: TestDocument) => a.name.localeCompare(b.name);

      // Filter by manufacturer
      const filteredDocs = sampleDocuments.filter((doc) =>
        matchesOptionalStringFilter(doc, ["Acme Corp"], getManufacturer),
      );
      expect(filteredDocs).toHaveLength(2);

      // Sort with pinned first
      const sorted = sortWithPinnedFirst(filteredDocs, getIsPinned, compareByName, "asc");

      // First item should be pinned (Document Alpha is pinned and from Acme Corp)
      expect(sorted[0].isPinned).toBe(true);
      expect(sorted[0].name).toBe("Document Alpha");
    });
  });
});
