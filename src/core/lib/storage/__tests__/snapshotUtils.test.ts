/**
 * Tests for snapshot utilities
 */

import {
  DEFAULT_MAX_SNAPSHOTS,
  generateSnapshotId,
  validateSnapshotName,
  sortSnapshotsByDate,
  formatSnapshotDate,
  isAtCapacity,
  getCapacityErrorMessage,
} from "../snapshotUtils";
import type { SnapshotBase } from "../snapshotInterfaces";

// Mock crypto.randomUUID
const mockUUID = jest.fn(() => "550e8400-e29b-41d4-a716-446655440000");
Object.defineProperty(global, "crypto", {
  value: { randomUUID: mockUUID },
});

describe("DEFAULT_MAX_SNAPSHOTS", () => {
  it("is 10", () => {
    expect(DEFAULT_MAX_SNAPSHOTS).toBe(10);
  });
});

describe("generateSnapshotId", () => {
  beforeEach(() => {
    mockUUID.mockClear();
  });

  it("returns UUID format", () => {
    const id = generateSnapshotId();
    // UUID format: 8-4-4-4-12 hex characters
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    expect(id).toMatch(uuidRegex);
  });

  it("returns unique IDs on subsequent calls", () => {
    mockUUID
      .mockReturnValueOnce("550e8400-e29b-41d4-a716-446655440000")
      .mockReturnValueOnce("550e8400-e29b-41d4-a716-446655440001")
      .mockReturnValueOnce("550e8400-e29b-41d4-a716-446655440002");

    const id1 = generateSnapshotId();
    const id2 = generateSnapshotId();
    const id3 = generateSnapshotId();

    expect(id1).not.toBe(id2);
    expect(id2).not.toBe(id3);
    expect(id1).not.toBe(id3);
  });

  it("calls crypto.randomUUID", () => {
    generateSnapshotId();
    expect(mockUUID).toHaveBeenCalledTimes(1);
  });
});

describe("validateSnapshotName", () => {
  describe("valid names", () => {
    it("returns valid result for normal name", () => {
      const result = validateSnapshotName("My Snapshot");
      expect(result).toEqual({ valid: true, name: "My Snapshot" });
    });

    it("trims leading whitespace", () => {
      const result = validateSnapshotName("  My Snapshot");
      expect(result).toEqual({ valid: true, name: "My Snapshot" });
    });

    it("trims trailing whitespace", () => {
      const result = validateSnapshotName("My Snapshot   ");
      expect(result).toEqual({ valid: true, name: "My Snapshot" });
    });

    it("trims both leading and trailing whitespace", () => {
      const result = validateSnapshotName("   My Snapshot   ");
      expect(result).toEqual({ valid: true, name: "My Snapshot" });
    });

    it("accepts name at maximum length", () => {
      const name = "a".repeat(100);
      const result = validateSnapshotName(name);
      expect(result).toEqual({ valid: true, name });
    });

    it("accepts single character name", () => {
      const result = validateSnapshotName("A");
      expect(result).toEqual({ valid: true, name: "A" });
    });
  });

  describe("invalid names", () => {
    it("returns error for empty string", () => {
      const result = validateSnapshotName("");
      expect(result).toEqual({
        valid: false,
        error: "Snapshot name cannot be empty",
      });
    });

    it("returns error for whitespace-only string", () => {
      const result = validateSnapshotName("   ");
      expect(result).toEqual({
        valid: false,
        error: "Snapshot name cannot be empty",
      });
    });

    it("returns error for tabs and spaces", () => {
      const result = validateSnapshotName("\t  \t  ");
      expect(result).toEqual({
        valid: false,
        error: "Snapshot name cannot be empty",
      });
    });

    it("returns error for name exceeding max length", () => {
      const name = "a".repeat(101);
      const result = validateSnapshotName(name);
      expect(result).toEqual({
        valid: false,
        error: "Snapshot name cannot exceed 100 characters",
      });
    });

    it("returns error message with custom max length", () => {
      const name = "a".repeat(51);
      const result = validateSnapshotName(name, 50);
      expect(result).toEqual({
        valid: false,
        error: "Snapshot name cannot exceed 50 characters",
      });
    });
  });

  describe("custom maxLength", () => {
    it("accepts shorter max length", () => {
      const result = validateSnapshotName("Short", 10);
      expect(result).toEqual({ valid: true, name: "Short" });
    });

    it("rejects name exceeding custom max length", () => {
      const result = validateSnapshotName("This is too long", 10);
      expect(result).toEqual({
        valid: false,
        error: "Snapshot name cannot exceed 10 characters",
      });
    });

    it("accepts name at custom max length", () => {
      const name = "a".repeat(20);
      const result = validateSnapshotName(name, 20);
      expect(result).toEqual({ valid: true, name });
    });

    it("works with very small max length", () => {
      const result = validateSnapshotName("ab", 1);
      expect(result).toEqual({
        valid: false,
        error: "Snapshot name cannot exceed 1 characters",
      });
    });
  });
});

