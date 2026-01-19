/**
 * Tests for filter helper utilities
 *
 * Covers createFilterStateChecker factory function and generic
 * filter state checking utilities.
 */

import {
  createFilterStateChecker,
  hasAnyActiveFilters,
  countActiveFilters,
  createEmptyFilterState,
  type FilterStateObject,
} from "../filterHelpers";

// ============================================================================
// Test Types
// ============================================================================

interface TestFilterState extends FilterStateObject {
  searchQuery: string;
  categoryFilters: string[];
  tagFilters: string[];
  sizeFilters: number[];
}

interface SimpleFilterState extends FilterStateObject {
  searchQuery: string;
  statusFilters: string[];
}

// ============================================================================
// createFilterStateChecker
// ============================================================================

describe("createFilterStateChecker", () => {
  const allKeys: (keyof TestFilterState)[] = [
    "searchQuery",
    "categoryFilters",
    "tagFilters",
    "sizeFilters",
  ];

  const { hasActiveFilters, hasActiveDropdownFilters, countActiveDropdownFilters } =
    createFilterStateChecker<TestFilterState>(allKeys, "searchQuery");

  const emptyState: TestFilterState = {
    searchQuery: "",
    categoryFilters: [],
    tagFilters: [],
    sizeFilters: [],
  };

  describe("hasActiveFilters", () => {
    it("returns false when all filters are empty", () => {
      expect(hasActiveFilters(emptyState)).toBe(false);
    });

    it("returns true when search query has value", () => {
      const state: TestFilterState = {
        ...emptyState,
        searchQuery: "test query",
      };
      expect(hasActiveFilters(state)).toBe(true);
    });

    it("returns true when search query has whitespace only", () => {
      const state: TestFilterState = {
        ...emptyState,
        searchQuery: "   ",
      };
      // Whitespace is still a non-empty string
      expect(hasActiveFilters(state)).toBe(true);
    });

    it("returns true when array filter has values", () => {
      const state: TestFilterState = {
        ...emptyState,
        categoryFilters: ["category1"],
      };
      expect(hasActiveFilters(state)).toBe(true);
    });

    it("returns true when multiple array filters have values", () => {
      const state: TestFilterState = {
        ...emptyState,
        categoryFilters: ["category1"],
        tagFilters: ["tag1", "tag2"],
        sizeFilters: [8, 16],
      };
      expect(hasActiveFilters(state)).toBe(true);
    });

    it("returns true when numeric array filter has values", () => {
      const state: TestFilterState = {
        ...emptyState,
        sizeFilters: [8],
      };
      expect(hasActiveFilters(state)).toBe(true);
    });

    it("returns true when both search query and array filters have values", () => {
      const state: TestFilterState = {
        ...emptyState,
        searchQuery: "search term",
        categoryFilters: ["category1"],
      };
      expect(hasActiveFilters(state)).toBe(true);
    });
  });

  describe("hasActiveDropdownFilters", () => {
    it("returns false when all filters are empty", () => {
      expect(hasActiveDropdownFilters(emptyState)).toBe(false);
    });

    it("returns false when only search query has value", () => {
      const state: TestFilterState = {
        ...emptyState,
        searchQuery: "test query",
      };
      expect(hasActiveDropdownFilters(state)).toBe(false);
    });

    it("returns true when array filter has values", () => {
      const state: TestFilterState = {
        ...emptyState,
        categoryFilters: ["category1"],
      };
      expect(hasActiveDropdownFilters(state)).toBe(true);
    });

    it("returns true when multiple array filters have values", () => {
      const state: TestFilterState = {
        ...emptyState,
        categoryFilters: ["category1"],
        tagFilters: ["tag1"],
      };
      expect(hasActiveDropdownFilters(state)).toBe(true);
    });

    it("excludes search query from check even when it has value", () => {
      const state: TestFilterState = {
        ...emptyState,
        searchQuery: "long search query",
        categoryFilters: [],
      };
      expect(hasActiveDropdownFilters(state)).toBe(false);
    });

    it("returns true when array filter has values and search query also has value", () => {
      const state: TestFilterState = {
        ...emptyState,
        searchQuery: "test",
        categoryFilters: ["category1"],
      };
      expect(hasActiveDropdownFilters(state)).toBe(true);
    });
  });

  describe("countActiveDropdownFilters", () => {
    it("returns 0 when all filters are empty", () => {
      expect(countActiveDropdownFilters(emptyState)).toBe(0);
    });

    it("returns 0 when only search query has value", () => {
      const state: TestFilterState = {
        ...emptyState,
        searchQuery: "test query",
      };
      expect(countActiveDropdownFilters(state)).toBe(0);
    });

    it("returns 1 when one array filter has values", () => {
      const state: TestFilterState = {
        ...emptyState,
        categoryFilters: ["category1", "category2"],
      };
      expect(countActiveDropdownFilters(state)).toBe(1);
    });

    it("returns 2 when two array filters have values", () => {
      const state: TestFilterState = {
        ...emptyState,
        categoryFilters: ["category1"],
        tagFilters: ["tag1"],
      };
      expect(countActiveDropdownFilters(state)).toBe(2);
    });

    it("returns 3 when three array filters have values", () => {
      const state: TestFilterState = {
        ...emptyState,
        categoryFilters: ["category1"],
        tagFilters: ["tag1", "tag2"],
        sizeFilters: [8],
      };
      expect(countActiveDropdownFilters(state)).toBe(3);
    });

    it("counts array filters regardless of array length", () => {
      const state: TestFilterState = {
        ...emptyState,
        categoryFilters: ["a", "b", "c", "d", "e"],
        tagFilters: ["x"],
      };
      // Counts categories (filter is active, not how many items)
      expect(countActiveDropdownFilters(state)).toBe(2);
    });

    it("excludes search query from count", () => {
      const state: TestFilterState = {
        searchQuery: "test query",
        categoryFilters: ["category1"],
        tagFilters: ["tag1"],
        sizeFilters: [],
      };
      // Only categoryFilters and tagFilters are counted
      expect(countActiveDropdownFilters(state)).toBe(2);
    });
  });

  describe("default searchQueryKey", () => {
    it("uses searchQuery as default key when not specified", () => {
      const { hasActiveFilters: checkActive, hasActiveDropdownFilters: checkDropdown } =
        createFilterStateChecker<TestFilterState>(allKeys);

      const stateWithSearch: TestFilterState = {
        ...emptyState,
        searchQuery: "test",
      };

      expect(checkActive(stateWithSearch)).toBe(true);
      expect(checkDropdown(stateWithSearch)).toBe(false);
    });
  });

  describe("custom searchQueryKey", () => {
    interface CustomFilterState extends FilterStateObject {
      query: string;
      filters: string[];
    }

    it("respects custom search query key", () => {
      const customKeys: (keyof CustomFilterState)[] = ["query", "filters"];
      const { hasActiveFilters: checkActive, hasActiveDropdownFilters: checkDropdown } =
        createFilterStateChecker<CustomFilterState>(customKeys, "query");

      const stateWithQuery: CustomFilterState = {
        query: "test",
        filters: [],
      };

      expect(checkActive(stateWithQuery)).toBe(true);
      expect(checkDropdown(stateWithQuery)).toBe(false);
    });
  });
});

