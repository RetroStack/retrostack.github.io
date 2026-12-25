/**
 * HexDataGrid - Main hex editor grid component
 *
 * Features:
 * - Virtual scrolling for large files: the `overflow-auto` container is both
 *   measured (`useResizeObserver`) and scrolled (`useVirtualScroll` is given
 *   the same ref), and its scroll events decide which rows are mounted
 * - Byte selection (single, range, shift-click)
 * - Keyboard navigation
 * - Edit mode for direct byte input
 * - Search result highlighting
 * - Region highlighting
 */

"use client";

import { memo, useCallback, useId, useMemo, useEffect, useState } from "react";
import { HexRow } from "./HexRow";
import { useVirtualScroll, getRowIndexForOffset } from "@/tools/binary-editor/hooks/useVirtualScroll";
import { useResizeObserver } from "@/core/hooks/useResizeObserver";
import type { DisplaySettings, ByteSelection, SearchMatch, Region } from "@/tools/binary-editor/lib/types";
import type { ModifiedOffsets } from "@/tools/binary-editor/lib/analysis/modified";

export interface HexDataGridProps {
  /** Binary data to display */
  data: Uint8Array;
  /** Display settings */
  displaySettings: DisplaySettings;
  /** Current selection */
  selection: ByteSelection | null;
  /** Current cursor offset */
  cursorOffset: number;
  /** Set of modified byte offsets */
  modifiedOffsets?: ModifiedOffsets;
  /** Search matches to highlight */
  searchMatches?: SearchMatch[];
  /** Current search match index */
  currentMatchIndex?: number;
  /** Regions to highlight */
  regions?: Region[];
  /** Called when selection changes */
  onSelectionChange: (selection: ByteSelection | null) => void;
  /** Called when cursor moves */
  onCursorChange: (offset: number) => void;
  /**
   * Called when a byte is committed in the grid.
   *
   * Required, deliberately. This was optional, and the one production call site
   * did not pass it - so every edit funnelled into `onByteEdit?.()`, the optional
   * chaining swallowed it, and the grid looked like it was editing (the input
   * opened, the cursor advanced) while writing nothing. Making it required turns
   * that into a compile error instead of silence.
   */
  onByteEdit: (offset: number, value: number) => void;
  /** Called when user scrolls */
  onScroll?: (scrollTop: number) => void;
  /**
   * A tap extends the selection from where it began, as Shift and a click do.
   * For a screen that is touched: a finger has no Shift, and its drag scrolls.
   */
  rangeSelect?: boolean;
  /** Additional class name */
  className?: string;
}

// Row height in pixels (based on font size and padding)
const ROW_HEIGHT = 20;

/**
 * Main hex editor grid with virtual scrolling
 */
