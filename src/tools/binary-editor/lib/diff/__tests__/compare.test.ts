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
  steppedRegionIndex,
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

      expect(result.regions).toHaveLength(0);
      expect(result.stats.unchangedBytes).toBe(4);
      expect(result.stats.modifiedBytes).toBe(0);
      expect(result.stats.changedPercent).toBe(0);
    });

    it("should handle empty files", () => {
      const empty = new Uint8Array(0);
      const result = compareBinary(empty, empty);

      expect(result.regions).toHaveLength(0);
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
      expect(result.regions).toEqual([{ startOffset: 1, endOffset: 1, type: "modified", length: 1 }]);
      expect(getDiffTypeAtOffset(result, 1)).toBe("modified");
      expect(getDiffTypeAtOffset(result, 0)).toBe("unchanged");
    });

    it("should detect multiple modified bytes", () => {
      const left = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
      const right = new Uint8Array([0xFF, 0x02, 0xFF, 0x04]);
      const result = compareBinary(left, right);

      expect(result.stats.modifiedBytes).toBe(2);
      expect([0, 1, 2, 3].map((offset) => getDiffTypeAtOffset(result, offset))).toEqual([
        "modified",
        "unchanged",
        "modified",
        "unchanged",
      ]);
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

      expect(getDiffTypeAtOffset(result, 0)).toBe("unchanged");
      expect(getDiffTypeAtOffset(result, 1)).toBe("added");
      expect(result.regions).toEqual([{ startOffset: 1, endOffset: 1, type: "added", length: 1 }]);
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

      expect(getDiffTypeAtOffset(result, 0)).toBe("unchanged");
      expect(getDiffTypeAtOffset(result, 1)).toBe("removed");
      expect(result.regions).toEqual([{ startOffset: 1, endOffset: 1, type: "removed", length: 1 }]);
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
    it("merges regions separated by less than minRegionGap", () => {
      const left = new Uint8Array([0xff, 0x02, 0xff, 0x04, 0x05, 0x06, 0xff]);
      const right = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07]);

      expect(compareBinary(left, right).regions).toHaveLength(3);
      const merged = compareBinary(left, right, { minRegionGap: 2 }).regions;
      expect(merged).toEqual([
        { startOffset: 0, endOffset: 2, type: "modified", length: 3 },
        { startOffset: 6, endOffset: 6, type: "modified", length: 1 },
      ]);
    });

    it("does not merge regions of different types", () => {
      const left = new Uint8Array([0x01, 0xff, 0x03]);
      const right = new Uint8Array([0x01, 0x02]);
      const result = compareBinary(left, right, { minRegionGap: 4 });

      expect(result.regions.map((r) => r.type)).toEqual(["modified", "removed"]);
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

    it("counts every byte of a large input, not a capped sample", () => {
      const size = 1024 * 1024;
      const left = new Uint8Array(size).fill(0x00);
      const right = new Uint8Array(size).fill(0xff);
      const result = compareBinary(left, right);

      expect(result.stats.modifiedBytes).toBe(size);
      expect(result.stats.changedPercent).toBe(100);
      expect(result.stats.regionCount).toBe(1);
      expect(result.regions[0]).toEqual({ startOffset: 0, endOffset: size - 1, type: "modified", length: size });
    });
  });

  describe("large inputs", () => {
    /** Deterministic noise so almost every byte differs. */
    function noise(length: number, seed: number): Uint8Array {
      const out = new Uint8Array(length);
      let state = seed >>> 0;
      for (let i = 0; i < length; i++) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        out[i] = state >>> 24;
      }
      return out;
    }

    it("answers thousands of per-byte lookups on a 2 MB diff within the test timeout", () => {
      const size = 2 * 1024 * 1024;
      const left = noise(size, 1);
      const right = noise(size, 2);
      const result = compareBinary(left, right);

      // One screenful of cells at the start, the middle and the end, the way
      // the diff view asks for them. A per-lookup scan of the differences
      // took a minute here; an index answers in milliseconds.
      const probes = [0, Math.floor(size / 2), size - 4096].flatMap((base) =>
        Array.from({ length: 4096 }, (_, i) => base + i),
      );
      // Assertions stay outside the timed loop; 25,000 expect() calls cost
      // more than the lookups themselves.
      const startedAt = performance.now();
      let mismatches = 0;
      for (const offset of probes) {
        const expected = left[offset] === right[offset] ? "unchanged" : "modified";
        if (getDiffTypeAtOffset(result, offset) !== expected) mismatches++;
        if ((getRegionAtOffset(result, offset) !== null) !== (expected === "modified")) mismatches++;
      }
      const elapsed = performance.now() - startedAt;

      expect(mismatches).toBe(0);
      expect(elapsed).toBeLessThan(2000);
      expect(result.stats.modifiedBytes + result.stats.unchangedBytes).toBe(size);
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

  it("should return unchanged beyond both files", () => {
    expect(getDiffTypeAtOffset(result, 4)).toBe("unchanged");
    expect(getDiffTypeAtOffset(result, -1)).toBe("unchanged");
  });

  it("should return removed for bytes only in left", () => {
    const trimmed = compareBinary(right, left);
    expect(getDiffTypeAtOffset(trimmed, 3)).toBe("removed");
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

  it("finds the right region among many", () => {
    // Every fourth byte differs: regions at 0, 4, 8, ... 4092.
    const many = new Uint8Array(4096);
    const other = new Uint8Array(4096);
    for (let i = 0; i < 4096; i += 4) other[i] = 1;
    const spread = compareBinary(many, other);

    expect(spread.regions).toHaveLength(1024);
    expect(getRegionAtOffset(spread, 0)?.startOffset).toBe(0);
    expect(getRegionAtOffset(spread, 2048)?.startOffset).toBe(2048);
    expect(getRegionAtOffset(spread, 4092)?.startOffset).toBe(4092);
    expect(getRegionAtOffset(spread, 4093)).toBeNull();
    expect(getRegionAtOffset(spread, 1)).toBeNull();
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

  it("should return the previous region's index for an offset between regions", () => {
    expect(getRegionIndexAtOffset(result, 1)).toBe(0);
  });

  it("should return -1 for an offset before the first region", () => {
    const later = compareBinary(new Uint8Array([0x01, 0x02, 0xff]), new Uint8Array([0x01, 0x02, 0x03]));
    expect(getRegionIndexAtOffset(later, 0)).toBe(-1);
    expect(getRegionIndexAtOffset(later, 2)).toBe(0);
  });

  it("should return the last region's index past the last region", () => {
    expect(getRegionIndexAtOffset(result, 3)).toBe(1);
  });

  it("should return -1 when there are no regions", () => {
    const same = new Uint8Array([0x01]);
    expect(getRegionIndexAtOffset(compareBinary(same, same), 0)).toBe(-1);
  });
});

describe("steppedRegionIndex", () => {
  it("goes to the first and last region", () => {
    expect(steppedRegionIndex(3, 1, "first")).toBe(0);
    expect(steppedRegionIndex(3, 1, "last")).toBe(2);
  });

  it("steps forward and back, wrapping at either end", () => {
    expect(steppedRegionIndex(3, 1, "next")).toBe(2);
    expect(steppedRegionIndex(3, 2, "next")).toBe(0);
    expect(steppedRegionIndex(3, 1, "previous")).toBe(0);
    expect(steppedRegionIndex(3, 0, "previous")).toBe(2);
  });

  it("starts at the first going forward, or the last going back, from no region", () => {
    expect(steppedRegionIndex(3, -1, "next")).toBe(0);
    expect(steppedRegionIndex(3, -1, "previous")).toBe(2);
  });

  it("has nowhere to go without regions", () => {
    expect(steppedRegionIndex(0, -1, "next")).toBe(-1);
    expect(steppedRegionIndex(0, -1, "first")).toBe(-1);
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