// ============================================================================
// hasAnyActiveFilters
// ============================================================================

describe("hasAnyActiveFilters", () => {
  const testState: TestFilterState = {
    searchQuery: "",
    categoryFilters: [],
    tagFilters: [],
    sizeFilters: [],
  };

  it("returns false when all specified keys are empty", () => {
    const keys: (keyof TestFilterState)[] = [
      "searchQuery",
      "categoryFilters",
      "tagFilters",
    ];
    expect(hasAnyActiveFilters(testState, keys)).toBe(false);
  });

  it("returns true when any key has value", () => {
    const state: TestFilterState = {
      ...testState,
      categoryFilters: ["category1"],
    };
    const keys: (keyof TestFilterState)[] = [
      "searchQuery",
      "categoryFilters",
      "tagFilters",
    ];
    expect(hasAnyActiveFilters(state, keys)).toBe(true);
  });

  it("returns true when string key has value", () => {
    const state: TestFilterState = {
      ...testState,
      searchQuery: "test",
    };
    const keys: (keyof TestFilterState)[] = ["searchQuery"];
    expect(hasAnyActiveFilters(state, keys)).toBe(true);
  });

  it("returns true when array key has values", () => {
    const state: TestFilterState = {
      ...testState,
      sizeFilters: [8, 16],
    };
    const keys: (keyof TestFilterState)[] = ["sizeFilters"];
    expect(hasAnyActiveFilters(state, keys)).toBe(true);
  });

  it("only checks specified keys", () => {
    const state: TestFilterState = {
      ...testState,
      categoryFilters: ["category1"],
    };
    // Only check searchQuery and tagFilters, not categoryFilters
    const keys: (keyof TestFilterState)[] = ["searchQuery", "tagFilters"];
    expect(hasAnyActiveFilters(state, keys)).toBe(false);
  });

  it("returns false for empty keys array", () => {
    const state: TestFilterState = {
      ...testState,
      searchQuery: "test",
      categoryFilters: ["category1"],
    };
    expect(hasAnyActiveFilters(state, [])).toBe(false);
  });

  it("works with mixed string and array values", () => {
    const state: TestFilterState = {
      searchQuery: "test",
      categoryFilters: [],
      tagFilters: ["tag1"],
      sizeFilters: [],
    };
    const keys: (keyof TestFilterState)[] = [
      "searchQuery",
      "categoryFilters",
      "tagFilters",
      "sizeFilters",
    ];
    expect(hasAnyActiveFilters(state, keys)).toBe(true);
  });
});

