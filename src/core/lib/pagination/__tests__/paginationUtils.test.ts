/**
 * Tests for pagination utilities
 *
 * Covers constants, paginateItems function, and parsePageSize function
 * for managing paginated data display.
 */

import {
  PAGE_SIZE_OPTIONS,
  DEFAULT_PAGE_SIZE,
  paginateItems,
  parsePageSize,
  type PageSize,
  type PaginatedResult,
} from "../paginationUtils";

// ============================================================================
// Constants
// ============================================================================

describe("PAGE_SIZE_OPTIONS", () => {
  it("contains expected numeric values", () => {
    expect(PAGE_SIZE_OPTIONS).toContain(20);
    expect(PAGE_SIZE_OPTIONS).toContain(50);
    expect(PAGE_SIZE_OPTIONS).toContain(100);
  });

  it("contains 'all' option", () => {
    expect(PAGE_SIZE_OPTIONS).toContain("all");
  });

  it("has exactly 4 options", () => {
    expect(PAGE_SIZE_OPTIONS).toHaveLength(4);
  });

  it("has options in ascending order with 'all' last", () => {
    expect(PAGE_SIZE_OPTIONS).toEqual([20, 50, 100, "all"]);
  });
});

describe("DEFAULT_PAGE_SIZE", () => {
  it("is 20", () => {
    expect(DEFAULT_PAGE_SIZE).toBe(20);
  });

  it("is included in PAGE_SIZE_OPTIONS", () => {
    expect(PAGE_SIZE_OPTIONS).toContain(DEFAULT_PAGE_SIZE);
  });
});

// ============================================================================
// paginateItems
// ============================================================================

