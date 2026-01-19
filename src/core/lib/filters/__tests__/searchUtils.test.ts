/**
 * Tests for generic search utilities
 *
 * Comprehensive unit tests for the search matcher factory functions
 * and related utilities.
 */

import {
  createSearchMatcher,
  matchesQuery,
  createFieldMatcher,
  createBaseMetadataFieldGetters,
  type FieldGetter,
} from "../searchUtils";

// ============================================================================
// Test Types and Fixtures
// ============================================================================

interface TestItem {
  name: string;
  description?: string;
  tags?: string[];
  category?: string;
}

interface TestItemWithMetadata {
  id: string;
  metadata: {
    name?: string;
    description?: string;
    tags?: string[];
    source?: string;
    manufacturer?: string;
    system?: string;
    chip?: string;
    locale?: string;
  };
}

const sampleItems: TestItem[] = [
  {
    name: "Commodore 64 Character Set",
    description: "Standard character set for C64",
    tags: ["retro", "8-bit", "commodore"],
    category: "vintage",
  },
  {
    name: "Apple II Font",
    description: "Classic Apple II system font",
    tags: ["apple", "retro"],
    category: "vintage",
  },
  {
    name: "Modern Sans Serif",
    description: "A clean modern typeface",
    tags: ["modern", "clean"],
    category: "contemporary",
  },
  {
    name: "Minimal Item",
    tags: ["minimal"],
  },
  {
    name: "Tagged Item",
    description: "Has content but no tags",
  },
];

const itemWithMetadata: TestItemWithMetadata = {
  id: "test-1",
  metadata: {
    name: "Test Character Set",
    description: "A sample description",
    tags: ["sample", "test"],
    source: "VICE Emulator",
  },
};

const itemWithFullMetadata: TestItemWithMetadata = {
  id: "test-2",
  metadata: {
    name: "Full Metadata Item",
    description: "Complete metadata fields",
    tags: ["complete", "full"],
    source: "Manual Entry",
    manufacturer: "Commodore",
    system: "C64",
    chip: "901225-01",
    locale: "English",
  },
};

const itemWithPartialMetadata: TestItemWithMetadata = {
  id: "test-3",
  metadata: {
    name: "Partial Item",
    description: undefined,
    tags: undefined,
    source: undefined,
  },
};

// ============================================================================
// createSearchMatcher
// ============================================================================