// ============================================================================
// countActiveFilters
// ============================================================================

describe("countActiveFilters", () => {
  const testState: TestFilterState = {
    searchQuery: "",
    categoryFilters: [],
    tagFilters: [],
    sizeFilters: [],
  };

  it("returns 0 when all specified keys are empty", () => {
    const keys: (keyof TestFilterState)[] = [
      "searchQuery",
      "categoryFilters",
      "tagFilters",
    ];
    expect(countActiveFilters(testState, keys)).toBe(0);
  });

  it("returns correct count for active filters", () => {
    const state: TestFilterState = {
      searchQuery: "test",
      categoryFilters: ["category1"],
      tagFilters: [],
      sizeFilters: [8],
    };
    const keys: (keyof TestFilterState)[] = [
      "searchQuery",
      "categoryFilters",
      "tagFilters",
      "sizeFilters",
    ];
    expect(countActiveFilters(state, keys)).toBe(3);
  });

  it("returns 0 for empty keys array", () => {
    const state: TestFilterState = {
      searchQuery: "test",
      categoryFilters: ["category1"],
      tagFilters: ["tag1"],
      sizeFilters: [8],
    };
    expect(countActiveFilters(state, [])).toBe(0);
  });

  it("only counts specified keys", () => {
    const state: TestFilterState = {
      searchQuery: "test",
      categoryFilters: ["category1"],
      tagFilters: ["tag1"],
      sizeFilters: [8],
    };
    // Only check categoryFilters
    const keys: (keyof TestFilterState)[] = ["categoryFilters"];
    expect(countActiveFilters(state, keys)).toBe(1);
  });

  it("counts each active filter category once regardless of array length", () => {
    const state: TestFilterState = {
      searchQuery: "",
      categoryFilters: ["a", "b", "c", "d"],
      tagFilters: ["x", "y"],
      sizeFilters: [8, 16, 32],
    };
    const keys: (keyof TestFilterState)[] = [
      "categoryFilters",
      "tagFilters",
      "sizeFilters",
    ];
    // 3 active filter categories, not 9 total items
    expect(countActiveFilters(state, keys)).toBe(3);
  });

  it("counts string filters as one when active", () => {
    const state: TestFilterState = {
      searchQuery: "a very long search query",
      categoryFilters: [],
      tagFilters: [],
      sizeFilters: [],
    };
    const keys: (keyof TestFilterState)[] = ["searchQuery"];
    expect(countActiveFilters(state, keys)).toBe(1);
  });
});

