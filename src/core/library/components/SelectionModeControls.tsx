/**
 * Selection Mode Controls Component
 *
 * Shared selection mode controls for library views.
 * Includes Select button for entering selection mode and
 * Select All, Cancel, Delete buttons when in selection mode.
 *
 * @module core/library/components/SelectionModeControls
 */
"use client";

export interface SelectionModeControlsProps {
  /** Whether selection mode is active */
  selectionMode: boolean;
  /** Number of selected items */
  selectedCount: number;
  /** Callback to enter selection mode */
  onEnterSelectionMode?: () => void;
  /** Callback to select all */
  onSelectAll?: () => void;
  /** Callback to cancel selection mode */
  onCancelSelection?: () => void;
  /** Callback to delete selected items */
  onDeleteSelected?: () => void;
  /** Callback to export selected items */
  onExportSelected?: () => void;
}

/**
 * Selection mode controls for library views
 *
 * Shows "Select" button in normal mode and
 * "Select All", "Cancel", "Delete (n)" buttons in selection mode.
 *
 * @example
 * ```tsx
 * <SelectionModeControls
 *   selectionMode={isSelecting}
 *   selectedCount={selectedIds.length}
 *   onEnterSelectionMode={handleEnterSelection}
 *   onSelectAll={handleSelectAll}
 *   onCancelSelection={handleCancel}
 *   onDeleteSelected={handleDelete}
 * />
 * ```
 */
export function SelectionModeControls({
  selectionMode,
  selectedCount,
  onEnterSelectionMode,
  onSelectAll,
  onCancelSelection,
  onDeleteSelected,
  onExportSelected,
}: SelectionModeControlsProps) {
  return (
    <>
      {/* Select button - normal mode */}
      {onEnterSelectionMode && !selectionMode && (
        <button
          onClick={onEnterSelectionMode}
          className="px-3 py-1.5 text-xs border border-retro-grid/50 text-gray-400 hover:text-white hover:border-retro-grid rounded transition-colors"
        >
          Select
        </button>
      )}

      {/* Selection mode controls */}
      {selectionMode && (
        <>
          {onSelectAll && (
            <button
              onClick={onSelectAll}
              className="px-3 py-1.5 text-xs border border-retro-grid/50 text-gray-400 hover:text-white hover:border-retro-grid rounded transition-colors"
            >
              Select All
            </button>
          )}
          {onCancelSelection && (
            <button
              onClick={onCancelSelection}
              className="px-3 py-1.5 text-xs border border-retro-grid/50 text-gray-400 hover:text-white hover:border-retro-grid rounded transition-colors"
            >
              Cancel
            </button>
          )}
          {onExportSelected && selectedCount > 0 && (
            <button
              onClick={onExportSelected}
              className="px-3 py-1.5 text-xs bg-retro-cyan/20 text-retro-cyan rounded hover:bg-retro-cyan/30 transition-colors"
            >
              Export ({selectedCount})
            </button>
          )}
          {onDeleteSelected && selectedCount > 0 && (
            <button
              onClick={onDeleteSelected}
              className="px-3 py-1.5 text-xs bg-red-500/20 text-red-400 rounded hover:bg-red-500/30 transition-colors"
            >
              Delete ({selectedCount})
            </button>
          )}
        </>
      )}
    </>
  );
}