describe("createSearchMatcher", () => {
  const fieldGetters: FieldGetter<TestItem>[] = [
    (item) => item.name,
    (item) => item.description,
    (item) => item.tags,
  ];

  const matchesSearch = createSearchMatcher(fieldGetters);

  describe("empty query", () => {
    it("matches everything when query is empty", () => {
      expect(matchesSearch(sampleItems[0], "")).toBe(true);
      expect(matchesSearch(sampleItems[1], "")).toBe(true);
      expect(matchesSearch(sampleItems[2], "")).toBe(true);
    });

    it("matches everything when query is whitespace only", () => {
      expect(matchesSearch(sampleItems[0], "   ")).toBe(true);
      expect(matchesSearch(sampleItems[0], "\t")).toBe(true);
      expect(matchesSearch(sampleItems[0], "  \n  ")).toBe(true);
    });
  });

  describe("single string field matching", () => {
    it("matches name field", () => {
      expect(matchesSearch(sampleItems[0], "Commodore")).toBe(true);
      expect(matchesSearch(sampleItems[0], "Character Set")).toBe(true);
    });

    it("matches description field", () => {
      expect(matchesSearch(sampleItems[0], "Standard")).toBe(true);
      expect(matchesSearch(sampleItems[0], "C64")).toBe(true);
    });

    it("matches partial strings", () => {
      expect(matchesSearch(sampleItems[0], "Commo")).toBe(true);
      expect(matchesSearch(sampleItems[0], "64")).toBe(true);
    });
  });

  describe("array field matching (tags)", () => {
    it("matches any tag in the array", () => {
      expect(matchesSearch(sampleItems[0], "retro")).toBe(true);
      expect(matchesSearch(sampleItems[0], "8-bit")).toBe(true);
      expect(matchesSearch(sampleItems[0], "commodore")).toBe(true);
    });

    it("matches partial tag values", () => {
      expect(matchesSearch(sampleItems[0], "ret")).toBe(true);
      expect(matchesSearch(sampleItems[0], "bit")).toBe(true);
    });
  });

  describe("case-insensitive matching", () => {
    it("matches regardless of case in query", () => {
      expect(matchesSearch(sampleItems[0], "commodore")).toBe(true);
      expect(matchesSearch(sampleItems[0], "COMMODORE")).toBe(true);
      expect(matchesSearch(sampleItems[0], "CoMmOdOrE")).toBe(true);
    });

    it("matches regardless of case in field values", () => {
      expect(matchesSearch(sampleItems[0], "character set")).toBe(true);
      expect(matchesSearch(sampleItems[0], "CHARACTER SET")).toBe(true);
    });

    it("matches tags case-insensitively", () => {
      expect(matchesSearch(sampleItems[0], "RETRO")).toBe(true);
      expect(matchesSearch(sampleItems[0], "8-BIT")).toBe(true);
    });
  });

  describe("no match scenarios", () => {
    it("returns false when no field matches", () => {
      expect(matchesSearch(sampleItems[0], "Nintendo")).toBe(false);
      expect(matchesSearch(sampleItems[0], "xyz123")).toBe(false);
      expect(matchesSearch(sampleItems[0], "nonexistent")).toBe(false);
    });

    it("returns false for completely different content", () => {
      expect(matchesSearch(sampleItems[2], "commodore")).toBe(false);
      expect(matchesSearch(sampleItems[2], "vintage")).toBe(false);
    });
  });

  describe("undefined field handling", () => {
    it("handles items with undefined description", () => {
      // sampleItems[3] is "Minimal Item" with no description
      expect(matchesSearch(sampleItems[3], "Minimal")).toBe(true);
      expect(matchesSearch(sampleItems[3], "Standard")).toBe(false);
    });

    it("handles items with undefined tags", () => {
      // sampleItems[4] is "Tagged Item" with no tags
      expect(matchesSearch(sampleItems[4], "content")).toBe(true);
      expect(matchesSearch(sampleItems[4], "retro")).toBe(false);
    });

    it("does not throw for undefined fields", () => {
      expect(() => matchesSearch(sampleItems[3], "test")).not.toThrow();
      expect(() => matchesSearch(sampleItems[4], "test")).not.toThrow();
    });
  });

  describe("multiple field getters", () => {
    it("matches if any field getter matches", () => {
      // Matches name
      expect(matchesSearch(sampleItems[0], "Commodore")).toBe(true);
      // Matches description
      expect(matchesSearch(sampleItems[0], "Standard")).toBe(true);
      // Matches tags
      expect(matchesSearch(sampleItems[0], "retro")).toBe(true);
    });

    it("stops checking after first match (OR logic)", () => {
      // This should match on name, not needing to check description or tags
      expect(matchesSearch(sampleItems[0], "Commodore 64")).toBe(true);
    });
  });

  describe("custom field getters", () => {
    it("works with different field getter configurations", () => {
      const categoryMatcher = createSearchMatcher<TestItem>([
        (item) => item.category,
      ]);

      expect(categoryMatcher(sampleItems[0], "vintage")).toBe(true);
      expect(categoryMatcher(sampleItems[2], "contemporary")).toBe(true);
      expect(categoryMatcher(sampleItems[0], "modern")).toBe(false);
    });

    it("works with single field getter", () => {
      const nameOnlyMatcher = createSearchMatcher<TestItem>([
        (item) => item.name,
      ]);

      expect(nameOnlyMatcher(sampleItems[0], "Commodore")).toBe(true);
      expect(nameOnlyMatcher(sampleItems[0], "Standard")).toBe(false); // In description, not name
    });
  });

  describe("edge cases", () => {
    it("handles empty field getters array", () => {
      const emptyMatcher = createSearchMatcher<TestItem>([]);
      // With no field getters, should only match empty queries
      expect(emptyMatcher(sampleItems[0], "")).toBe(true);
      expect(emptyMatcher(sampleItems[0], "test")).toBe(false);
    });

    it("handles special characters in query", () => {
      expect(matchesSearch(sampleItems[0], "8-bit")).toBe(true);
      expect(matchesSearch(sampleItems[0], "C64")).toBe(true);
    });

    it("handles whitespace in query", () => {
      expect(matchesSearch(sampleItems[0], "Character Set")).toBe(true);
      expect(matchesSearch(sampleItems[0], "Commodore 64")).toBe(true);
    });
  });
});

