/**
 * Tests for useVirtualScroll hook
 *
 * Tests the virtual scrolling functionality including:
 * - Virtual item calculation
 * - Scroll position tracking
 * - Scrolling to specific indices
 * - Overscan handling
 * - Helper functions
 */

import { renderHook, act } from "@testing-library/react";
import {
  useVirtualScroll,
  getRowIndexForOffset,
  getOffsetForRowIndex,
} from "@/tools/binary-editor/hooks/useVirtualScroll";

describe("useVirtualScroll", () => {
  describe("initialization", () => {
    it("should initialize with correct default values", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      expect(result.current.scrollOffset).toBe(0);
      expect(result.current.totalHeight).toBe(2000); // 100 items * 20px
    });

    it("should calculate correct total height", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 50,
          itemHeight: 30,
          containerHeight: 300,
        }),
      );

      expect(result.current.totalHeight).toBe(1500); // 50 * 30
    });

    it("should return container ref", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      expect(result.current.containerRef).toBeDefined();
      expect(result.current.containerRef.current).toBeNull();
    });
  });

  describe("virtualItems", () => {
    it("should calculate visible items with default overscan", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200, // 10 items visible
        }),
      );

      // Default overscan is 3
      // Visible: ceil(200/20) = 10 items (indices 0-9)
      // With overscan below: 10 + 3 = 13, capped at 99, so 0-13 (14 items)
      const { virtualItems } = result.current;
      expect(virtualItems.length).toBe(14);
      expect(virtualItems[0].index).toBe(0);
      expect(virtualItems[virtualItems.length - 1].index).toBe(13);
    });

    it("should calculate correct item positions", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      const { virtualItems } = result.current;
      expect(virtualItems[0].top).toBe(0);
      expect(virtualItems[1].top).toBe(20);
      expect(virtualItems[2].top).toBe(40);
    });

    it("should set correct item height", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 25,
          containerHeight: 200,
        }),
      );

      const { virtualItems } = result.current;
      expect(virtualItems[0].height).toBe(25);
    });

    it("should respect custom overscan", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
          overscan: 5,
        }),
      );

      // 10 visible items + 5 overscan below = index 15 (0-15)
      const { startIndex, endIndex } = result.current;
      expect(startIndex).toBe(0); // Can't go below 0
      expect(endIndex).toBe(15); // 10 + 5
    });

    it("should not exceed item count", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 10,
          itemHeight: 20,
          containerHeight: 500, // More height than items
        }),
      );

      const { virtualItems, endIndex } = result.current;
      expect(endIndex).toBe(9); // Max index is 9 for 10 items
      expect(virtualItems[virtualItems.length - 1].index).toBe(9);
    });
  });

  describe("startIndex and endIndex", () => {
    it("should start at 0 when scrolled to top", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      expect(result.current.startIndex).toBe(0);
    });

    it("should not have negative startIndex", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
          overscan: 10,
        }),
      );

      expect(result.current.startIndex).toBe(0);
    });
  });

  describe("scrollToIndex", () => {
    it("should have scrollToIndex function", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      expect(typeof result.current.scrollToIndex).toBe("function");
    });

    it("keeps its own ref when none is injected", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      expect(result.current.containerRef.current).toBeNull();
    });

    it("scrolls an injected container and reports it as the container ref", () => {
      // jsdom keeps an assigned scrollTop, so the element records where it was sent.
      const element = document.createElement("div");
      const containerRef = { current: element };

      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
          containerRef,
        }),
      );

      expect(result.current.containerRef).toBe(containerRef);

      act(() => {
        result.current.scrollToIndex(50, "start");
      });

      expect(element.scrollTop).toBe(1000);
      expect(result.current.scrollOffset).toBe(1000);
      // Item 50 is the first visible one; the default overscan of 3 mounts from 47.
      expect(result.current.startIndex).toBe(47);
    });

    it("clamps scrollToOffset on an injected container", () => {
      const element = document.createElement("div");
      const containerRef = { current: element };

      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
          containerRef,
        }),
      );

      act(() => {
        result.current.scrollToOffset(5000);
      });

      // 100 items of 20px leave 1800px of scrollable range above a 200px viewport.
      expect(element.scrollTop).toBe(1800);
      expect(result.current.scrollOffset).toBe(1800);
    });
  });

  describe("scrollToOffset", () => {
    it("should have scrollToOffset function", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      expect(typeof result.current.scrollToOffset).toBe("function");
    });
  });

  describe("onScroll handler", () => {
    it("should have onScroll handler", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      expect(typeof result.current.onScroll).toBe("function");
    });

    it("should update scroll offset on scroll event", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      const mockEvent = {
        currentTarget: { scrollTop: 100 },
      } as unknown as React.UIEvent<HTMLDivElement>;

      act(() => {
        result.current.onScroll(mockEvent);
      });

      expect(result.current.scrollOffset).toBe(100);
    });

    it("should update visible items when scrolling", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 200,
          overscan: 0, // No overscan for easier testing
        }),
      );

      // Initially at scroll 0
      expect(result.current.startIndex).toBe(0);

      // Scroll to 200px (10 rows down)
      const mockEvent = {
        currentTarget: { scrollTop: 200 },
      } as unknown as React.UIEvent<HTMLDivElement>;

      act(() => {
        result.current.onScroll(mockEvent);
      });

      expect(result.current.startIndex).toBe(10);
      expect(result.current.virtualItems[0].index).toBe(10);
    });
  });

  describe("edge cases", () => {
    it("should handle empty list", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 0,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      expect(result.current.totalHeight).toBe(0);
      expect(result.current.virtualItems.length).toBe(0);
    });

    it("should handle single item", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 1,
          itemHeight: 20,
          containerHeight: 200,
        }),
      );

      expect(result.current.virtualItems.length).toBe(1);
      expect(result.current.virtualItems[0].index).toBe(0);
    });

    it("should handle very small container", () => {
      const { result } = renderHook(() =>
        useVirtualScroll({
          itemCount: 100,
          itemHeight: 20,
          containerHeight: 10, // Smaller than one item
        }),
      );

      // Should still render items with overscan
      expect(result.current.virtualItems.length).toBeGreaterThan(0);
    });
  });

  describe("rerendering with new props", () => {
    it("should update when itemCount changes", () => {
      const { result, rerender } = renderHook(
        ({ itemCount }) =>
          useVirtualScroll({
            itemCount,
            itemHeight: 20,
            containerHeight: 200,
          }),
        { initialProps: { itemCount: 100 } },
      );

      expect(result.current.totalHeight).toBe(2000);

      rerender({ itemCount: 50 });

      expect(result.current.totalHeight).toBe(1000);
    });

    it("should update when itemHeight changes", () => {
      const { result, rerender } = renderHook(
        ({ itemHeight }) =>
          useVirtualScroll({
            itemCount: 100,
            itemHeight,
            containerHeight: 200,
          }),
        { initialProps: { itemHeight: 20 } },
      );

      expect(result.current.totalHeight).toBe(2000);

      rerender({ itemHeight: 30 });

      expect(result.current.totalHeight).toBe(3000);
    });

    it("should update when containerHeight changes", () => {
      const { result, rerender } = renderHook(
        ({ containerHeight }) =>
          useVirtualScroll({
            itemCount: 100,
            itemHeight: 20,
            containerHeight,
            overscan: 0,
          }),
        { initialProps: { containerHeight: 200 } },
      );

      // 200px / 20px = 10 visible items (indices 0-9), endIndex = 10
      expect(result.current.endIndex).toBe(10);

      rerender({ containerHeight: 400 });

      // 400px / 20px = 20 visible items, endIndex = 20
      expect(result.current.endIndex).toBe(20);
    });
  });
});

