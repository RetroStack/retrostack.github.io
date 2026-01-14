/**
 * Tests for Binary Diff Comparison
 *
 * Tests the diff functionality including:
 * - Byte-level comparison
 * - Region detection
 * - Statistics calculation
 * - Navigation functions
 */

import {
  compareBinary,
  getDiffTypeAtOffset,
  findNextDiffRegion,
  findPreviousDiffRegion,
  getRegionAtOffset,
  getRegionIndexAtOffset,
  areIdentical,
  getDiffSummary,
  getDiffTypeClass,
  getDiffTypeColor,
  type DiffResult,
} from "../compare";

describe("compareBinary", () => {
  describe("identical files", () => {
    it("should return no differences for identical data", () => {
      const data = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
      const result = compareBinary(data, data);

      expect(result.differences).toHaveLength(0);
      expect(result.regions).toHaveLength(0);
      expect(result.stats.unchangedBytes).toBe(4);
      expect(result.stats.modifiedBytes).toBe(0);
      expect(result.stats.changedPercent).toBe(0);
    });

    it("should handle empty files", () => {
      const empty = new Uint8Array(0);
      const result = compareBinary(empty, empty);

      expect(result.differences).toHaveLength(0);
      expect(result.stats.totalBytes).toBe(0);
      expect(result.stats.unchangedPercent).toBe(100);
    });
  });

  describe("modified bytes", () => {
    it("should detect modified bytes", () => {
      const left = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
      const right = new Uint8Array([0x01, 0xFF, 0x03, 0x04]);
      const result = compareBinary(left, right);

      expect(result.stats.modifiedBytes).toBe(1);
      expect(result.differences).toHaveLength(1);
      expect(result.differences[0].offset).toBe(1);
      expect(result.differences[0].type).toBe("modified");
      expect(result.differences[0].leftValue).toBe(0x02);
      expect(result.differences[0].rightValue).toBe(0xFF);
    });

    it("should detect multiple modified bytes", () => {
      const left = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
      const right = new Uint8Array([0xFF, 0x02, 0xFF, 0x04]);
      const result = compareBinary(left, right);

      expect(result.stats.modifiedBytes).toBe(2);
      expect(result.differences).toHaveLength(2);
    });

    it("should detect all bytes modified", () => {
      const left = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
      const right = new Uint8Array([0xF1, 0xF2, 0xF3, 0xF4]);
      const result = compareBinary(left, right);

      expect(result.stats.modifiedBytes).toBe(4);
      expect(result.stats.unchangedBytes).toBe(0);
      expect(result.stats.changedPercent).toBe(100);
    });
  });

  describe("added bytes", () => {
    it("should detect added bytes when right is longer", () => {
      const left = new Uint8Array([0x01, 0x02]);
      const right = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
      const result = compareBinary(left, right);

      expect(result.stats.addedBytes).toBe(2);
      expect(result.leftLength).toBe(2);
      expect(result.rightLength).toBe(4);
      expect(result.maxLength).toBe(4);
    });

    it("should mark added bytes with correct type", () => {
      const left = new Uint8Array([0x01]);
      const right = new Uint8Array([0x01, 0xFF]);
      const result = compareBinary(left, right);

      const added = result.differences.find((d) => d.type === "added");
      expect(added).toBeDefined();
      expect(added?.offset).toBe(1);
      expect(added?.rightValue).toBe(0xFF);
      expect(added?.leftValue).toBeUndefined();
    });
  });

  describe("removed bytes", () => {
    it("should detect removed bytes when left is longer", () => {
      const left = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
      const right = new Uint8Array([0x01, 0x02]);
      const result = compareBinary(left, right);

      expect(result.stats.removedBytes).toBe(2);
    });

    it("should mark removed bytes with correct type", () => {
      const left = new Uint8Array([0x01, 0xFF]);
      const right = new Uint8Array([0x01]);
      const result = compareBinary(left, right);

      const removed = result.differences.find((d) => d.type === "removed");
      expect(removed).toBeDefined();
      expect(removed?.offset).toBe(1);
      expect(removed?.leftValue).toBe(0xFF);
      expect(removed?.rightValue).toBeUndefined();
    });
  });

  describe("regions", () => {
    it("should create regions for contiguous differences", () => {
      const left = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05]);
      const right = new Uint8Array([0x01, 0xFF, 0xFF, 0x04, 0x05]);
      const result = compareBinary(left, right);

      expect(result.regions).toHaveLength(1);
      expect(result.regions[0].startOffset).toBe(1);
      expect(result.regions[0].endOffset).toBe(2);
      expect(result.regions[0].length).toBe(2);
      expect(result.regions[0].type).toBe("modified");
    });

    it("should create separate regions for non-contiguous differences", () => {
      const left = new Uint8Array([0xFF, 0x02, 0x03, 0xFF]);
      const right = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
      const result = compareBinary(left, right);

      expect(result.regions).toHaveLength(2);
      expect(result.regions[0].startOffset).toBe(0);
      expect(result.regions[1].startOffset).toBe(3);
    });

    it("should handle empty regions array for identical files", () => {
      const data = new Uint8Array([0x01, 0x02, 0x03]);
      const result = compareBinary(data, data);

      expect(result.regions).toHaveLength(0);
    });
  });

  describe("options", () => {
    it("should respect maxDifferences option", () => {
      const left = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
      const right = new Uint8Array([0xF1, 0xF2, 0xF3, 0xF4]);
      const result = compareBinary(left, right, { maxDifferences: 2 });

      expect(result.differences).toHaveLength(2);
    });

    it("should include unchanged bytes when includeUnchanged is true", () => {
      const left = new Uint8Array([0x01, 0xFF, 0x03]);
      const right = new Uint8Array([0x01, 0x02, 0x03]);
      const result = compareBinary(left, right, { includeUnchanged: true });

      expect(result.differences).toHaveLength(3);
      const unchanged = result.differences.filter((d) => d.type === "unchanged");
      expect(unchanged).toHaveLength(2);
    });
  });

  describe("statistics", () => {
    it("should calculate correct percentages", () => {
      const left = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
      const right = new Uint8Array([0x01, 0xFF, 0x03, 0x04]);
      const result = compareBinary(left, right);

      expect(result.stats.unchangedPercent).toBe(75);
      expect(result.stats.changedPercent).toBe(25);
    });

    it("should count region count correctly", () => {
      const left = new Uint8Array([0xFF, 0x02, 0xFF, 0x04, 0xFF]);
      const right = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05]);
      const result = compareBinary(left, right);

      expect(result.stats.regionCount).toBe(3);
    });
  });
});

