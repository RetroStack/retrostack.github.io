/**
 * Tests for base filter state utilities
 */

import {
  createEmptyBaseFilterState,
  BASE_FILTER_ARRAY_KEYS,
  hasActiveBaseFilters,
  hasActiveBaseDropdownFilters,
  countActiveBaseDropdownFilters,
  type BaseLibraryFilterState,
} from "../filterState";

describe("createEmptyBaseFilterState", () => {
  it("returns object with all expected keys", () => {
    const state = createEmptyBaseFilterState();

    expect(state).toHaveProperty("searchQuery");
    expect(state).toHaveProperty("manufacturerFilters");
    expect(state).toHaveProperty("systemFilters");
    expect(state).toHaveProperty("chipFilters");
    expect(state).toHaveProperty("localeFilters");
    expect(state).toHaveProperty("tagFilters");
    expect(state).toHaveProperty("sourceFilters");
    expect(state).toHaveProperty("isPinnedFilters");
  });

  it("has searchQuery as empty string", () => {
    const state = createEmptyBaseFilterState();

    expect(state.searchQuery).toBe("");
  });

  it("has all array filters as empty arrays", () => {
    const state = createEmptyBaseFilterState();

    expect(state.manufacturerFilters).toEqual([]);
    expect(state.systemFilters).toEqual([]);
    expect(state.chipFilters).toEqual([]);
    expect(state.localeFilters).toEqual([]);
    expect(state.tagFilters).toEqual([]);
    expect(state.sourceFilters).toEqual([]);
    expect(state.isPinnedFilters).toEqual([]);
  });

  it("returns a new object each time", () => {
    const state1 = createEmptyBaseFilterState();
    const state2 = createEmptyBaseFilterState();

    expect(state1).not.toBe(state2);
    expect(state1.manufacturerFilters).not.toBe(state2.manufacturerFilters);
  });
});

describe("BASE_FILTER_ARRAY_KEYS", () => {
  it("contains all 7 array filter keys", () => {
    expect(BASE_FILTER_ARRAY_KEYS).toHaveLength(7);
  });

  it("contains manufacturerFilters", () => {
    expect(BASE_FILTER_ARRAY_KEYS).toContain("manufacturerFilters");
  });

  it("contains systemFilters", () => {
    expect(BASE_FILTER_ARRAY_KEYS).toContain("systemFilters");
  });

  it("contains chipFilters", () => {
    expect(BASE_FILTER_ARRAY_KEYS).toContain("chipFilters");
  });

  it("contains localeFilters", () => {
    expect(BASE_FILTER_ARRAY_KEYS).toContain("localeFilters");
  });

  it("contains tagFilters", () => {
    expect(BASE_FILTER_ARRAY_KEYS).toContain("tagFilters");
  });

  it("contains sourceFilters", () => {
    expect(BASE_FILTER_ARRAY_KEYS).toContain("sourceFilters");
  });

  it("contains isPinnedFilters", () => {
    expect(BASE_FILTER_ARRAY_KEYS).toContain("isPinnedFilters");
  });

  it("does not include searchQuery", () => {
    expect(BASE_FILTER_ARRAY_KEYS).not.toContain("searchQuery");
  });
});

describe("hasActiveBaseFilters", () => {
  it("returns false when all filters are empty", () => {
    const filters = createEmptyBaseFilterState();

    expect(hasActiveBaseFilters(filters)).toBe(false);
  });

  it("returns true for non-empty searchQuery", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      searchQuery: "commodore",
    };

    expect(hasActiveBaseFilters(filters)).toBe(true);
  });

  it("returns true for non-empty manufacturerFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      manufacturerFilters: ["Commodore"],
    };

    expect(hasActiveBaseFilters(filters)).toBe(true);
  });

  it("returns true for non-empty systemFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      systemFilters: ["C64"],
    };

    expect(hasActiveBaseFilters(filters)).toBe(true);
  });

  it("returns true for non-empty chipFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      chipFilters: ["MOS 901225-01"],
    };

    expect(hasActiveBaseFilters(filters)).toBe(true);
  });

  it("returns true for non-empty localeFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      localeFilters: ["US"],
    };

    expect(hasActiveBaseFilters(filters)).toBe(true);
  });

  it("returns true for non-empty tagFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      tagFilters: ["vintage"],
    };

    expect(hasActiveBaseFilters(filters)).toBe(true);
  });

  it("returns true for non-empty sourceFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      sourceFilters: ["MAME"],
    };

    expect(hasActiveBaseFilters(filters)).toBe(true);
  });

  it("returns true for non-empty isPinnedFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      isPinnedFilters: ["pinned"],
    };

    expect(hasActiveBaseFilters(filters)).toBe(true);
  });

  it("returns true when multiple filters are active", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      searchQuery: "retro",
      manufacturerFilters: ["Atari", "Commodore"],
      systemFilters: ["C64"],
    };

    expect(hasActiveBaseFilters(filters)).toBe(true);
  });
});