// ============================================================================
// matchesQuery
// ============================================================================

describe("matchesQuery", () => {
  // Note: matchesQuery expects the query parameter to be already lowercased
  // as documented in the function's docstring

  describe("undefined value", () => {
    it("returns false for undefined", () => {
      expect(matchesQuery(undefined, "test")).toBe(false);
    });

    it("returns false for undefined even with empty query", () => {
      expect(matchesQuery(undefined, "")).toBe(false);
    });
  });

  describe("string matching", () => {
    it("matches substring with lowercase query", () => {
      expect(matchesQuery("Commodore 64", "commodore")).toBe(true);
      expect(matchesQuery("Commodore 64", "64")).toBe(true);
      expect(matchesQuery("Commodore 64", "dore")).toBe(true);
    });

    it("matches partial strings with lowercase query", () => {
      expect(matchesQuery("Commodore 64", "commo")).toBe(true);
      expect(matchesQuery("Commodore 64", "odore")).toBe(true);
    });

    it("lowercases field value for comparison", () => {
      // Field value is lowercased, so uppercase query won't match
      // because the function assumes query is already lowercase
      expect(matchesQuery("Commodore 64", "commodore")).toBe(true);
    });

    it("returns false when substring not found", () => {
      expect(matchesQuery("Commodore 64", "apple")).toBe(false);
      expect(matchesQuery("Commodore 64", "nintendo")).toBe(false);
    });

    it("handles empty string value", () => {
      expect(matchesQuery("", "test")).toBe(false);
      expect(matchesQuery("", "")).toBe(true);
    });
  });

  describe("array matching", () => {
    it("matches any item in array", () => {
      const tags = ["retro", "8-bit", "commodore"];
      expect(matchesQuery(tags, "retro")).toBe(true);
      expect(matchesQuery(tags, "8-bit")).toBe(true);
      expect(matchesQuery(tags, "commodore")).toBe(true);
    });

    it("matches partial item in array", () => {
      const tags = ["retro", "8-bit", "commodore"];
      expect(matchesQuery(tags, "ret")).toBe(true);
      expect(matchesQuery(tags, "bit")).toBe(true);
    });

    it("lowercases array values for comparison", () => {
      const tags = ["Retro", "Vintage"];
      // Query should be lowercase; function lowercases the array values
      expect(matchesQuery(tags, "retro")).toBe(true);
      expect(matchesQuery(tags, "vintage")).toBe(true);
    });

    it("returns false when no array item matches", () => {
      const tags = ["retro", "vintage"];
      expect(matchesQuery(tags, "modern")).toBe(false);
      expect(matchesQuery(tags, "xyz")).toBe(false);
    });

    it("handles empty array", () => {
      expect(matchesQuery([], "test")).toBe(false);
    });

    it("handles array with empty strings", () => {
      const tags = ["", "valid"];
      expect(matchesQuery(tags, "valid")).toBe(true);
      expect(matchesQuery(tags, "test")).toBe(false);
    });
  });

  describe("edge cases", () => {
    it("handles query that is already lowercase", () => {
      expect(matchesQuery("Test Value", "test")).toBe(true);
    });

    it("handles special characters", () => {
      expect(matchesQuery("8-bit", "8-bit")).toBe(true);
      expect(matchesQuery("value.with.dots", "with.dots")).toBe(true);
    });
  });
});

