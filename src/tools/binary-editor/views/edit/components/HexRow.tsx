/**
 * HexRow - A single row in the hex editor
 *
 * Displays:
 * - Offset column (address)
 * - Hex bytes (grouped)
 * - ASCII representation
 *
 * Used by HexDataGrid for each visible row.
 */

import { memo, useCallback } from "react";
import { HexCell } from "./HexCell";
import type { DisplaySettings, ByteSelection } from "@/tools/binary-editor/lib/types";
import { formatOffset, byteToAscii } from "@/tools/binary-editor/lib/utils/formatting";
import type { ModifiedOffsets } from "@/tools/binary-editor/lib/analysis/modified";

export interface HexRowProps {
  /** Starting byte offset for this row */
  rowOffset: number;
  /** Bytes to display in this row */
  bytes: Uint8Array;
  /** Total data length (for offset formatting) */
  dataLength: number;
  /** Display settings */
  displaySettings: DisplaySettings;
  /** Current selection */
  selection: ByteSelection | null;
  /** Cursor position */
  cursorOffset: number | null;
  /** Set of modified offsets */
  modifiedOffsets?: ModifiedOffsets;
  /** Map of highlight colors by offset */
  highlights?: Map<number, string>;
  /** Offset currently being edited */
  editingOffset?: number | null;
  /** Called when a cell is clicked */
  onCellClick?: (offset: number, event: React.MouseEvent) => void;
  /** Called when a cell is double-clicked */
  onCellDoubleClick?: (offset: number) => void;
  /** Called when a cell value is edited */
  onCellEdit?: (offset: number, value: number) => void;
  /** Called when editing is cancelled */
  onEditCancel?: () => void;
  /** Called when mouse enters a cell (for drag selection) */
  onCellMouseEnter?: (offset: number, event: React.MouseEvent) => void;
  /** Called when ASCII character is clicked */
  onAsciiClick?: (offset: number, event: React.MouseEvent) => void;
  /** What the hex cells' ids start with; the offset follows */
  cellIdPrefix?: string;
}

/**
 * Single row component for hex editor
 */
export const HexRow = memo(function HexRow({
  rowOffset,
  bytes,
  dataLength,
  displaySettings,
  selection,
  cursorOffset,
  modifiedOffsets,
  highlights,
  editingOffset,
  onCellClick,
  onCellDoubleClick,
  onCellEdit,
  onEditCancel,
  onCellMouseEnter,
  onAsciiClick,
  cellIdPrefix,
}: HexRowProps) {
  const { showOffsets, showAscii, offsetBase, mode, uppercase, grouping } = displaySettings;

  // Check if an offset is within the selection
  const isSelected = useCallback(
    (offset: number): boolean => {
      if (!selection) return false;
      const start = Math.min(selection.start, selection.end);
      const end = Math.max(selection.start, selection.end);
      return offset >= start && offset <= end;
    },
    [selection],
  );

  // Handle ASCII click
  const handleAsciiClick = useCallback(
    (offset: number, e: React.MouseEvent) => {
      onAsciiClick?.(offset, e);
    },
    [onAsciiClick],
  );

  // Generate hex cells
  const hexCells = Array.from(bytes).map((byte, index) => {
    const offset = rowOffset + index;
    const isCursor = cursorOffset === offset;
    const selected = isSelected(offset);
    const isModified = modifiedOffsets?.has(offset) ?? false;
    const highlightColor = highlights?.get(offset);
    const isEditing = editingOffset === offset;

    return (
      <HexCell
        key={offset}
        value={byte}
        offset={offset}
        displayMode={mode}
        uppercase={uppercase}
        isSelected={selected}
        isCursor={isCursor}
        isModified={isModified}
        highlightColor={highlightColor}
        isEditing={isEditing}
        onClick={onCellClick}
        onDoubleClick={onCellDoubleClick}
        onEdit={onCellEdit}
        onEditCancel={onEditCancel}
        onMouseEnter={onCellMouseEnter}
        id={cellIdPrefix === undefined ? undefined : `${cellIdPrefix}-${offset}`}
      />
    );
  });

  // Add grouping separators
  const groupedHexCells: React.ReactNode[] = [];
  hexCells.forEach((cell, index) => {
    // Add group separator before this cell (except first)
    if (index > 0 && index % grouping === 0) {
      groupedHexCells.push(<span key={`sep-${index}`} className="w-2" />);
    }
    groupedHexCells.push(cell);
  });

  // Pad with empty cells if row is not full
  const paddingCount = displaySettings.bytesPerRow - bytes.length;
  if (paddingCount > 0) {
    for (let i = 0; i < paddingCount; i++) {
      const padIndex = bytes.length + i;
      // Add group separator if needed
      if (padIndex > 0 && padIndex % grouping === 0) {
        groupedHexCells.push(<span key={`sep-pad-${padIndex}`} className="w-2" />);
      }
      // Add empty padding cell
      groupedHexCells.push(
        <span
          key={`pad-${padIndex}`}
          className={`
            inline-block text-center
            ${mode === "hex" ? "w-6" : ""}
            ${mode === "binary" ? "w-16" : ""}
            ${mode === "decimal" ? "w-8" : ""}
            ${mode === "octal" ? "w-8" : ""}
            px-0.5
          `}
        >
          &nbsp;&nbsp;
        </span>,
      );
    }
  }

  // Generate ASCII representation
  const asciiChars = showAscii
    ? Array.from(bytes).map((byte, index) => {
        const offset = rowOffset + index;
        const isCursor = cursorOffset === offset;
        const selected = isSelected(offset);
        const char = byteToAscii(byte);

        return (
          <span
            key={offset}
            onClick={(e) => handleAsciiClick(offset, e)}
            className={`
              cursor-pointer select-none
              ${isCursor ? "bg-retro-cyan/40 text-retro-cyan" : ""}
              ${selected && !isCursor ? "bg-retro-cyan/20 text-retro-cyan" : ""}
              ${!selected && !isCursor ? "text-gray-400 hover:bg-retro-grid/30" : ""}
            `}
            data-offset={offset}
          >
            {char}
          </span>
        );
      })
    : null;

  // Pad ASCII with spaces if row is not full
  const asciiPadding =
    showAscii && paddingCount > 0
      ? Array(paddingCount)
          .fill(null)
          .map((_, i) => (
            <span key={`ascii-pad-${i}`} className="text-transparent">
              &nbsp;
            </span>
          ))
      : null;

  return (
    <div role="row" className="flex items-center gap-4 hover:bg-retro-navy/20 h-5">
      {/* Offset column */}
      {showOffsets && (
        <div role="rowheader" className="text-gray-400 font-mono text-sm w-20 flex-shrink-0 select-none text-right pr-2">
          {formatOffset(rowOffset, offsetBase, dataLength)}
        </div>
      )}

      {/* Hex bytes */}
      <div className="flex items-center gap-0.5 flex-shrink-0">{groupedHexCells}</div>

      {/* ASCII column */}
      {showAscii && (
        <div role="gridcell" aria-label="ASCII" className="font-mono text-sm flex-shrink-0 select-none border-l border-retro-grid/30 pl-4">
          {asciiChars}
          {asciiPadding}
        </div>
      )}
    </div>
  );
});

HexRow.displayName = "HexRow";