// ============================================================================
// createEmptyFilterState
// ============================================================================

describe("createEmptyFilterState", () => {
  it("creates empty arrays for array keys", () => {
    const arrayKeys: (keyof TestFilterState)[] = [
      "categoryFilters",
      "tagFilters",
      "sizeFilters",
    ];
    const result = createEmptyFilterState<TestFilterState>(arrayKeys);

    expect(result.categoryFilters).toEqual([]);
    expect(result.tagFilters).toEqual([]);
    expect(result.sizeFilters).toEqual([]);
  });

  it("creates empty strings for string keys", () => {
    const arrayKeys: (keyof TestFilterState)[] = [
      "categoryFilters",
      "tagFilters",
    ];
    const stringKeys: (keyof TestFilterState)[] = ["searchQuery"];
    const result = createEmptyFilterState<TestFilterState>(arrayKeys, stringKeys);

    expect(result.searchQuery).toBe("");
  });

  it("uses searchQuery as default string key", () => {
    const arrayKeys: (keyof SimpleFilterState)[] = ["statusFilters"];
    const result = createEmptyFilterState<SimpleFilterState>(arrayKeys);

    expect(result.searchQuery).toBe("");
    expect(result.statusFilters).toEqual([]);
  });

  it("supports multiple string keys", () => {
    interface MultiStringFilterState extends FilterStateObject {
      searchQuery: string;
      nameFilter: string;
      descriptionFilter: string;
      categoryFilters: string[];
    }

    const arrayKeys: (keyof MultiStringFilterState)[] = ["categoryFilters"];
    const stringKeys: (keyof MultiStringFilterState)[] = [
      "searchQuery",
      "nameFilter",
      "descriptionFilter",
    ];
    const result = createEmptyFilterState<MultiStringFilterState>(
      arrayKeys,
      stringKeys
    );

    expect(result.searchQuery).toBe("");
    expect(result.nameFilter).toBe("");
    expect(result.descriptionFilter).toBe("");
    expect(result.categoryFilters).toEqual([]);
  });

  it("returns a new object each time", () => {
    const arrayKeys: (keyof TestFilterState)[] = ["categoryFilters"];
    const result1 = createEmptyFilterState<TestFilterState>(arrayKeys);
    const result2 = createEmptyFilterState<TestFilterState>(arrayKeys);

    expect(result1).not.toBe(result2);
  });

  it("returns new arrays each time", () => {
    const arrayKeys: (keyof TestFilterState)[] = ["categoryFilters"];
    const result1 = createEmptyFilterState<TestFilterState>(arrayKeys);
    const result2 = createEmptyFilterState<TestFilterState>(arrayKeys);

    expect(result1.categoryFilters).not.toBe(result2.categoryFilters);
  });

  it("handles empty array keys", () => {
    interface StringOnlyFilterState extends FilterStateObject {
      searchQuery: string;
    }

    const result = createEmptyFilterState<StringOnlyFilterState>(
      [],
      ["searchQuery"]
    );

    expect(result.searchQuery).toBe("");
  });

  it("handles empty string keys with no default", () => {
    interface ArrayOnlyFilterState extends FilterStateObject {
      categoryFilters: string[];
    }

    const result = createEmptyFilterState<ArrayOnlyFilterState>(
      ["categoryFilters"],
      []
    );

    expect(result.categoryFilters).toEqual([]);
    // searchQuery is not in the type, so it won't be added
    expect((result as FilterStateObject).searchQuery).toBeUndefined();
  });
});

// ============================================================================
// Edge Cases and Integration
// ============================================================================

