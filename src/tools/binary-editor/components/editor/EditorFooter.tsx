/**
 * Binary Editor Footer Component
 *
 * Status bar footer for the binary ROM editor displaying:
 * - Current cursor offset
 * - Selection info (byte count, range)
 * - File size
 * - Edit mode indicator
 * - Quick keyboard shortcuts hint
 *
 * @module components/binary-editor/editor/EditorFooter
 */
"use client";

import { formatOffset, formatSelectionRange, formatFileSize } from "@/tools/binary-editor/lib/utils/formatting";
import type { ByteSelection, DisplaySettings } from "@/tools/binary-editor/lib/types";
import { UndoIcon, RedoIcon } from "@/core/components/icons/UIIcons";
import { CircleFilledIcon } from "@/core/components/icons/StatusIcons";

export interface EditorFooterProps {
  /** Total file size in bytes */
  fileSize: number;
  /** Current cursor offset */
  cursorOffset: number;
  /** Current selection (if any) */
  selection: ByteSelection | null;
  /** Display settings for formatting */
  displaySettings: DisplaySettings;
  /** Whether there are unsaved changes */
  isDirty: boolean;
  /** Whether currently in insert mode (vs overwrite) */
  isInsertMode?: boolean;
  /** Current undo stack size */
  undoCount?: number;
  /** Current redo stack size */
  redoCount?: number;
  /** Callback when help/shortcuts is clicked */
  onShowShortcuts?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Status bar footer for the binary ROM editor
 */
export function EditorFooter({
  fileSize,
  cursorOffset,
  selection,
  displaySettings,
  isDirty,
  isInsertMode = false,
  undoCount = 0,
  redoCount = 0,
  onShowShortcuts,
  className = "",
}: EditorFooterProps) {
  // Calculate selection size if selection exists
  const selectionSize = selection ? Math.abs(selection.end - selection.start) + 1 : 0;

  return (
    <div
      data-testid="editor-footer"
      className={`h-8 px-4 flex items-center justify-between bg-retro-navy border-t border-retro-grid/30 text-xs text-gray-400 ${className}`}
    >
      {/* Left side - cursor and selection info */}
      <div className="flex items-center gap-4">
        {/* Cursor offset */}
        <div className="flex items-center gap-1.5">
          <span className="text-gray-500">Offset:</span>
          <span className="text-retro-cyan font-mono">
            {formatOffset(cursorOffset, displaySettings.offsetBase, fileSize)}
          </span>
        </div>

        {/* Selection info */}
        {selection && (
          <div className="flex items-center gap-1.5">
            <span className="text-gray-500">Selected:</span>
            <span className="text-retro-pink font-mono">
              {selectionSize.toLocaleString()} byte{selectionSize !== 1 ? "s" : ""}
            </span>
            <span className="text-gray-600 hidden sm:inline">
              ({formatSelectionRange(selection.start, selection.end, displaySettings.offsetBase)})
            </span>
          </div>
        )}

        {/* Undo/Redo count */}
        {(undoCount > 0 || redoCount > 0) && (
          <div className="hidden md:flex items-center gap-2 text-gray-500">
            <span title={`${undoCount} undo${undoCount !== 1 ? "s" : ""} available (Ctrl+Z)`}>
              <UndoIcon className="w-3 h-3 inline mr-0.5" />
              {undoCount}
            </span>
            <span title={`${redoCount} redo${redoCount !== 1 ? "s" : ""} available (Ctrl+Y)`}>
              <RedoIcon className="w-3 h-3 inline mr-0.5" />
              {redoCount}
            </span>
          </div>
        )}
      </div>

      {/* Right side - status indicators */}
      <div className="flex items-center gap-4">
        {/* Edit mode indicator */}
        <span
          className={`px-1.5 py-0.5 rounded text-xs ${
            isInsertMode ? "bg-retro-cyan/20 text-retro-cyan" : "bg-retro-grid/20 text-gray-400"
          }`}
          title={isInsertMode ? "Insert mode - new bytes will be inserted" : "Overwrite mode - bytes will be replaced"}
        >
          {isInsertMode ? "INS" : "OVR"}
        </span>

        {/* Dirty indicator */}
        {isDirty && (
          <span className="text-retro-amber flex items-center gap-1">
            <CircleFilledIcon className="w-3 h-3" />
            <span className="hidden sm:inline">Modified</span>
          </span>
        )}

        {/* File size */}
        <span className="font-mono" title={`${fileSize.toLocaleString()} bytes`}>
          {formatFileSize(fileSize)}
        </span>

        {/* Shortcuts hint */}
        {onShowShortcuts && (
          <button
            onClick={onShowShortcuts}
            className="text-gray-500 hover:text-gray-300 transition-colors hidden sm:inline"
            title="Show keyboard shortcuts"
          >
            Press <kbd className="px-1 py-0.5 bg-retro-grid/30 rounded text-xs">?</kbd> for help
          </button>
        )}
      </div>
    </div>
  );
}