describe("getRowIndexForOffset", () => {
  it("should calculate correct row index", () => {
    expect(getRowIndexForOffset(0, 16)).toBe(0);
    expect(getRowIndexForOffset(15, 16)).toBe(0);
    expect(getRowIndexForOffset(16, 16)).toBe(1);
    expect(getRowIndexForOffset(32, 16)).toBe(2);
  });

  it("should handle different bytes per row", () => {
    expect(getRowIndexForOffset(0, 8)).toBe(0);
    expect(getRowIndexForOffset(7, 8)).toBe(0);
    expect(getRowIndexForOffset(8, 8)).toBe(1);
    expect(getRowIndexForOffset(16, 8)).toBe(2);
  });

  it("should handle offset in middle of row", () => {
    expect(getRowIndexForOffset(5, 16)).toBe(0);
    expect(getRowIndexForOffset(20, 16)).toBe(1);
    expect(getRowIndexForOffset(100, 16)).toBe(6);
  });
});

describe("getOffsetForRowIndex", () => {
  it("should calculate correct offset for row", () => {
    expect(getOffsetForRowIndex(0, 16)).toBe(0);
    expect(getOffsetForRowIndex(1, 16)).toBe(16);
    expect(getOffsetForRowIndex(2, 16)).toBe(32);
    expect(getOffsetForRowIndex(10, 16)).toBe(160);
  });

  it("should handle different bytes per row", () => {
    expect(getOffsetForRowIndex(0, 8)).toBe(0);
    expect(getOffsetForRowIndex(1, 8)).toBe(8);
    expect(getOffsetForRowIndex(2, 8)).toBe(16);
    expect(getOffsetForRowIndex(10, 8)).toBe(80);
  });
});