describe("hasActiveBaseDropdownFilters", () => {
  it("returns false when all filters are empty", () => {
    const filters = createEmptyBaseFilterState();

    expect(hasActiveBaseDropdownFilters(filters)).toBe(false);
  });

  it("returns false when only searchQuery has a value", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      searchQuery: "commodore",
    };

    expect(hasActiveBaseDropdownFilters(filters)).toBe(false);
  });

  it("returns true for non-empty manufacturerFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      manufacturerFilters: ["Commodore"],
    };

    expect(hasActiveBaseDropdownFilters(filters)).toBe(true);
  });

  it("returns true for non-empty systemFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      systemFilters: ["C64"],
    };

    expect(hasActiveBaseDropdownFilters(filters)).toBe(true);
  });

  it("returns true for non-empty chipFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      chipFilters: ["MOS 901225-01"],
    };

    expect(hasActiveBaseDropdownFilters(filters)).toBe(true);
  });

  it("returns true for non-empty localeFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      localeFilters: ["US"],
    };

    expect(hasActiveBaseDropdownFilters(filters)).toBe(true);
  });

  it("returns true for non-empty tagFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      tagFilters: ["vintage"],
    };

    expect(hasActiveBaseDropdownFilters(filters)).toBe(true);
  });

  it("returns true for non-empty sourceFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      sourceFilters: ["MAME"],
    };

    expect(hasActiveBaseDropdownFilters(filters)).toBe(true);
  });

  it("returns true for non-empty isPinnedFilters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      isPinnedFilters: ["pinned"],
    };

    expect(hasActiveBaseDropdownFilters(filters)).toBe(true);
  });

  it("ignores searchQuery when checking dropdown filters", () => {
    const filters: BaseLibraryFilterState = {
      searchQuery: "search term",
      manufacturerFilters: [],
      systemFilters: [],
      chipFilters: [],
      localeFilters: [],
      tagFilters: [],
      sourceFilters: [],
      isPinnedFilters: [],
    };

    expect(hasActiveBaseDropdownFilters(filters)).toBe(false);
  });
});

describe("countActiveBaseDropdownFilters", () => {
  it("returns 0 when all filters are empty", () => {
    const filters = createEmptyBaseFilterState();

    expect(countActiveBaseDropdownFilters(filters)).toBe(0);
  });

  it("returns 0 when only searchQuery has a value", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      searchQuery: "commodore",
    };

    expect(countActiveBaseDropdownFilters(filters)).toBe(0);
  });

  it("returns 1 for single active dropdown filter", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      manufacturerFilters: ["Commodore"],
    };

    expect(countActiveBaseDropdownFilters(filters)).toBe(1);
  });

  it("returns 2 for two active dropdown filters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      manufacturerFilters: ["Commodore"],
      systemFilters: ["C64"],
    };

    expect(countActiveBaseDropdownFilters(filters)).toBe(2);
  });

  it("returns correct count for multiple active filters", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      manufacturerFilters: ["Commodore"],
      systemFilters: ["C64"],
      localeFilters: ["US"],
      tagFilters: ["vintage"],
    };

    expect(countActiveBaseDropdownFilters(filters)).toBe(4);
  });

  it("returns 7 when all dropdown filters are active", () => {
    const filters: BaseLibraryFilterState = {
      searchQuery: "",
      manufacturerFilters: ["Commodore"],
      systemFilters: ["C64"],
      chipFilters: ["MOS 901225-01"],
      localeFilters: ["US"],
      tagFilters: ["vintage"],
      sourceFilters: ["MAME"],
      isPinnedFilters: ["pinned"],
    };

    expect(countActiveBaseDropdownFilters(filters)).toBe(7);
  });

  it("counts filter categories, not individual values", () => {
    const filters: BaseLibraryFilterState = {
      ...createEmptyBaseFilterState(),
      manufacturerFilters: ["Commodore", "Atari", "Apple"],
      systemFilters: ["C64", "Atari 2600"],
    };

    // Only 2 categories are active, not 5 individual values
    expect(countActiveBaseDropdownFilters(filters)).toBe(2);
  });

  it("ignores searchQuery in count", () => {
    const filters: BaseLibraryFilterState = {
      searchQuery: "search term",
      manufacturerFilters: ["Commodore"],
      systemFilters: [],
      chipFilters: [],
      localeFilters: [],
      tagFilters: [],
      sourceFilters: [],
      isPinnedFilters: [],
    };

    expect(countActiveBaseDropdownFilters(filters)).toBe(1);
  });
});
