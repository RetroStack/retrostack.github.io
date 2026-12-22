/**
 * HexCell - Individual byte cell in the hex editor
 *
 * Displays a single byte value with various states:
 * - Normal, selected, cursor position
 * - Modified (changed from original)
 * - Highlighted (search result, region)
 * - Editing mode for direct input
 */

import { memo, useState, useCallback, useRef, useEffect } from "react";
import type { DisplayMode } from "@/tools/binary-editor/lib/types";
import { formatByte } from "@/tools/binary-editor/lib/utils/formatting";

export interface HexCellProps {
  /** Byte value (0-255) */
  value: number;
  /** Byte offset in the document */
  offset: number;
  /** Display mode */
  displayMode: DisplayMode;
  /** Use uppercase for hex */
  uppercase: boolean;
  /** Whether this cell is selected */
  isSelected: boolean;
  /** Whether this cell has the cursor */
  isCursor: boolean;
  /** Whether this byte has been modified */
  isModified: boolean;
  /** Highlight color (for search results, regions) */
  highlightColor?: string;
  /** Whether the cell is in edit mode */
  isEditing?: boolean;
  /** Called when cell is clicked */
  onClick?: (offset: number, event: React.MouseEvent) => void;
  /** Called when cell is double-clicked */
  onDoubleClick?: (offset: number) => void;
  /** Called when editing a value */
  onEdit?: (offset: number, value: number) => void;
  /** Called when editing is cancelled */
  onEditCancel?: () => void;
  /** Called when mouse enters (for drag selection) */
  onMouseEnter?: (offset: number, event: React.MouseEvent) => void;
  /** The cell's id, by which the grid names its active cell */
  id?: string;
}

/**
 * Individual hex byte cell component
 */
