/**
 * DiffView Component
 *
 * Side-by-side binary comparison view with synchronized scrolling.
 * Shows two hex views with difference highlighting.
 *
 * @module tools/binary-editor/views/compare/components/DiffView
 */
"use client";

import { memo, useCallback, useMemo, useEffect } from "react";
import { useResizeObserver } from "@/core/hooks/useResizeObserver";
import { useVirtualScroll } from "@/tools/binary-editor/hooks/useVirtualScroll";
import type { DiffResult, DiffType } from "@/tools/binary-editor/lib/diff/compare";
import { getDiffTypeAtOffset, getRegionAtOffset } from "@/tools/binary-editor/lib/diff/compare";
import { formatOffsetHex, byteToHex } from "@/tools/binary-editor/lib/utils/conversion";
import { byteToAscii } from "@/tools/binary-editor/lib/utils/formatting";

/**
 * Props for DiffView
 */
export interface DiffViewProps {
  /** Left/original binary data */
  leftData: Uint8Array;
  /** Right/new binary data */
  rightData: Uint8Array;
  /** Diff result from comparison */
  diffResult: DiffResult;
  /** Bytes per row (default: 16) */
  bytesPerRow?: number;
  /** Current scroll offset (for controlled scrolling) */
  scrollOffset?: number;
  /** Callback when scroll changes */
  onScroll?: (scrollOffset: number) => void;
  /** Currently selected/focused offset */
  focusOffset?: number;
  /** Callback when focus changes */
  onFocusChange?: (offset: number) => void;
  /** Whether to show ASCII sidebar */
  showAscii?: boolean;
  /** Whether to show offsets */
  showOffsets?: boolean;
  /** Additional CSS classes */
  className?: string;
}

// Row height in pixels
const ROW_HEIGHT = 20;

/**
 * Get diff class for a byte
 */
function getDiffClass(type: DiffType): string {
  switch (type) {
    case "modified":
      return "bg-amber-500/30 text-amber-200";
    case "added":
      return "bg-green-500/30 text-green-200";
    case "removed":
      return "bg-red-500/30 text-red-200";
    default:
      return "";
  }
}

/**
 * Single row in the diff view
 */
interface DiffRowProps {
  rowIndex: number;
  leftData: Uint8Array;
  rightData: Uint8Array;
  diffResult: DiffResult;
  bytesPerRow: number;
  showAscii: boolean;
  showOffsets: boolean;
  focusOffset: number;
  onByteClick?: (offset: number) => void;
}

const DiffRow = memo(function DiffRow({
  rowIndex,
  leftData,
  rightData,
  diffResult,
  bytesPerRow,
  showAscii,
  showOffsets,
  focusOffset,
  onByteClick,
}: DiffRowProps) {
  const startOffset = rowIndex * bytesPerRow;

  // Build byte cells for left side
  const leftCells = useMemo(() => {
    const cells: React.ReactNode[] = [];
    for (let i = 0; i < bytesPerRow; i++) {
      const offset = startOffset + i;
      const inLeft = offset < leftData.length;
      const diffType = getDiffTypeAtOffset(diffResult, offset);
      const isInFocusRegion = getRegionAtOffset(diffResult, offset) !== null;
      const isFocus = offset === focusOffset;

      cells.push(
        <span
          key={`left-${offset}`}
          className={`
            px-0.5 cursor-pointer font-mono text-xs
            ${inLeft ? getDiffClass(diffType === "removed" ? "removed" : diffType === "modified" ? "modified" : "unchanged") : "text-gray-600"}
            ${isFocus ? "ring-1 ring-retro-cyan rounded" : ""}
            ${isInFocusRegion && !isFocus ? "opacity-80" : ""}
          `}
          onClick={() => onByteClick?.(offset)}
        >
          {inLeft ? byteToHex(leftData[offset]) : "  "}
        </span>,
      );
    }
    return cells;
  }, [startOffset, bytesPerRow, leftData, diffResult, focusOffset, onByteClick]);

  // Build byte cells for right side
  const rightCells = useMemo(() => {
    const cells: React.ReactNode[] = [];
    for (let i = 0; i < bytesPerRow; i++) {
      const offset = startOffset + i;
      const inRight = offset < rightData.length;
      const diffType = getDiffTypeAtOffset(diffResult, offset);
      const isInFocusRegion = getRegionAtOffset(diffResult, offset) !== null;
      const isFocus = offset === focusOffset;

      cells.push(
        <span
          key={`right-${offset}`}
          className={`
            px-0.5 cursor-pointer font-mono text-xs
            ${inRight ? getDiffClass(diffType === "added" ? "added" : diffType === "modified" ? "modified" : "unchanged") : "text-gray-600"}
            ${isFocus ? "ring-1 ring-retro-cyan rounded" : ""}
            ${isInFocusRegion && !isFocus ? "opacity-80" : ""}
          `}
          onClick={() => onByteClick?.(offset)}
        >
          {inRight ? byteToHex(rightData[offset]) : "  "}
        </span>,
      );
    }
    return cells;
  }, [startOffset, bytesPerRow, rightData, diffResult, focusOffset, onByteClick]);

  // Build ASCII for left side
  const leftAscii = useMemo(() => {
    if (!showAscii) return null;
    const chars: string[] = [];
    for (let i = 0; i < bytesPerRow; i++) {
      const offset = startOffset + i;
      if (offset < leftData.length) {
        chars.push(byteToAscii(leftData[offset]));
      } else {
        chars.push(" ");
      }
    }
    return chars.join("");
  }, [showAscii, startOffset, bytesPerRow, leftData]);

  // Build ASCII for right side
  const rightAscii = useMemo(() => {
    if (!showAscii) return null;
    const chars: string[] = [];
    for (let i = 0; i < bytesPerRow; i++) {
      const offset = startOffset + i;
      if (offset < rightData.length) {
        chars.push(byteToAscii(rightData[offset]));
      } else {
        chars.push(" ");
      }
    }
    return chars.join("");
  }, [showAscii, startOffset, bytesPerRow, rightData]);

  return (
    <div className="flex h-5 text-xs font-mono border-b border-retro-grid/10">
      {/* Offset column */}
      {showOffsets && (
        <div className="w-20 flex-shrink-0 px-2 text-gray-400 bg-retro-dark/50 flex items-center">
          {formatOffsetHex(startOffset)}
        </div>
      )}

      {/* Left side */}
      <div className="flex-1 flex items-center px-1 border-r border-retro-grid/30">
        <div className="flex gap-0.5">{leftCells}</div>
        {showAscii && <div className="ml-2 text-gray-400 border-l border-retro-grid/20 pl-2">{leftAscii}</div>}
      </div>

      {/* Right side */}
      <div className="flex-1 flex items-center px-1">
        <div className="flex gap-0.5">{rightCells}</div>
        {showAscii && <div className="ml-2 text-gray-400 border-l border-retro-grid/20 pl-2">{rightAscii}</div>}
      </div>
    </div>
  );
});