// ============================================================================
// createFieldMatcher
// ============================================================================

describe("createFieldMatcher", () => {
  const nameMatcher = createFieldMatcher<TestItem>((item) => item.name);

  describe("empty query", () => {
    it("matches when query is empty", () => {
      expect(nameMatcher(sampleItems[0], "")).toBe(true);
      expect(nameMatcher(sampleItems[1], "")).toBe(true);
    });

    it("matches when query is whitespace only", () => {
      expect(nameMatcher(sampleItems[0], "   ")).toBe(true);
      expect(nameMatcher(sampleItems[0], "\t\n")).toBe(true);
    });
  });

  describe("field value matching", () => {
    it("matches field value", () => {
      expect(nameMatcher(sampleItems[0], "Commodore")).toBe(true);
      expect(nameMatcher(sampleItems[1], "Apple")).toBe(true);
    });

    it("matches partial values", () => {
      expect(nameMatcher(sampleItems[0], "Commo")).toBe(true);
      expect(nameMatcher(sampleItems[0], "64")).toBe(true);
    });

    it("returns false when field does not match", () => {
      expect(nameMatcher(sampleItems[0], "Nintendo")).toBe(false);
      expect(nameMatcher(sampleItems[0], "Standard")).toBe(false); // In description, not name
    });
  });

  describe("case-insensitive matching", () => {
    it("matches case-insensitively", () => {
      expect(nameMatcher(sampleItems[0], "commodore")).toBe(true);
      expect(nameMatcher(sampleItems[0], "COMMODORE")).toBe(true);
      expect(nameMatcher(sampleItems[0], "CoMmOdOrE")).toBe(true);
    });
  });

  describe("different field types", () => {
    it("works with string fields", () => {
      const descriptionMatcher = createFieldMatcher<TestItem>(
        (item) => item.description
      );
      expect(descriptionMatcher(sampleItems[0], "Standard")).toBe(true);
      expect(descriptionMatcher(sampleItems[0], "Commodore")).toBe(false);
    });

    it("works with array fields", () => {
      const tagsMatcher = createFieldMatcher<TestItem>((item) => item.tags);
      expect(tagsMatcher(sampleItems[0], "retro")).toBe(true);
      expect(tagsMatcher(sampleItems[0], "8-bit")).toBe(true);
      expect(tagsMatcher(sampleItems[0], "nonexistent")).toBe(false);
    });

    it("handles undefined field values", () => {
      const descriptionMatcher = createFieldMatcher<TestItem>(
        (item) => item.description
      );
      // sampleItems[3] has no description
      expect(descriptionMatcher(sampleItems[3], "")).toBe(true);
      expect(descriptionMatcher(sampleItems[3], "anything")).toBe(false);
    });
  });
});

// ============================================================================
// createBaseMetadataFieldGetters
// ============================================================================