export const HexCell = memo(function HexCell({
  value,
  offset,
  displayMode,
  uppercase,
  isSelected,
  isCursor,
  isModified,
  highlightColor,
  isEditing = false,
  onClick,
  onDoubleClick,
  onEdit,
  onEditCancel,
  onMouseEnter,
  id,
}: HexCellProps) {
  // Use isEditing as part of state key to reset edit value when entering edit mode
  // This prevents stale values from being shown when re-entering edit mode
  const [editState, setEditState] = useState<{ isEditing: boolean; value: string }>({
    isEditing: false,
    value: "",
  });
  const inputRef = useRef<HTMLInputElement>(null);

  // Format the display value
  const displayValue = formatByte(value, displayMode, uppercase);

  // Derive edit value from state, resetting when isEditing changes to true
  const editValue = editState.isEditing === isEditing ? editState.value : "";

  // Update state setter to track isEditing
  const setEditValue = useCallback(
    (value: string) => {
      setEditState({ isEditing, value });
    },
    [isEditing],
  );

  // Focus input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Handle click
  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      onClick?.(offset, e);
    },
    [onClick, offset],
  );

  // Handle double-click
  const handleDoubleClick = useCallback(() => {
    onDoubleClick?.(offset);
  }, [onDoubleClick, offset]);

  // Handle mouse enter
  const handleMouseEnter = useCallback(
    (e: React.MouseEvent) => {
      onMouseEnter?.(offset, e);
    },
    [onMouseEnter, offset],
  );

  // Handle edit input change
  const handleEditChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const input = e.target.value.toUpperCase();

      // For hex mode, only allow hex characters
      if (displayMode === "hex") {
        if (!/^[0-9A-F]*$/.test(input)) return;
        if (input.length > 2) return;

        setEditValue(input);

        // Auto-commit when 2 hex digits entered
        if (input.length === 2) {
          const newValue = parseInt(input, 16);
          if (!isNaN(newValue) && newValue >= 0 && newValue <= 255) {
            onEdit?.(offset, newValue);
          }
        }
      }
      // For decimal mode
      else if (displayMode === "decimal") {
        if (!/^[0-9]*$/.test(input)) return;
        const num = parseInt(input, 10);
        if (input.length > 3 || num > 255) return;
        setEditValue(input);
      }
      // For binary mode
      else if (displayMode === "binary") {
        if (!/^[01]*$/.test(input)) return;
        if (input.length > 8) return;
        setEditValue(input);
      }
      // For octal mode
      else if (displayMode === "octal") {
        if (!/^[0-7]*$/.test(input)) return;
        const num = parseInt(input, 8);
        if (input.length > 3 || num > 255) return;
        setEditValue(input);
      }
    },
    [displayMode, offset, onEdit, setEditValue],
  );

  // Handle edit key down
  const handleEditKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        onEditCancel?.();
      } else if (e.key === "Enter") {
        // Parse and commit the value
        let newValue: number | null = null;

        if (displayMode === "hex") {
          newValue = parseInt(editValue || displayValue, 16);
        } else if (displayMode === "decimal") {
          newValue = parseInt(editValue || displayValue, 10);
        } else if (displayMode === "binary") {
          newValue = parseInt(editValue || displayValue, 2);
        } else if (displayMode === "octal") {
          newValue = parseInt(editValue || displayValue, 8);
        }

        if (newValue !== null && !isNaN(newValue) && newValue >= 0 && newValue <= 255) {
          onEdit?.(offset, newValue);
        } else {
          onEditCancel?.();
        }
      }
    },
    [displayMode, editValue, displayValue, offset, onEdit, onEditCancel],
  );

  // Handle blur
  const handleBlur = useCallback(() => {
    onEditCancel?.();
  }, [onEditCancel]);

  // Determine cell styling
  const cellClasses = [
    "inline-block text-center cursor-pointer select-none transition-colors",
    "font-mono text-sm leading-tight",
    // Width based on display mode
    displayMode === "hex" ? "w-6" : "",
    displayMode === "binary" ? "w-16" : "",
    displayMode === "decimal" ? "w-8" : "",
    displayMode === "octal" ? "w-8" : "",
  ];

  // Background and text colors based on state
  let bgClass = "";
  let textClass = "text-white";

  // On a tinted byte the tint stays the background, and the cursor and the selection
  // are rings over it. The tint used to take their place, so neither showed: a
  // character ROM is tinted from end to end, and had no visible cursor at all.
  let ringClass = "";

  if (highlightColor) {
    // Custom highlight color
    bgClass = ""; // Applied via style
    if (isCursor) ringClass = "ring-2 ring-inset ring-retro-cyan";
    else if (isSelected) ringClass = "ring-1 ring-inset ring-retro-cyan/70";
  } else if (isCursor) {
    bgClass = "bg-retro-cyan/40";
    textClass = "text-retro-cyan";
  } else if (isSelected) {
    bgClass = "bg-retro-cyan/20";
    textClass = "text-retro-cyan";
  }

  if (isModified) {
    textClass = "text-retro-amber";
  }

  // Hover state (only when not selected/cursor)
  const hoverClass = !isSelected && !isCursor ? "hover:bg-retro-grid/30" : "";

  // Render edit mode
  if (isEditing) {
    return (
      <input
        ref={inputRef}
        id={id}
        type="text"
        aria-label={`Byte at offset ${offset}`}
        value={editValue}
        placeholder={displayValue}
        onChange={handleEditChange}
        onKeyDown={handleEditKeyDown}
        onBlur={handleBlur}
        className={`
          ${cellClasses.join(" ")}
          bg-retro-cyan/20 border border-retro-cyan rounded
          outline-none text-retro-cyan
          px-0.5
        `}
        style={{ width: displayMode === "hex" ? "1.75rem" : undefined }}
      />
    );
  }

  // Render normal cell
  return (
    <span
      id={id}
      role="gridcell"
      aria-selected={isCursor || isSelected}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onMouseEnter={handleMouseEnter}
      className={`
        ${cellClasses.join(" ")}
        ${bgClass}
        ${ringClass}
        ${textClass}
        ${hoverClass}
        rounded px-0.5
      `}
      style={highlightColor ? { backgroundColor: `${highlightColor}30` } : undefined}
      data-offset={offset}
    >
      {displayValue}
    </span>
  );
});

HexCell.displayName = "HexCell";