describe("Edge Cases", () => {
  it("handles filter state with only one key", () => {
    interface SingleFilterState extends FilterStateObject {
      items: string[];
    }

    const keys: (keyof SingleFilterState)[] = ["items"];
    const { hasActiveFilters } = createFilterStateChecker<SingleFilterState>(
      keys,
      "items" as keyof SingleFilterState
    );

    expect(hasActiveFilters({ items: [] })).toBe(false);
    expect(hasActiveFilters({ items: ["item1"] })).toBe(true);
  });

  it("handles numeric array filters correctly", () => {
    interface NumericFilterState extends FilterStateObject {
      searchQuery: string;
      widthFilters: number[];
      heightFilters: number[];
    }

    const keys: (keyof NumericFilterState)[] = [
      "searchQuery",
      "widthFilters",
      "heightFilters",
    ];
    const { countActiveDropdownFilters } =
      createFilterStateChecker<NumericFilterState>(keys);

    const state: NumericFilterState = {
      searchQuery: "",
      widthFilters: [8, 16],
      heightFilters: [8],
    };

    expect(countActiveDropdownFilters(state)).toBe(2);
  });

  it("handles filter state with many keys", () => {
    interface LargeFilterState extends FilterStateObject {
      searchQuery: string;
      filter1: string[];
      filter2: string[];
      filter3: string[];
      filter4: string[];
      filter5: string[];
      filter6: string[];
      filter7: string[];
      filter8: string[];
      filter9: string[];
      filter10: string[];
    }

    const keys: (keyof LargeFilterState)[] = [
      "searchQuery",
      "filter1",
      "filter2",
      "filter3",
      "filter4",
      "filter5",
      "filter6",
      "filter7",
      "filter8",
      "filter9",
      "filter10",
    ];

    const { hasActiveFilters, countActiveDropdownFilters } =
      createFilterStateChecker<LargeFilterState>(keys);

    const emptyState: LargeFilterState = {
      searchQuery: "",
      filter1: [],
      filter2: [],
      filter3: [],
      filter4: [],
      filter5: [],
      filter6: [],
      filter7: [],
      filter8: [],
      filter9: [],
      filter10: [],
    };

    expect(hasActiveFilters(emptyState)).toBe(false);
    expect(countActiveDropdownFilters(emptyState)).toBe(0);

    const partialState: LargeFilterState = {
      ...emptyState,
      filter3: ["value"],
      filter7: ["value"],
      filter10: ["value"],
    };

    expect(hasActiveFilters(partialState)).toBe(true);
    expect(countActiveDropdownFilters(partialState)).toBe(3);
  });

  it("handles arrays with falsy values correctly", () => {
    const state: TestFilterState = {
      searchQuery: "",
      categoryFilters: ["", "valid"], // Contains empty string
      tagFilters: [],
      sizeFilters: [0], // Contains zero
    };

    const keys: (keyof TestFilterState)[] = ["categoryFilters", "sizeFilters"];
    expect(hasAnyActiveFilters(state, keys)).toBe(true);
    expect(countActiveFilters(state, keys)).toBe(2);
  });

  it("is deterministic across multiple calls", () => {
    const state: TestFilterState = {
      searchQuery: "test",
      categoryFilters: ["category1"],
      tagFilters: ["tag1", "tag2"],
      sizeFilters: [8],
    };

    const keys: (keyof TestFilterState)[] = [
      "searchQuery",
      "categoryFilters",
      "tagFilters",
      "sizeFilters",
    ];

    const { hasActiveFilters, countActiveDropdownFilters } =
      createFilterStateChecker<TestFilterState>(keys);

    // Call multiple times
    const results = Array.from({ length: 10 }, () => ({
      hasActive: hasActiveFilters(state),
      dropdownCount: countActiveDropdownFilters(state),
    }));

    // All results should be identical
    expect(results.every((r) => r.hasActive === true)).toBe(true);
    expect(results.every((r) => r.dropdownCount === 3)).toBe(true);
  });
});