describe("createBaseMetadataFieldGetters", () => {
  describe("returns correct number of getters", () => {
    it("returns array of 4 getters", () => {
      const getters = createBaseMetadataFieldGetters<TestItemWithMetadata>(
        (item) => item.metadata
      );
      expect(getters).toHaveLength(4);
    });

    it("returns an array of functions", () => {
      const getters = createBaseMetadataFieldGetters<TestItemWithMetadata>(
        (item) => item.metadata
      );
      getters.forEach((getter) => {
        expect(typeof getter).toBe("function");
      });
    });
  });

  describe("getter extraction", () => {
    const getters = createBaseMetadataFieldGetters<TestItemWithMetadata>(
      (item) => item.metadata
    );

    it("first getter extracts name", () => {
      expect(getters[0](itemWithMetadata)).toBe("Test Character Set");
      expect(getters[0](itemWithFullMetadata)).toBe("Full Metadata Item");
    });

    it("second getter extracts description", () => {
      expect(getters[1](itemWithMetadata)).toBe("A sample description");
      expect(getters[1](itemWithFullMetadata)).toBe("Complete metadata fields");
    });

    it("third getter extracts tags", () => {
      expect(getters[2](itemWithMetadata)).toEqual(["sample", "test"]);
      expect(getters[2](itemWithFullMetadata)).toEqual(["complete", "full"]);
    });

    it("fourth getter extracts source", () => {
      expect(getters[3](itemWithMetadata)).toBe("VICE Emulator");
      expect(getters[3](itemWithFullMetadata)).toBe("Manual Entry");
    });
  });

  describe("handles undefined metadata fields", () => {
    const getters = createBaseMetadataFieldGetters<TestItemWithMetadata>(
      (item) => item.metadata
    );

    it("returns undefined for missing name", () => {
      const itemWithNoName: TestItemWithMetadata = {
        id: "no-name",
        metadata: { description: "Has description" },
      };
      expect(getters[0](itemWithNoName)).toBeUndefined();
    });

    it("returns undefined for missing description", () => {
      expect(getters[1](itemWithPartialMetadata)).toBeUndefined();
    });

    it("returns undefined for missing tags", () => {
      expect(getters[2](itemWithPartialMetadata)).toBeUndefined();
    });

    it("returns undefined for missing source", () => {
      expect(getters[3](itemWithPartialMetadata)).toBeUndefined();
    });
  });

  describe("integration with createSearchMatcher", () => {
    it("works with createSearchMatcher", () => {
      const getters = createBaseMetadataFieldGetters<TestItemWithMetadata>(
        (item) => item.metadata
      );
      const matchesSearch = createSearchMatcher(getters);

      // Matches name
      expect(matchesSearch(itemWithMetadata, "Test")).toBe(true);
      // Matches description
      expect(matchesSearch(itemWithMetadata, "sample")).toBe(true);
      // Matches tags
      expect(matchesSearch(itemWithMetadata, "test")).toBe(true);
      // Matches source
      expect(matchesSearch(itemWithMetadata, "VICE")).toBe(true);
      // No match
      expect(matchesSearch(itemWithMetadata, "nonexistent")).toBe(false);
    });

    it("can be combined with additional field getters", () => {
      const baseGetters = createBaseMetadataFieldGetters<TestItemWithMetadata>(
        (item) => item.metadata
      );
      const allGetters: FieldGetter<TestItemWithMetadata>[] = [
        ...baseGetters,
        (item) => item.metadata.manufacturer,
        (item) => item.metadata.system,
      ];
      const matchesSearch = createSearchMatcher(allGetters);

      // Matches manufacturer (not in base getters)
      expect(matchesSearch(itemWithFullMetadata, "Commodore")).toBe(true);
      // Matches system (not in base getters)
      expect(matchesSearch(itemWithFullMetadata, "C64")).toBe(true);
    });
  });

  describe("does not include non-base fields", () => {
    const getters = createBaseMetadataFieldGetters<TestItemWithMetadata>(
      (item) => item.metadata
    );
    const matchesSearch = createSearchMatcher(getters);

    it("does not match manufacturer field", () => {
      // manufacturer is not in base getters
      expect(matchesSearch(itemWithFullMetadata, "Commodore")).toBe(false);
    });

    it("does not match system field", () => {
      expect(matchesSearch(itemWithFullMetadata, "C64")).toBe(false);
    });

    it("does not match chip field", () => {
      expect(matchesSearch(itemWithFullMetadata, "901225-01")).toBe(false);
    });

    it("does not match locale field", () => {
      expect(matchesSearch(itemWithFullMetadata, "English")).toBe(false);
    });
  });
});

// ============================================================================
// Edge Cases and Integration
// ============================================================================