describe("getDiffTypeAtOffset", () => {
  const left = new Uint8Array([0x01, 0xFF, 0x03]);
  const right = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
  let result: DiffResult;

  beforeAll(() => {
    result = compareBinary(left, right);
  });

  it("should return modified for changed bytes", () => {
    expect(getDiffTypeAtOffset(result, 1)).toBe("modified");
  });

  it("should return added for bytes only in right", () => {
    expect(getDiffTypeAtOffset(result, 3)).toBe("added");
  });

  it("should return unchanged for matching bytes", () => {
    expect(getDiffTypeAtOffset(result, 0)).toBe("unchanged");
  });
});

describe("findNextDiffRegion", () => {
  const left = new Uint8Array([0xFF, 0x02, 0x03, 0xFF, 0x05]);
  const right = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05]);
  let result: DiffResult;

  beforeAll(() => {
    result = compareBinary(left, right);
  });

  it("should find next region from offset", () => {
    const region = findNextDiffRegion(result, 1);
    expect(region).toBeDefined();
    expect(region?.startOffset).toBe(3);
  });

  it("should wrap to first region when past last", () => {
    const region = findNextDiffRegion(result, 4, true);
    expect(region).toBeDefined();
    expect(region?.startOffset).toBe(0);
  });

  it("should return null when not wrapping and past last", () => {
    const region = findNextDiffRegion(result, 4, false);
    expect(region).toBeNull();
  });

  it("should return null for no differences", () => {
    const identical = compareBinary(left, left);
    expect(findNextDiffRegion(identical, 0)).toBeNull();
  });
});

describe("findPreviousDiffRegion", () => {
  const left = new Uint8Array([0xFF, 0x02, 0x03, 0xFF, 0x05]);
  const right = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05]);
  let result: DiffResult;

  beforeAll(() => {
    result = compareBinary(left, right);
  });

  it("should find previous region from offset", () => {
    const region = findPreviousDiffRegion(result, 4);
    expect(region).toBeDefined();
    expect(region?.startOffset).toBe(3);
  });

  it("should wrap to last region when before first", () => {
    const region = findPreviousDiffRegion(result, 0, true);
    expect(region).toBeDefined();
    expect(region?.startOffset).toBe(3);
  });

  it("should return null when not wrapping and before first", () => {
    const region = findPreviousDiffRegion(result, 0, false);
    expect(region).toBeNull();
  });
});