/**
 * DiffView Component
 *
 * Side-by-side binary comparison with synchronized scrolling.
 */
export const DiffView = memo(function DiffView({
  leftData,
  rightData,
  diffResult,
  bytesPerRow = 16,
  scrollOffset,
  onScroll,
  focusOffset = 0,
  onFocusChange,
  showAscii = true,
  showOffsets = true,
  className = "",
}: DiffViewProps) {
  const { ref: containerRef, size } = useResizeObserver<HTMLDivElement>();

  // Container height with fallback
  const containerHeight = size.height > 0 ? size.height : 400;

  // Calculate row count based on max length
  const rowCount = Math.ceil(diffResult.maxLength / bytesPerRow);

  // Virtual scrolling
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
    // Same element as the one measured above; without it `scrollToIndex` had
    // no container and the scroll-to-focus effect below was a no-op.
    containerRef,
  });

  // Handle scroll event
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const scrollTop = e.currentTarget.scrollTop;
      handleVirtualScroll(e);
      onScroll?.(scrollTop);
    },
    [handleVirtualScroll, onScroll],
  );

  // Sync external scroll offset
  useEffect(() => {
    if (scrollOffset !== undefined && containerRef.current) {
      const current = containerRef.current.scrollTop;
      if (Math.abs(current - scrollOffset) > 1) {
        containerRef.current.scrollTop = scrollOffset;
      }
    }
  }, [scrollOffset, containerRef]);

  // Scroll to focus offset when it changes
  useEffect(() => {
    const rowIndex = Math.floor(focusOffset / bytesPerRow);
    scrollToIndex(rowIndex);
  }, [focusOffset, bytesPerRow, scrollToIndex]);

  // Handle byte click
  const handleByteClick = useCallback(
    (offset: number) => {
      onFocusChange?.(offset);
    },
    [onFocusChange],
  );

  return (
    <div className={`flex flex-col h-full bg-retro-navy ${className}`}>
      {/* Header */}
      <div className="flex h-6 text-xs font-mono border-b border-retro-grid/30 bg-retro-dark/50">
        {showOffsets && <div className="w-20 flex-shrink-0 px-2 text-gray-400 flex items-center">Offset</div>}
        <div className="flex-1 px-2 text-gray-400 flex items-center border-r border-retro-grid/30">Original</div>
        <div className="flex-1 px-2 text-gray-400 flex items-center">Modified</div>
      </div>

      {/* Scrollable content */}
      <div ref={containerRef} className="flex-1 overflow-auto" onScroll={handleScroll}>
        <div style={{ height: totalHeight, position: "relative" }}>
          {virtualItems.map((item) => (
            <div
              key={item.index}
              style={{
                position: "absolute",
                top: item.top,
                height: ROW_HEIGHT,
                left: 0,
                right: 0,
              }}
            >
              <DiffRow
                rowIndex={item.index}
                leftData={leftData}
                rightData={rightData}
                diffResult={diffResult}
                bytesPerRow={bytesPerRow}
                showAscii={showAscii}
                showOffsets={showOffsets}
                focusOffset={focusOffset}
                onByteClick={handleByteClick}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

export default DiffView;
