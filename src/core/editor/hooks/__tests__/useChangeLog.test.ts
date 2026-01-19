/**
 * useChangeLog Hook Tests
 */
import { renderHook, act } from "@testing-library/react";
import { useChangeLog } from "../useChangeLog";

describe("useChangeLog", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2024-01-15T10:30:00"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("basic functionality", () => {
    it("initializes with empty entries", () => {
      const { result } = renderHook(() => useChangeLog());
      expect(result.current.entries).toEqual([]);
      expect(result.current.count).toBe(0);
    });

    it("logs an entry with all fields", () => {
      const { result } = renderHook(() => useChangeLog());

      act(() => {
        result.current.log("edit", "Edited character", [1, 2, 3], "Some details");
      });

      expect(result.current.entries).toHaveLength(1);
      expect(result.current.entries[0]).toMatchObject({
        type: "edit",
        description: "Edited character",
        affectedIndices: [1, 2, 3],
        details: "Some details",
      });
      expect(result.current.count).toBe(1);
    });

    it("logs entries with default values for optional fields", () => {
      const { result } = renderHook(() => useChangeLog());

      act(() => {
        result.current.log("add", "Added character");
      });

      expect(result.current.entries[0]).toMatchObject({
        type: "add",
        description: "Added character",
        affectedIndices: [],
      });
      expect(result.current.entries[0].details).toBeUndefined();
    });

    it("orders entries newest first", () => {
      const { result } = renderHook(() => useChangeLog());

      act(() => {
        result.current.log("edit", "First");
      });

      jest.advanceTimersByTime(1000);

      act(() => {
        result.current.log("edit", "Second");
      });

      expect(result.current.entries[0].description).toBe("Second");
      expect(result.current.entries[1].description).toBe("First");
    });
  });

  describe("clear", () => {
    it("removes all entries", () => {
      const { result } = renderHook(() => useChangeLog());

      act(() => {
        result.current.log("edit", "Entry 1");
        result.current.log("edit", "Entry 2");
      });

      expect(result.current.count).toBe(2);

      act(() => {
        result.current.clear();
      });

      expect(result.current.entries).toEqual([]);
      expect(result.current.count).toBe(0);
    });
  });

  describe("getEntry", () => {
    it("returns entry by ID", () => {
      const { result } = renderHook(() => useChangeLog());

      act(() => {
        result.current.log("edit", "Test entry");
      });

      const id = result.current.entries[0].id;
      const entry = result.current.getEntry(id);

      expect(entry).toBeDefined();
      expect(entry?.description).toBe("Test entry");
    });

    it("returns undefined for non-existent ID", () => {
      const { result } = renderHook(() => useChangeLog());
      expect(result.current.getEntry("non-existent")).toBeUndefined();
    });
  });

  describe("maxEntries", () => {
    it("trims entries when exceeding max", () => {
      const { result } = renderHook(() => useChangeLog({ maxEntries: 3 }));

      act(() => {
        result.current.log("edit", "Entry 1");
        result.current.log("edit", "Entry 2");
        result.current.log("edit", "Entry 3");
        result.current.log("edit", "Entry 4");
      });

      expect(result.current.count).toBe(3);
      // Newest entries are kept
      expect(result.current.entries[0].description).toBe("Entry 4");
      expect(result.current.entries[2].description).toBe("Entry 2");
    });
  });

  describe("enabled option", () => {
    it("does not log when disabled", () => {
      const { result } = renderHook(() => useChangeLog({ enabled: false }));

      act(() => {
        result.current.log("edit", "Should not be logged");
      });

      expect(result.current.count).toBe(0);
    });
  });

  describe("exportAsText", () => {
    it("returns message when no entries", () => {
      const { result } = renderHook(() => useChangeLog());
      expect(result.current.exportAsText()).toBe("No changes logged.");
    });

    it("exports entries in oldest-first order", () => {
      const { result } = renderHook(() => useChangeLog());

      act(() => {
        result.current.log("edit", "First action");
      });

      jest.advanceTimersByTime(60000);

      act(() => {
        result.current.log("add", "Second action", [1, 2]);
      });

      const exported = result.current.exportAsText();

      // First action should appear before second in export
      const firstIndex = exported.indexOf("First action");
      const secondIndex = exported.indexOf("Second action");
      expect(firstIndex).toBeLessThan(secondIndex);

      // Should include affected indices
      expect(exported).toContain("Affected: #1, #2");
    });

    it("uses default export title", () => {
      const { result } = renderHook(() => useChangeLog());

      act(() => {
        result.current.log("edit", "Test");
      });

      const exported = result.current.exportAsText();
      expect(exported).toContain("Change Log");
    });

    it("uses custom export title from options", () => {
      const { result } = renderHook(() =>
        useChangeLog({ exportTitle: "My Editor Log" })
      );

      act(() => {
        result.current.log("edit", "Test");
      });

      const exported = result.current.exportAsText();
      expect(exported).toContain("My Editor Log");
    });

    it("uses override title from parameter", () => {
      const { result } = renderHook(() =>
        useChangeLog({ exportTitle: "Default Title" })
      );

      act(() => {
        result.current.log("edit", "Test");
      });

      const exported = result.current.exportAsText("Override Title");
      expect(exported).toContain("Override Title");
      expect(exported).not.toContain("Default Title");
    });

    it("includes details when present", () => {
      const { result } = renderHook(() => useChangeLog());

      act(() => {
        result.current.log("edit", "Test", [], "Extra info");
      });

      const exported = result.current.exportAsText();
      expect(exported).toContain("Details: Extra info");
    });

    it("truncates long affected indices lists", () => {
      const { result } = renderHook(() => useChangeLog());

      act(() => {
        result.current.log("edit", "Test", [1, 2, 3, 4, 5, 6, 7, 8]);
      });

      const exported = result.current.exportAsText();
      expect(exported).toContain("+3 more");
    });
  });

  describe("typed operations", () => {
    type CustomOps = "draw" | "erase" | "fill";

    it("works with custom operation types", () => {
      const { result } = renderHook(() => useChangeLog<CustomOps>());

      act(() => {
        result.current.log("draw", "Drew a line");
        result.current.log("erase", "Erased pixels");
        result.current.log("fill", "Filled area");
      });

      expect(result.current.entries).toHaveLength(3);
      expect(result.current.entries[0].type).toBe("fill");
      expect(result.current.entries[1].type).toBe("erase");
      expect(result.current.entries[2].type).toBe("draw");
    });
  });
});