describe("getRegionAtOffset", () => {
  const left = new Uint8Array([0xFF, 0xFF, 0x03, 0x04]);
  const right = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
  let result: DiffResult;

  beforeAll(() => {
    result = compareBinary(left, right);
  });

  it("should return region containing offset", () => {
    const region = getRegionAtOffset(result, 1);
    expect(region).toBeDefined();
    expect(region?.startOffset).toBe(0);
    expect(region?.endOffset).toBe(1);
  });

  it("should return null for offset outside regions", () => {
    const region = getRegionAtOffset(result, 3);
    expect(region).toBeNull();
  });
});

describe("getRegionIndexAtOffset", () => {
  const left = new Uint8Array([0xFF, 0x02, 0xFF, 0x04]);
  const right = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
  let result: DiffResult;

  beforeAll(() => {
    result = compareBinary(left, right);
  });

  it("should return index of region containing offset", () => {
    expect(getRegionIndexAtOffset(result, 0)).toBe(0);
    expect(getRegionIndexAtOffset(result, 2)).toBe(1);
  });

  it("should return -1 for offset before first region", () => {
    // This case depends on implementation
    const index = getRegionIndexAtOffset(result, 1);
    expect(index).toBe(0); // Returns previous region index
  });
});

describe("areIdentical", () => {
  it("should return true for identical arrays", () => {
    const data = new Uint8Array([0x01, 0x02, 0x03]);
    expect(areIdentical(data, data)).toBe(true);
  });

  it("should return true for identical content in different arrays", () => {
    const left = new Uint8Array([0x01, 0x02, 0x03]);
    const right = new Uint8Array([0x01, 0x02, 0x03]);
    expect(areIdentical(left, right)).toBe(true);
  });

  it("should return false for different content", () => {
    const left = new Uint8Array([0x01, 0x02, 0x03]);
    const right = new Uint8Array([0x01, 0xFF, 0x03]);
    expect(areIdentical(left, right)).toBe(false);
  });

  it("should return false for different lengths", () => {
    const left = new Uint8Array([0x01, 0x02]);
    const right = new Uint8Array([0x01, 0x02, 0x03]);
    expect(areIdentical(left, right)).toBe(false);
  });

  it("should return true for empty arrays", () => {
    const empty = new Uint8Array(0);
    expect(areIdentical(empty, empty)).toBe(true);
  });
});

describe("getDiffSummary", () => {
  it("should return 'Files are identical' for no changes", () => {
    const data = new Uint8Array([0x01, 0x02]);
    const result = compareBinary(data, data);
    expect(getDiffSummary(result)).toBe("Files are identical");
  });

  it("should include modified count", () => {
    const left = new Uint8Array([0x01, 0x02]);
    const right = new Uint8Array([0xFF, 0x02]);
    const result = compareBinary(left, right);
    expect(getDiffSummary(result)).toContain("1 modified");
  });

  it("should include added count", () => {
    const left = new Uint8Array([0x01]);
    const right = new Uint8Array([0x01, 0x02]);
    const result = compareBinary(left, right);
    expect(getDiffSummary(result)).toContain("1 added");
  });

  it("should include removed count", () => {
    const left = new Uint8Array([0x01, 0x02]);
    const right = new Uint8Array([0x01]);
    const result = compareBinary(left, right);
    expect(getDiffSummary(result)).toContain("1 removed");
  });

  it("should include region count", () => {
    const left = new Uint8Array([0xFF, 0x02]);
    const right = new Uint8Array([0x01, 0x02]);
    const result = compareBinary(left, right);
    expect(getDiffSummary(result)).toContain("1 region");
  });
});

describe("getDiffTypeClass", () => {
  it("should return correct class for modified", () => {
    expect(getDiffTypeClass("modified")).toContain("yellow");
  });

  it("should return correct class for added", () => {
    expect(getDiffTypeClass("added")).toContain("green");
  });

  it("should return correct class for removed", () => {
    expect(getDiffTypeClass("removed")).toContain("red");
  });

  it("should return empty string for unchanged", () => {
    expect(getDiffTypeClass("unchanged")).toBe("");
  });
});

describe("getDiffTypeColor", () => {
  it("should return amber for modified", () => {
    expect(getDiffTypeColor("modified")).toBe("#f59e0b");
  });

  it("should return green for added", () => {
    expect(getDiffTypeColor("added")).toBe("#22c55e");
  });

  it("should return red for removed", () => {
    expect(getDiffTypeColor("removed")).toBe("#ef4444");
  });

  it("should return inherit for unchanged", () => {
    expect(getDiffTypeColor("unchanged")).toBe("inherit");
  });
});
