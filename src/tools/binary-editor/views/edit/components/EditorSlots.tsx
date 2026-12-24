/**
 * Binary Editor - slot content for the shared editor chrome
 *
 * `EditorPageLayout` renders the document header and status bar itself and
 * takes their tool-specific content as slots. These are the four pieces the
 * binary editor supplies: the file-size readout and display-mode selector for
 * the header, and the two status-bar clusters.
 *
 * They were the content of the tool's own header and footer components, which
 * the shared chrome replaced. What is deliberately *not* carried over is
 * the surrounding structure - the header bar, the footer bar, the back button,
 * the unsaved-changes dialog - because that is exactly the duplication the
 * shared components exist to remove.
 *
 * @module tools/binary-editor/views/edit/components/EditorSlots
 */
"use client";

import { formatFileSize } from "@/core/lib/utils/formatting";
import { formatOffset, formatSelectionRange } from "@/tools/binary-editor/lib/utils/formatting";
import type { ByteSelection, DisplaySettings, DisplayMode } from "@/tools/binary-editor/lib/types";
import { UndoIcon, RedoIcon } from "@/core/components/icons/ActionIcons";
import { CircleFilledIcon } from "@/core/components/icons/StatusIcons";

/** Display modes offered by the header selector */
const DISPLAY_MODES: { value: DisplayMode; label: string; shortLabel: string }[] = [
  { value: "hex", label: "Hexadecimal", shortLabel: "HEX" },
  { value: "decimal", label: "Decimal", shortLabel: "DEC" },
  { value: "binary", label: "Binary", shortLabel: "BIN" },
  { value: "octal", label: "Octal", shortLabel: "OCT" },
];

/** File size, shown in the header's info slot. */
export function HeaderFileSize({ fileSize }: { fileSize: number }) {
  return (
    <span className="whitespace-nowrap text-sm text-gray-400">
      <span className="text-retro-cyan">{formatFileSize(fileSize)}</span>
      <span className="text-gray-400 ml-1">({fileSize.toLocaleString()} bytes)</span>
    </span>
  );
}

/** Hex/dec/bin/oct selector, shown in the header's controls slot. */
export function HeaderDisplayModeSelector({
  displaySettings,
  onDisplayModeChange,
}: {
  displaySettings: DisplaySettings;
  onDisplayModeChange: (mode: DisplayMode) => void;
}) {
  return (
    <div className="flex items-center gap-1 bg-retro-dark/30 rounded p-0.5">
      {DISPLAY_MODES.map((mode) => (
        <button
          key={mode.value}
          onClick={() => onDisplayModeChange(mode.value)}
          className={`px-2 py-1 text-xs rounded transition-colors ${
            displaySettings.mode === mode.value
              ? "bg-retro-cyan/20 text-retro-cyan"
              : "text-gray-400 hover:text-white hover:bg-retro-grid/20"
          }`}
          title={mode.label}
        >
          <span className="hidden sm:inline">{mode.shortLabel}</span>
          <span className="sm:hidden">{mode.shortLabel.charAt(0)}</span>
        </button>
      ))}
    </div>
  );
}

/** " (Ctrl+Z)" after a label, or nothing where the page binds no key. */
function keysOf(shortcutHint: ((id: string) => string) | undefined, id: string): string {
  const keys = shortcutHint?.(id);
  return keys ? ` (${keys})` : "";
}

export interface StatusLeftProps {
  cursorOffset: number;
  selection: ByteSelection | null;
  displaySettings: DisplaySettings;
  fileSize: number;
  undoCount: number;
  redoCount: number;
  /** The keys the page binds to a shortcut id, as this keyboard has them; empty for none. */
  shortcutHint?: (id: string) => string;
}

/**
 * Cursor offset, selection size and undo/redo counts.
 *
 * The "Offset:" label is asserted by `e2e/binary-editor.spec.ts`, so it stays
 * spelled exactly as it was.
 */
export function StatusLeft({
  cursorOffset,
  selection,
  displaySettings,
  fileSize,
  undoCount,
  redoCount,
  shortcutHint,
}: StatusLeftProps) {
  const selectionSize = selection ? Math.abs(selection.end - selection.start) + 1 : 0;

  return (
    <div className="flex items-center gap-4 text-xs text-gray-400">
      <div className="flex items-center gap-1.5">
        <span className="text-gray-400">Offset:</span>
        <span className="text-retro-cyan font-mono">
          {formatOffset(cursorOffset, displaySettings.offsetBase, fileSize)}
        </span>
      </div>

      {selection && (
        <div className="flex items-center gap-1.5">
          <span className="text-gray-400">Selected:</span>
          <span className="text-retro-pink font-mono">
            {selectionSize.toLocaleString()} byte{selectionSize !== 1 ? "s" : ""}
          </span>
          <span className="text-gray-600 hidden sm:inline">
            ({formatSelectionRange(selection.start, selection.end, displaySettings.offsetBase)})
          </span>
        </div>
      )}

      {(undoCount > 0 || redoCount > 0) && (
        <div className="hidden md:flex items-center gap-2 text-gray-400">
          <span title={`${undoCount} undo${undoCount !== 1 ? "s" : ""} available${keysOf(shortcutHint, "undo")}`}>
            <UndoIcon className="w-3 h-3 inline mr-0.5" />
            {undoCount}
          </span>
          <span title={`${redoCount} redo${redoCount !== 1 ? "s" : ""} available${keysOf(shortcutHint, "redo")}`}>
            <RedoIcon className="w-3 h-3 inline mr-0.5" />
            {redoCount}
          </span>
        </div>
      )}
    </div>
  );
}

export interface StatusRightProps {
  fileSize: number;
  isDirty: boolean;
  onShowShortcuts?: () => void;
  /** The keys the page binds to a shortcut id, as this keyboard has them; empty for none. */
  shortcutHint?: (id: string) => string;
}

/** Edit mode, modified state, file size and the shortcuts hint. */
export function StatusRight({ fileSize, isDirty, onShowShortcuts, shortcutHint }: StatusRightProps) {
  return (
    <div className="flex items-center gap-4 text-xs text-gray-400">
      {/*
        The editor overwrites; inserting is a separate, explicitly named command
        (Paste & Insert), and cut removes bytes as cut does everywhere.

        This chip took an `isInsertMode` prop that no caller ever passed, so it
        always read "OVR" while advertising a mode the tool does not have — the
        tooltip promised an insert mode that could not be switched to. It now
        states the one behaviour there is, and points at the command that does
        the other.
      */}
      <span
        className="px-1.5 py-0.5 rounded text-xs bg-retro-grid/20 text-gray-400"
        title={`Typing and Paste replace bytes in place. Paste & Insert${keysOf(shortcutHint, "pasteInsert")} adds them instead.`}
      >
        OVR
      </span>

      {isDirty && (
        <span className="text-retro-amber flex items-center gap-1">
          <CircleFilledIcon className="w-3 h-3" />
          <span className="hidden sm:inline">Modified</span>
        </span>
      )}

      <span className="font-mono" title={`${fileSize.toLocaleString()} bytes`}>
        {formatFileSize(fileSize)}
      </span>

      {onShowShortcuts && (
        <button
          onClick={onShowShortcuts}
          className="text-gray-400 hover:text-gray-300 transition-colors hidden sm:inline"
          title="Show keyboard shortcuts"
        >
          Press <kbd className="px-1 py-0.5 bg-retro-grid/30 rounded text-xs">?</kbd> for help
        </button>
      )}
    </div>
  );
}