describe("sortSnapshotsByDate", () => {
  const createSnapshot = (
    id: string,
    createdAt: number
  ): SnapshotBase => ({
    id,
    name: `Snapshot ${id}`,
    createdAt,
  });

  it("sorts snapshots newest first", () => {
    const snapshots: SnapshotBase[] = [
      createSnapshot("1", 1000),
      createSnapshot("2", 3000),
      createSnapshot("3", 2000),
    ];

    const sorted = sortSnapshotsByDate(snapshots);

    expect(sorted[0].id).toBe("2"); // 3000 - newest
    expect(sorted[1].id).toBe("3"); // 2000
    expect(sorted[2].id).toBe("1"); // 1000 - oldest
  });

  it("does not mutate original array", () => {
    const snapshots: SnapshotBase[] = [
      createSnapshot("1", 1000),
      createSnapshot("2", 3000),
      createSnapshot("3", 2000),
    ];
    const originalOrder = [...snapshots];

    sortSnapshotsByDate(snapshots);

    expect(snapshots[0].id).toBe(originalOrder[0].id);
    expect(snapshots[1].id).toBe(originalOrder[1].id);
    expect(snapshots[2].id).toBe(originalOrder[2].id);
  });

  it("handles empty array", () => {
    const snapshots: SnapshotBase[] = [];
    const sorted = sortSnapshotsByDate(snapshots);

    expect(sorted).toEqual([]);
    expect(sorted).not.toBe(snapshots); // Returns new array
  });

  it("handles single item array", () => {
    const snapshots: SnapshotBase[] = [createSnapshot("1", 1000)];
    const sorted = sortSnapshotsByDate(snapshots);

    expect(sorted).toHaveLength(1);
    expect(sorted[0].id).toBe("1");
    expect(sorted).not.toBe(snapshots); // Returns new array
  });

  it("handles snapshots with same timestamp", () => {
    const snapshots: SnapshotBase[] = [
      createSnapshot("1", 1000),
      createSnapshot("2", 1000),
    ];
    const sorted = sortSnapshotsByDate(snapshots);

    // Both should be in result, order is stable
    expect(sorted).toHaveLength(2);
    expect(sorted.map((s) => s.createdAt)).toEqual([1000, 1000]);
  });

  it("preserves extended snapshot properties", () => {
    interface ExtendedSnapshot extends SnapshotBase {
      customField: string;
    }

    const snapshots: ExtendedSnapshot[] = [
      { ...createSnapshot("1", 1000), customField: "value1" },
      { ...createSnapshot("2", 2000), customField: "value2" },
    ];

    const sorted = sortSnapshotsByDate(snapshots);

    expect(sorted[0].customField).toBe("value2");
    expect(sorted[1].customField).toBe("value1");
  });
});

describe("formatSnapshotDate", () => {
  it("returns a locale string", () => {
    const timestamp = Date.now();
    const result = formatSnapshotDate(timestamp);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("formats specific date correctly", () => {
    // Use a known timestamp: January 15, 2024, 10:30:00 AM UTC
    const timestamp = new Date("2024-01-15T10:30:00Z").getTime();
    const result = formatSnapshotDate(timestamp);

    // The exact format depends on locale, but should contain year
    expect(result).toContain("2024");
  });

  it("handles zero timestamp (Unix epoch)", () => {
    const result = formatSnapshotDate(0);
    expect(typeof result).toBe("string");
    // Unix epoch is Jan 1, 1970 in UTC, but may show as Dec 31, 1969 in some timezones
    expect(result).toMatch(/1969|1970/);
  });

  it("handles recent timestamps", () => {
    const now = Date.now();
    const result = formatSnapshotDate(now);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });
});

describe("isAtCapacity", () => {
  it("returns true when count equals max", () => {
    expect(isAtCapacity(10, 10)).toBe(true);
  });

  it("returns true when count exceeds max", () => {
    expect(isAtCapacity(11, 10)).toBe(true);
    expect(isAtCapacity(100, 10)).toBe(true);
  });

  it("returns false when count is below max", () => {
    expect(isAtCapacity(9, 10)).toBe(false);
    expect(isAtCapacity(0, 10)).toBe(false);
    expect(isAtCapacity(5, 10)).toBe(false);
  });

  it("works with custom max values", () => {
    expect(isAtCapacity(5, 5)).toBe(true);
    expect(isAtCapacity(4, 5)).toBe(false);
    expect(isAtCapacity(6, 5)).toBe(true);
  });

  it("works with max of 1", () => {
    expect(isAtCapacity(0, 1)).toBe(false);
    expect(isAtCapacity(1, 1)).toBe(true);
    expect(isAtCapacity(2, 1)).toBe(true);
  });

  it("works with count of 0", () => {
    expect(isAtCapacity(0, 0)).toBe(true);
    expect(isAtCapacity(0, 1)).toBe(false);
  });
});

describe("getCapacityErrorMessage", () => {
  it("returns message with max value", () => {
    const message = getCapacityErrorMessage(10);
    expect(message).toBe(
      "Maximum of 10 snapshots. Delete an existing snapshot first."
    );
  });

  it("includes the provided max value in message", () => {
    const message = getCapacityErrorMessage(5);
    expect(message).toContain("5");
    expect(message).toBe(
      "Maximum of 5 snapshots. Delete an existing snapshot first."
    );
  });

  it("works with max of 1", () => {
    const message = getCapacityErrorMessage(1);
    expect(message).toBe(
      "Maximum of 1 snapshots. Delete an existing snapshot first."
    );
  });

  it("works with large max value", () => {
    const message = getCapacityErrorMessage(100);
    expect(message).toBe(
      "Maximum of 100 snapshots. Delete an existing snapshot first."
    );
  });

  it("includes delete instruction", () => {
    const message = getCapacityErrorMessage(10);
    expect(message).toContain("Delete an existing snapshot first");
  });
});
