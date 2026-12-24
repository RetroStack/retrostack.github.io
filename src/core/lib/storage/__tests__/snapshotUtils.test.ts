/**
 * Tests for snapshot utilities
 */

import {
  DEFAULT_MAX_SNAPSHOTS,
  sortSnapshotsByDate,
  getCapacityErrorMessage,
  defaultSnapshotName,
} from "../snapshotUtils";
import type { SnapshotBase } from "../snapshotInterfaces";

describe("DEFAULT_MAX_SNAPSHOTS", () => {
  it("is 10", () => {
    expect(DEFAULT_MAX_SNAPSHOTS).toBe(10);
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

describe("getCapacityErrorMessage", () => {
  it("says what the limit is per, where it is told", () => {
    expect(getCapacityErrorMessage(10, "character set")).toBe("Maximum of 10 snapshots per character set. Delete an existing snapshot first.");
    expect(getCapacityErrorMessage(10, "document")).toBe("Maximum of 10 snapshots per document. Delete an existing snapshot first.");
  });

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

/*
 * The name a new snapshot is offered. The shared snapshots dialog and the
 * character editor's own each wrote it out, the second one twice.
 */
describe("defaultSnapshotName", () => {
  it("is \"Snapshot\" and the moment: month, day, hour and minute", () => {
    // A quarter past three in the afternoon, local time; the space before PM is a narrow one in newer runtimes.
    expect(defaultSnapshotName(new Date(2026, 0, 15, 15, 5), "en-US")).toMatch(/^Snapshot - Jan 15, 3:05\sPM$/);
    expect(defaultSnapshotName(new Date(2026, 11, 3, 9, 30), "en-US")).toMatch(/^Snapshot - Dec 3, 9:30\sAM$/);
  });

  /*
   * The moment was always written the US way, whoever was reading: "Jan 15,
   * 3:05 PM" in a list whose dates, a line below, were in the reader's own
   * form. It is written as the reader's locale writes it.
   */
  it("writes the moment the way the reader's locale does, not always the US way", () => {
    const moment = new Date(2026, 0, 15, 15, 5);

    expect(defaultSnapshotName(moment, "en-GB")).toMatch(/^Snapshot - 15 Jan,? 15:05$/);
    expect(defaultSnapshotName(moment, "de-DE")).toMatch(/^Snapshot - 15\. Jan\.?,? 15:05$/);
  });

  it("asks for the reader's own locale when it is told none", () => {
    const written = jest.spyOn(Date.prototype, "toLocaleString");
    try {
      defaultSnapshotName(new Date(2026, 0, 15, 15, 5));

      // `undefined` is the runtime's default locale: the browser's.
      expect(written.mock.calls.map((call) => call[0])).toEqual([undefined]);
    } finally {
      written.mockRestore();
    }
  });

  it("leaves the year and the seconds out: the list beside it shows the full date", () => {
    const name = defaultSnapshotName(new Date(2026, 5, 20, 23, 59, 58));

    expect(name).not.toContain("2026");
    expect(name).not.toContain("58");
  });

  it("takes now when it is given no moment", () => {
    const before = defaultSnapshotName(new Date());
    const name = defaultSnapshotName();
    const after = defaultSnapshotName(new Date());

    // Whichever minute it fell in.
    expect([before, after]).toContain(name);
  });
});