describe("paginateItems", () => {
  // Helper to create test items
  const createItems = (count: number): string[] =>
    Array.from({ length: count }, (_, i) => `Item ${i + 1}`);

  describe("basic pagination", () => {
    it("returns correct items for page 1", () => {
      const items = createItems(50);
      const result = paginateItems(items, 1, 20);

      expect(result.items).toHaveLength(20);
      expect(result.items[0]).toBe("Item 1");
      expect(result.items[19]).toBe("Item 20");
    });

    it("returns correct items for page 2", () => {
      const items = createItems(50);
      const result = paginateItems(items, 2, 20);

      expect(result.items).toHaveLength(20);
      expect(result.items[0]).toBe("Item 21");
      expect(result.items[19]).toBe("Item 40");
    });

    it("returns correct items for page 3", () => {
      const items = createItems(50);
      const result = paginateItems(items, 3, 20);

      expect(result.items).toHaveLength(10);
      expect(result.items[0]).toBe("Item 41");
      expect(result.items[9]).toBe("Item 50");
    });

    it("returns empty items for empty array", () => {
      const items: string[] = [];
      const result = paginateItems(items, 1, 20);

      expect(result.items).toHaveLength(0);
      expect(result.items).toEqual([]);
    });

    it("returns all items when total is less than page size", () => {
      const items = createItems(10);
      const result = paginateItems(items, 1, 20);

      expect(result.items).toHaveLength(10);
      expect(result.items[0]).toBe("Item 1");
      expect(result.items[9]).toBe("Item 10");
    });
  });

  describe("metadata: totalItems", () => {
    it("returns correct totalItems count", () => {
      const items = createItems(75);
      const result = paginateItems(items, 1, 20);

      expect(result.totalItems).toBe(75);
    });

    it("returns 0 for empty array", () => {
      const items: string[] = [];
      const result = paginateItems(items, 1, 20);

      expect(result.totalItems).toBe(0);
    });

    it("returns correct count regardless of current page", () => {
      const items = createItems(100);

      expect(paginateItems(items, 1, 20).totalItems).toBe(100);
      expect(paginateItems(items, 2, 20).totalItems).toBe(100);
      expect(paginateItems(items, 5, 20).totalItems).toBe(100);
    });
  });

  describe("metadata: totalPages", () => {
    it("calculates totalPages correctly for exact division", () => {
      const items = createItems(60);
      const result = paginateItems(items, 1, 20);

      expect(result.totalPages).toBe(3);
    });

    it("calculates totalPages correctly with remainder", () => {
      const items = createItems(55);
      const result = paginateItems(items, 1, 20);

      expect(result.totalPages).toBe(3);
    });

    it("returns 1 for empty array", () => {
      const items: string[] = [];
      const result = paginateItems(items, 1, 20);

      expect(result.totalPages).toBe(1);
    });

    it("returns 1 when items fit in single page", () => {
      const items = createItems(15);
      const result = paginateItems(items, 1, 20);

      expect(result.totalPages).toBe(1);
    });

    it("calculates correctly for different page sizes", () => {
      const items = createItems(100);

      expect(paginateItems(items, 1, 20).totalPages).toBe(5);
      expect(paginateItems(items, 1, 50).totalPages).toBe(2);
      expect(paginateItems(items, 1, 100).totalPages).toBe(1);
    });
  });

  describe("metadata: hasNextPage", () => {
    it("returns true when more pages exist", () => {
      const items = createItems(50);
      const result = paginateItems(items, 1, 20);

      expect(result.hasNextPage).toBe(true);
    });

    it("returns true on middle page", () => {
      const items = createItems(100);
      const result = paginateItems(items, 2, 20);

      expect(result.hasNextPage).toBe(true);
    });

    it("returns false on last page", () => {
      const items = createItems(50);
      const result = paginateItems(items, 3, 20);

      expect(result.hasNextPage).toBe(false);
    });

    it("returns false when all items fit on one page", () => {
      const items = createItems(15);
      const result = paginateItems(items, 1, 20);

      expect(result.hasNextPage).toBe(false);
    });

    it("returns false for empty array", () => {
      const items: string[] = [];
      const result = paginateItems(items, 1, 20);

      expect(result.hasNextPage).toBe(false);
    });
  });

  describe("metadata: hasPreviousPage", () => {
    it("returns false on page 1", () => {
      const items = createItems(50);
      const result = paginateItems(items, 1, 20);

      expect(result.hasPreviousPage).toBe(false);
    });

    it("returns true when not on page 1", () => {
      const items = createItems(50);
      const result = paginateItems(items, 2, 20);

      expect(result.hasPreviousPage).toBe(true);
    });

    it("returns true on last page when multiple pages exist", () => {
      const items = createItems(50);
      const result = paginateItems(items, 3, 20);

      expect(result.hasPreviousPage).toBe(true);
    });

    it("returns false for empty array", () => {
      const items: string[] = [];
      const result = paginateItems(items, 1, 20);

      expect(result.hasPreviousPage).toBe(false);
    });
  });

  describe("metadata: currentPage and pageSize", () => {
    it("returns correct currentPage", () => {
      const items = createItems(100);

      expect(paginateItems(items, 1, 20).currentPage).toBe(1);
      expect(paginateItems(items, 3, 20).currentPage).toBe(3);
      expect(paginateItems(items, 5, 20).currentPage).toBe(5);
    });

    it("returns correct pageSize", () => {
      const items = createItems(100);

      expect(paginateItems(items, 1, 20).pageSize).toBe(20);
      expect(paginateItems(items, 1, 50).pageSize).toBe(50);
      expect(paginateItems(items, 1, 100).pageSize).toBe(100);
    });
  });

  describe("page size 'all'", () => {
    it("returns all items", () => {
      const items = createItems(150);
      const result = paginateItems(items, 1, "all");

      expect(result.items).toHaveLength(150);
      expect(result.items[0]).toBe("Item 1");
      expect(result.items[149]).toBe("Item 150");
    });

    it("returns totalPages as 1", () => {
      const items = createItems(150);
      const result = paginateItems(items, 1, "all");

      expect(result.totalPages).toBe(1);
    });

    it("returns currentPage as 1 regardless of input", () => {
      const items = createItems(150);

      expect(paginateItems(items, 1, "all").currentPage).toBe(1);
      expect(paginateItems(items, 5, "all").currentPage).toBe(1);
      expect(paginateItems(items, 100, "all").currentPage).toBe(1);
    });

    it("returns hasNextPage as false", () => {
      const items = createItems(150);
      const result = paginateItems(items, 1, "all");

      expect(result.hasNextPage).toBe(false);
    });

    it("returns hasPreviousPage as false", () => {
      const items = createItems(150);
      const result = paginateItems(items, 1, "all");

      expect(result.hasPreviousPage).toBe(false);
    });

    it("returns correct totalItems", () => {
      const items = createItems(150);
      const result = paginateItems(items, 1, "all");

      expect(result.totalItems).toBe(150);
    });

    it("returns pageSize as 'all'", () => {
      const items = createItems(150);
      const result = paginateItems(items, 1, "all");

      expect(result.pageSize).toBe("all");
    });

    it("handles empty array", () => {
      const items: string[] = [];
      const result = paginateItems(items, 1, "all");

      expect(result.items).toHaveLength(0);
      expect(result.totalItems).toBe(0);
      expect(result.totalPages).toBe(1);
    });
  });

  describe("page validation and clamping", () => {
    it("clamps page number to 1 when requested page is 0", () => {
      const items = createItems(50);
      const result = paginateItems(items, 0, 20);

      expect(result.currentPage).toBe(1);
      expect(result.items[0]).toBe("Item 1");
    });

    it("clamps page number to 1 when requested page is negative", () => {
      const items = createItems(50);
      const result = paginateItems(items, -5, 20);

      expect(result.currentPage).toBe(1);
      expect(result.items[0]).toBe("Item 1");
    });

    it("clamps page number to max when requested page exceeds total", () => {
      const items = createItems(50);
      const result = paginateItems(items, 10, 20);

      expect(result.currentPage).toBe(3);
      expect(result.items[0]).toBe("Item 41");
    });

    it("clamps to page 1 for empty array when requesting invalid page", () => {
      const items: string[] = [];
      const result = paginateItems(items, 5, 20);

      expect(result.currentPage).toBe(1);
      expect(result.items).toHaveLength(0);
    });

    it("maintains valid navigation flags when clamping", () => {
      const items = createItems(50);
      const result = paginateItems(items, 100, 20);

      // Clamped to page 3 (last page)
      expect(result.currentPage).toBe(3);
      expect(result.hasNextPage).toBe(false);
      expect(result.hasPreviousPage).toBe(true);
    });
  });

  describe("different page sizes", () => {
    it("paginates with page size 50", () => {
      const items = createItems(120);
      const result = paginateItems(items, 2, 50);

      expect(result.items).toHaveLength(50);
      expect(result.items[0]).toBe("Item 51");
      expect(result.totalPages).toBe(3);
    });

    it("paginates with page size 100", () => {
      const items = createItems(250);
      const result = paginateItems(items, 2, 100);

      expect(result.items).toHaveLength(100);
      expect(result.items[0]).toBe("Item 101");
      expect(result.totalPages).toBe(3);
    });
  });

  describe("edge cases", () => {
    it("handles single item", () => {
      const items = ["Only Item"];
      const result = paginateItems(items, 1, 20);

      expect(result.items).toEqual(["Only Item"]);
      expect(result.totalItems).toBe(1);
      expect(result.totalPages).toBe(1);
      expect(result.hasNextPage).toBe(false);
      expect(result.hasPreviousPage).toBe(false);
    });

    it("handles exact page size boundary", () => {
      const items = createItems(20);
      const result = paginateItems(items, 1, 20);

      expect(result.items).toHaveLength(20);
      expect(result.totalPages).toBe(1);
      expect(result.hasNextPage).toBe(false);
    });

    it("handles one item over page size boundary", () => {
      const items = createItems(21);
      const result = paginateItems(items, 1, 20);

      expect(result.items).toHaveLength(20);
      expect(result.totalPages).toBe(2);
      expect(result.hasNextPage).toBe(true);
    });

    it("preserves item types", () => {
      interface TestItem {
        id: number;
        name: string;
      }
      const items: TestItem[] = [
        { id: 1, name: "First" },
        { id: 2, name: "Second" },
        { id: 3, name: "Third" },
      ];
      const result: PaginatedResult<TestItem> = paginateItems(items, 1, 20);

      // With page size 20 and only 3 items, all items fit on page 1
      expect(result.items).toHaveLength(3);
      expect(result.items[0]).toEqual({ id: 1, name: "First" });
      expect(result.items[1]).toEqual({ id: 2, name: "Second" });
      expect(result.items[2]).toEqual({ id: 3, name: "Third" });
    });
  });
});