export const HexDataGrid = memo(function HexDataGrid({
  data,
  displaySettings,
  selection,
  cursorOffset,
  modifiedOffsets,
  searchMatches,
  currentMatchIndex,
  regions,
  onSelectionChange,
  onCursorChange,
  onByteEdit,
  onScroll,
  rangeSelect = false,
  className = "",
}: HexDataGridProps) {
  const { ref: containerRef, size } = useResizeObserver<HTMLDivElement>();
  const gridId = useId();
  const [editingOffset, setEditingOffset] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Track parent's available height for proper content-based sizing
  const [maxAvailableHeight, setMaxAvailableHeight] = useState<number>(400);

  // Measure parent's available height on mount and resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container?.parentElement) return;

    const measureParent = () => {
      const parent = container.parentElement;
      if (parent) {
        setMaxAvailableHeight(parent.clientHeight || 400);
      }
    };

    measureParent();

    // Re-measure on window resize
    window.addEventListener("resize", measureParent);
    return () => window.removeEventListener("resize", measureParent);
  }, [containerRef]);

  // Use container height directly from size, with fallback
  const containerHeight = size.height > 0 ? size.height : 400;

  // Calculate number of rows
  const rowCount = Math.ceil(data.length / displaySettings.bytesPerRow);

  // Set up virtual scrolling
  const {
    virtualItems,
    totalHeight,
    scrollToIndex,
    onScroll: handleVirtualScroll,
  } = useVirtualScroll({
    itemCount: rowCount,
    itemHeight: ROW_HEIGHT,
    containerHeight,
    overscan: 5,
    // The element measured above is the one that scrolls: `scrollToIndex` has
    // to write `scrollTop` on the same node the scroll handler reads it from.
    containerRef,
  });

  // Build highlight map from search matches and regions
  const highlights = useMemo(() => {
    const map = new Map<number, string>();

    // Add region highlights
    regions?.forEach((region) => {
      for (let i = region.start; i <= region.end && i < data.length; i++) {
        map.set(i, region.color);
      }
    });

    // Add search match highlights (overwrites region colors)
    searchMatches?.forEach((match, index) => {
      const color = index === currentMatchIndex ? "#00f5ff" : "#ffb800"; // cyan for current, amber for others
      for (let i = match.offset; i < match.offset + match.length && i < data.length; i++) {
        map.set(i, color);
      }
    });

    return map;
  }, [searchMatches, currentMatchIndex, regions, data.length]);

  // Handle scroll events
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      handleVirtualScroll(e);
      onScroll?.(e.currentTarget.scrollTop);
    },
    [handleVirtualScroll, onScroll],
  );

  // Handle cell click
  const handleCellClick = useCallback(
    (offset: number, event: React.MouseEvent) => {
      if ((event.shiftKey || rangeSelect) && selection) {
        // Extend selection from anchor
        onSelectionChange({
          start: selection.anchor,
          end: offset,
          anchor: selection.anchor,
        });
      } else {
        // New selection
        onSelectionChange({
          start: offset,
          end: offset,
          anchor: offset,
        });
      }
      onCursorChange(offset);
      setEditingOffset(null);
    },
    [selection, rangeSelect, onSelectionChange, onCursorChange],
  );

  // Handle cell double-click (enter edit mode)
  const handleCellDoubleClick = useCallback((offset: number) => {
    setEditingOffset(offset);
  }, []);

  // A cell's editor takes the focus and is gone once it commits or cancels, and the
  // keys then go nowhere: the arrows were dead after every edit. The grid takes the
  // focus back, unless the user has gone to something else in the meantime.
  const refocusGrid = useCallback(() => {
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || active === document.body) containerRef.current?.focus({ preventScroll: true });
    });
  }, [containerRef]);

  // Handle cell edit
  const handleCellEdit = useCallback(
    (offset: number, value: number) => {
      onByteEdit(offset, value);
      setEditingOffset(null);
      refocusGrid();

      // Move cursor to next byte
      if (offset < data.length - 1) {
        const nextOffset = offset + 1;
        onCursorChange(nextOffset);
        onSelectionChange({
          start: nextOffset,
          end: nextOffset,
          anchor: nextOffset,
        });
      }
    },
    [onByteEdit, data.length, onCursorChange, onSelectionChange, refocusGrid],
  );

  // Handle edit cancel
  const handleEditCancel = useCallback(() => {
    setEditingOffset(null);
    refocusGrid();
  }, [refocusGrid]);

  // Handle mouse enter for drag selection
  const handleCellMouseEnter = useCallback(
    (offset: number, event: React.MouseEvent) => {
      if (isDragging && event.buttons === 1 && selection) {
        onSelectionChange({
          start: selection.anchor,
          end: offset,
          anchor: selection.anchor,
        });
        onCursorChange(offset);
      }
    },
    [isDragging, selection, onSelectionChange, onCursorChange],
  );

  // Handle mouse down (start drag)
  const handleMouseDown = useCallback(() => {
    setIsDragging(true);
  }, []);

  // Handle mouse up (end drag)
  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // A key typed into a cell's editor is the editor's. Its Enter commits the byte, and
      // arriving here as well it opened the editor again on the byte just left; its arrows
      // move the caret in the field, and moved the cursor under it too.
      if (e.target instanceof HTMLInputElement) return;

      const { bytesPerRow } = displaySettings;
      let newOffset = cursorOffset;
      let handled = true;

      switch (e.key) {
        case "ArrowUp":
          newOffset = Math.max(0, cursorOffset - bytesPerRow);
          break;
        case "ArrowDown":
          newOffset = Math.min(data.length - 1, cursorOffset + bytesPerRow);
          break;
        case "ArrowLeft":
          newOffset = Math.max(0, cursorOffset - 1);
          break;
        case "ArrowRight":
          newOffset = Math.min(data.length - 1, cursorOffset + 1);
          break;
        case "Home":
          // Ctrl, or Cmd on a Mac, as the page's own shortcut takes either.
          if (e.ctrlKey || e.metaKey) {
            newOffset = 0;
          } else {
            // Start of current row
            newOffset = Math.floor(cursorOffset / bytesPerRow) * bytesPerRow;
          }
          break;
        case "End":
          if (e.ctrlKey || e.metaKey) {
            newOffset = data.length - 1;
          } else {
            // End of current row
            newOffset = Math.min(
              data.length - 1,
              Math.floor(cursorOffset / bytesPerRow) * bytesPerRow + bytesPerRow - 1,
            );
          }
          break;
        case "PageUp":
          newOffset = Math.max(0, cursorOffset - Math.floor(containerHeight / ROW_HEIGHT) * bytesPerRow);
          break;
        case "PageDown":
          newOffset = Math.min(data.length - 1, cursorOffset + Math.floor(containerHeight / ROW_HEIGHT) * bytesPerRow);
          break;
        case "Escape":
          setEditingOffset(null);
          handled = true;
          break;
        case "Enter":
        case "F2":
          // Enter edit mode
          setEditingOffset(cursorOffset);
          break;
        default:
          handled = false;
          break;
      }

      if (handled) {
        e.preventDefault();

        if (newOffset !== cursorOffset) {
          onCursorChange(newOffset);

          if (e.shiftKey && selection) {
            // Extend selection
            onSelectionChange({
              start: selection.anchor,
              end: newOffset,
              anchor: selection.anchor,
            });
          } else if (!e.shiftKey) {
            // Move cursor without extending selection
            onSelectionChange({
              start: newOffset,
              end: newOffset,
              anchor: newOffset,
            });
          }

          // Scroll to make cursor visible
          const rowIndex = getRowIndexForOffset(newOffset, bytesPerRow);
          scrollToIndex(rowIndex, "auto");
        }
      }
    },
    [
      cursorOffset,
      data.length,
      displaySettings,
      selection,
      containerHeight,
      onCursorChange,
      onSelectionChange,
      scrollToIndex,
    ],
  );

  // Scroll to cursor on mount and when cursor changes externally
  useEffect(() => {
    const rowIndex = getRowIndexForOffset(cursorOffset, displaySettings.bytesPerRow);
    scrollToIndex(rowIndex, "auto");
  }, [cursorOffset, displaySettings.bytesPerRow, scrollToIndex]);

  // Compute container height: size to content, but cap at available space
  // This allows small files to show at their natural height without extra empty space
  const computedHeight = Math.min(totalHeight, maxAvailableHeight);

  return (
    <div
      ref={containerRef}
      className={`
        overflow-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-retro-cyan/60
        bg-retro-dark
        ${className}
      `}
      style={{ height: computedHeight }}
      tabIndex={0}
      role="grid"
      aria-label="Hex bytes"
      aria-rowcount={rowCount}
      aria-activedescendant={data.length > 0 ? `${gridId}-${cursorOffset}` : undefined}
      data-testid="hex-data-grid"
      onKeyDown={handleKeyDown}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onScroll={handleScroll}
    >
      {/*
        Virtual scroll spacer: full content height, with the visible rows
        absolutely positioned inside it. It has no overflow of its own and never
        scrolls, which is why an `onScroll` placed here never fired - React
        attaches scroll listeners to the element carrying the prop, and scroll
        events do not bubble.
      */}
      <div style={{ height: totalHeight, position: "relative" }}>
        {/* Render visible rows */}
        {virtualItems.map((virtualItem) => {
          const rowOffset = virtualItem.index * displaySettings.bytesPerRow;
          const rowEnd = Math.min(rowOffset + displaySettings.bytesPerRow, data.length);
          const rowBytes = data.slice(rowOffset, rowEnd);

          return (
            <div
              key={virtualItem.index}
              style={{
                position: "absolute",
                top: virtualItem.top,
                left: 0,
                right: 0,
                height: ROW_HEIGHT,
              }}
              className="px-4"
            >
              <HexRow
                rowOffset={rowOffset}
                bytes={rowBytes}
                dataLength={data.length}
                displaySettings={displaySettings}
                selection={selection}
                cursorOffset={cursorOffset}
                modifiedOffsets={modifiedOffsets}
                highlights={highlights}
                editingOffset={editingOffset}
                cellIdPrefix={gridId}
                onCellClick={handleCellClick}
                onCellDoubleClick={handleCellDoubleClick}
                onCellEdit={handleCellEdit}
                onEditCancel={handleEditCancel}
                onCellMouseEnter={handleCellMouseEnter}
                onAsciiClick={handleCellClick}
              />
            </div>
          );
        })}
      </div>

      {/* Empty state */}
      {data.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-gray-400">No data to display</div>
      )}
    </div>
  );
});

HexDataGrid.displayName = "HexDataGrid";
