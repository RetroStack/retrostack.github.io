/**
 * useVirtualScroll - Virtual scrolling hook for large data sets
 *
 * Enables efficient rendering of large binary files by only rendering
 * visible rows plus a small buffer. Supports smooth scrolling and
 * programmatic navigation to specific offsets.
 */

import { useState, useCallback, useRef, useEffect, useMemo } from "react";

export interface VirtualScrollOptions {
  /** Total number of items */
  itemCount: number;
  /** Height of each item in pixels */
  itemHeight: number;
  /** Height of the container in pixels */
  containerHeight: number;
  /** Number of items to render above/below visible area */
  overscan?: number;
}

export interface VirtualScrollResult {
  /** Index of first visible item */
  startIndex: number;
  /** Index of last visible item */
  endIndex: number;
  /** Items to render (with overscan) */
  virtualItems: VirtualItem[];
  /** Total height of all items (for scroll container) */
  totalHeight: number;
  /** Current scroll offset */
  scrollOffset: number;
  /** Ref to attach to scroll container */
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** Scroll to a specific item index */
  scrollToIndex: (index: number, align?: ScrollAlign) => void;
  /** Scroll to a specific offset (in pixels) */
  scrollToOffset: (offset: number) => void;
  /** Handle scroll event */
  onScroll: (event: React.UIEvent<HTMLDivElement>) => void;
}

export interface VirtualItem {
  /** Index of the item */
  index: number;
  /** Top position in pixels */
  top: number;
  /** Height of the item */
  height: number;
}

export type ScrollAlign = "start" | "center" | "end" | "auto";

/**
 * Hook for virtual scrolling of large lists
 */
export function useVirtualScroll({
  itemCount,
  itemHeight,
  containerHeight,
  overscan = 3,
}: VirtualScrollOptions): VirtualScrollResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollOffset, setScrollOffset] = useState(0);

  // Calculate total height
  const totalHeight = itemCount * itemHeight;

  // Calculate visible range
  const { startIndex, endIndex } = useMemo(() => {
    const start = Math.floor(scrollOffset / itemHeight);
    const visibleCount = Math.ceil(containerHeight / itemHeight);
    const end = Math.min(start + visibleCount, itemCount - 1);

    return {
      startIndex: Math.max(0, start - overscan),
      endIndex: Math.min(itemCount - 1, end + overscan),
    };
  }, [scrollOffset, itemHeight, containerHeight, itemCount, overscan]);

  // Generate virtual items
  const virtualItems = useMemo(() => {
    const items: VirtualItem[] = [];
    for (let i = startIndex; i <= endIndex; i++) {
      items.push({
        index: i,
        top: i * itemHeight,
        height: itemHeight,
      });
    }
    return items;
  }, [startIndex, endIndex, itemHeight]);

  // Handle scroll event
  const onScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    const target = event.currentTarget;
    setScrollOffset(target.scrollTop);
  }, []);

  // Scroll to specific index
  const scrollToIndex = useCallback(
    (index: number, align: ScrollAlign = "auto") => {
      const container = containerRef.current;
      if (!container) return;

      const itemTop = index * itemHeight;
      const itemBottom = itemTop + itemHeight;
      const viewportTop = container.scrollTop;
      const viewportBottom = viewportTop + containerHeight;

      let newScrollTop: number;

      switch (align) {
        case "start":
          newScrollTop = itemTop;
          break;
        case "center":
          newScrollTop = itemTop - containerHeight / 2 + itemHeight / 2;
          break;
        case "end":
          newScrollTop = itemBottom - containerHeight;
          break;
        case "auto":
        default:
          // Only scroll if item is not fully visible
          if (itemTop < viewportTop) {
            newScrollTop = itemTop;
          } else if (itemBottom > viewportBottom) {
            newScrollTop = itemBottom - containerHeight;
          } else {
            return; // Already visible
          }
          break;
      }

      // Clamp to valid range
      newScrollTop = Math.max(0, Math.min(newScrollTop, totalHeight - containerHeight));
      container.scrollTop = newScrollTop;
      setScrollOffset(newScrollTop);
    },
    [itemHeight, containerHeight, totalHeight]
  );

  // Scroll to specific offset
  const scrollToOffset = useCallback(
    (offset: number) => {
      const container = containerRef.current;
      if (!container) return;

      const clampedOffset = Math.max(0, Math.min(offset, totalHeight - containerHeight));
      container.scrollTop = clampedOffset;
      setScrollOffset(clampedOffset);
    },
    [totalHeight, containerHeight]
  );

  // Sync scroll position on mount and when container changes
  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      setScrollOffset(container.scrollTop);
    }
  }, []);

  return {
    startIndex,
    endIndex,
    virtualItems,
    totalHeight,
    scrollOffset,
    containerRef,
    scrollToIndex,
    scrollToOffset,
    onScroll,
  };
}

/**
 * Calculate which row contains a given byte offset
 */
export function getRowIndexForOffset(offset: number, bytesPerRow: number): number {
  return Math.floor(offset / bytesPerRow);
}

/**
 * Calculate the byte offset for the start of a row
 */
export function getOffsetForRowIndex(rowIndex: number, bytesPerRow: number): number {
  return rowIndex * bytesPerRow;
}