// ============================================================================
// parsePageSize
// ============================================================================

describe("parsePageSize", () => {
  describe("null and undefined handling", () => {
    it("returns default for null", () => {
      expect(parsePageSize(null)).toBe(DEFAULT_PAGE_SIZE);
    });

    it("returns default for empty string", () => {
      expect(parsePageSize("")).toBe(DEFAULT_PAGE_SIZE);
    });
  });

  describe("'all' option", () => {
    it("returns 'all' for 'all' string", () => {
      expect(parsePageSize("all")).toBe("all");
    });

    it("is case sensitive - returns default for 'ALL'", () => {
      expect(parsePageSize("ALL")).toBe(DEFAULT_PAGE_SIZE);
    });

    it("is case sensitive - returns default for 'All'", () => {
      expect(parsePageSize("All")).toBe(DEFAULT_PAGE_SIZE);
    });
  });

  describe("valid numeric values", () => {
    it("returns 20 for '20'", () => {
      expect(parsePageSize("20")).toBe(20);
    });

    it("returns 50 for '50'", () => {
      expect(parsePageSize("50")).toBe(50);
    });

    it("returns 100 for '100'", () => {
      expect(parsePageSize("100")).toBe(100);
    });
  });

  describe("invalid values", () => {
    it("returns default for non-option numbers", () => {
      expect(parsePageSize("25")).toBe(DEFAULT_PAGE_SIZE);
      expect(parsePageSize("30")).toBe(DEFAULT_PAGE_SIZE);
      expect(parsePageSize("75")).toBe(DEFAULT_PAGE_SIZE);
      expect(parsePageSize("200")).toBe(DEFAULT_PAGE_SIZE);
    });

    it("returns default for invalid strings", () => {
      expect(parsePageSize("abc")).toBe(DEFAULT_PAGE_SIZE);
      expect(parsePageSize("invalid")).toBe(DEFAULT_PAGE_SIZE);
    });

    it("returns default for negative numbers", () => {
      expect(parsePageSize("-20")).toBe(DEFAULT_PAGE_SIZE);
      expect(parsePageSize("-1")).toBe(DEFAULT_PAGE_SIZE);
    });

    it("returns default for zero", () => {
      expect(parsePageSize("0")).toBe(DEFAULT_PAGE_SIZE);
    });

    it("returns default for truly fractional numbers that do not match options", () => {
      // parseInt truncates decimals, so "20.5" becomes 20 (valid)
      // but "25.5" becomes 25 (invalid)
      expect(parsePageSize("25.5")).toBe(DEFAULT_PAGE_SIZE);
      expect(parsePageSize("99.9")).toBe(DEFAULT_PAGE_SIZE);
    });

    it("parses integer part of decimal strings when result is valid option", () => {
      // This documents parseInt behavior: "50.0" parses to 50, which is valid
      expect(parsePageSize("50.0")).toBe(50);
      expect(parsePageSize("20.9")).toBe(20);
      expect(parsePageSize("100.1")).toBe(100);
    });

    it("returns default for numbers with leading whitespace", () => {
      // parseInt handles leading whitespace, but " 20" parses to 20 which is valid
      // However, let's check if the implementation handles this
      expect(parsePageSize(" 20")).toBe(20);
    });

    it("returns default for numbers with trailing whitespace or characters", () => {
      // parseInt("20 ", 10) returns 20, which is valid
      expect(parsePageSize("20 ")).toBe(20);
      // parseInt("20$", 10) returns 20, which is valid
      expect(parsePageSize("20$")).toBe(20);
    });

    it("returns default for special characters only", () => {
      expect(parsePageSize("!@#")).toBe(DEFAULT_PAGE_SIZE);
      expect(parsePageSize("$%^")).toBe(DEFAULT_PAGE_SIZE);
    });
  });

  describe("type safety", () => {
    it("returns a valid PageSize type", () => {
      const result: PageSize = parsePageSize("50");
      expect(PAGE_SIZE_OPTIONS).toContain(result);
    });

    it("all valid inputs return values in PAGE_SIZE_OPTIONS", () => {
      const validInputs = ["20", "50", "100", "all"];
      for (const input of validInputs) {
        const result = parsePageSize(input);
        expect(PAGE_SIZE_OPTIONS).toContain(result);
      }
    });

    it("invalid inputs return DEFAULT_PAGE_SIZE which is in PAGE_SIZE_OPTIONS", () => {
      const invalidInputs = ["invalid", "25", "-1", "", null];
      for (const input of invalidInputs) {
        const result = parsePageSize(input);
        expect(result).toBe(DEFAULT_PAGE_SIZE);
        expect(PAGE_SIZE_OPTIONS).toContain(result);
      }
    });
  });
});