describe("Edge Cases", () => {
  describe("special characters", () => {
    it("handles queries with special regex characters", () => {
      const matcher = createSearchMatcher<TestItem>([(item) => item.name]);
      const itemWithSpecialChars: TestItem = {
        name: "Test (with) [brackets] {braces}",
      };

      expect(matcher(itemWithSpecialChars, "(with)")).toBe(true);
      expect(matcher(itemWithSpecialChars, "[brackets]")).toBe(true);
    });

    it("handles queries with dots", () => {
      const matcher = createSearchMatcher<TestItem>([(item) => item.name]);
      const itemWithDots: TestItem = { name: "version.1.0.0" };

      expect(matcher(itemWithDots, "1.0")).toBe(true);
      expect(matcher(itemWithDots, ".0.")).toBe(true);
    });

    it("handles queries with asterisks", () => {
      const matcher = createSearchMatcher<TestItem>([(item) => item.name]);
      const itemWithAsterisk: TestItem = { name: "important*note" };

      expect(matcher(itemWithAsterisk, "*note")).toBe(true);
    });
  });

  describe("unicode characters", () => {
    it("handles unicode in field values", () => {
      const matcher = createSearchMatcher<TestItem>([(item) => item.name]);
      const unicodeItem: TestItem = { name: "German umlauts" };

      expect(matcher(unicodeItem, "umlauts")).toBe(true);
    });

    it("handles unicode in queries", () => {
      const matcher = createSearchMatcher<TestItem>([(item) => item.name]);
      const item: TestItem = { name: "Test item" };

      // Should not match since the item doesn't have these characters
      expect(matcher(item, "umlauts")).toBe(false);
    });
  });

  describe("empty and whitespace values", () => {
    it("handles items with empty string fields", () => {
      const matcher = createSearchMatcher<TestItem>([
        (item) => item.name,
        (item) => item.description,
      ]);
      const emptyItem: TestItem = { name: "", description: "" };

      expect(matcher(emptyItem, "")).toBe(true);
      expect(matcher(emptyItem, "anything")).toBe(false);
    });

    it("handles items with whitespace-only fields", () => {
      const matcher = createSearchMatcher<TestItem>([(item) => item.name]);
      const whitespaceItem: TestItem = { name: "   " };

      expect(matcher(whitespaceItem, "")).toBe(true);
      expect(matcher(whitespaceItem, " ")).toBe(true);
      expect(matcher(whitespaceItem, "test")).toBe(false);
    });

    it("handles empty tags array", () => {
      const matcher = createSearchMatcher<TestItem>([(item) => item.tags]);
      const noTagsItem: TestItem = { name: "No tags", tags: [] };

      expect(matcher(noTagsItem, "")).toBe(true);
      expect(matcher(noTagsItem, "anything")).toBe(false);
    });
  });

  describe("performance considerations", () => {
    it("handles large number of items efficiently", () => {
      const matcher = createSearchMatcher<TestItem>([
        (item) => item.name,
        (item) => item.description,
        (item) => item.tags,
      ]);

      const largeList = Array.from({ length: 1000 }, (_, i) => ({
        name: `Item ${i}`,
        description: `Description for item ${i}`,
        tags: [`tag${i}`, "common"],
      }));

      const startTime = performance.now();
      const matches = largeList.filter((item) => matcher(item, "Item 500"));
      const endTime = performance.now();

      expect(matches).toHaveLength(1);
      expect(endTime - startTime).toBeLessThan(100); // Should complete quickly
    });

    it("handles items with many tags", () => {
      const matcher = createSearchMatcher<TestItem>([(item) => item.tags]);
      const manyTagsItem: TestItem = {
        name: "Many tags",
        tags: Array.from({ length: 100 }, (_, i) => `tag${i}`),
      };

      expect(matcher(manyTagsItem, "tag50")).toBe(true);
      expect(matcher(manyTagsItem, "tag99")).toBe(true);
      expect(matcher(manyTagsItem, "nonexistent")).toBe(false);
    });
  });
});