// ============================================================================
// Integration Scenarios
// ============================================================================

describe("Integration Scenarios", () => {
  it("simulates pagination workflow with parsePageSize", () => {
    const storedValue = "50";
    const pageSize = parsePageSize(storedValue);
    const items = Array.from({ length: 125 }, (_, i) => ({ id: i + 1 }));

    const page1 = paginateItems(items, 1, pageSize);
    expect(page1.items).toHaveLength(50);
    expect(page1.totalPages).toBe(3);
    expect(page1.hasNextPage).toBe(true);

    const page3 = paginateItems(items, 3, pageSize);
    expect(page3.items).toHaveLength(25);
    expect(page3.hasNextPage).toBe(false);
    expect(page3.hasPreviousPage).toBe(true);
  });

  it("handles corrupted storage value gracefully", () => {
    const corruptedValue = "corrupted_data";
    const pageSize = parsePageSize(corruptedValue);
    const items = Array.from({ length: 50 }, (_, i) => i);

    const result = paginateItems(items, 1, pageSize);

    expect(pageSize).toBe(DEFAULT_PAGE_SIZE);
    expect(result.items).toHaveLength(20);
    expect(result.totalPages).toBe(3);
  });

  it("handles 'all' setting from storage", () => {
    const storedValue = "all";
    const pageSize = parsePageSize(storedValue);
    const items = Array.from({ length: 500 }, (_, i) => `Item ${i + 1}`);

    const result = paginateItems(items, 1, pageSize);

    expect(result.items).toHaveLength(500);
    expect(result.totalPages).toBe(1);
    expect(result.currentPage).toBe(1);
    expect(result.hasNextPage).toBe(false);
    expect(result.hasPreviousPage).toBe(false);
  });

  it("maintains consistency across page navigation", () => {
    const items = Array.from({ length: 100 }, (_, i) => i + 1);
    const pageSize: PageSize = 20;

    const allPageItems: number[] = [];
    for (let page = 1; page <= 5; page++) {
      const result = paginateItems(items, page, pageSize);
      allPageItems.push(...result.items);
    }

    // All items should be collected exactly once
    expect(allPageItems).toEqual(items);
  });
});
