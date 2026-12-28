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
import { useId } from "react";
import { BYTE_GROUPING_OPTIONS, BYTES_PER_ROW_OPTIONS, type ByteSelection, type DisplaySettings, type DisplayMode } from "@/tools/binary-editor/lib/types";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { useDropdown } from "@/core/hooks/useDropdown";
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
    <div role="group" aria-label="Display mode" className="flex items-center gap-1 bg-retro-dark/30 rounded p-0.5">
      {DISPLAY_MODES.map((mode) => (
        <button
          key={mode.value}
          onClick={() => onDisplayModeChange(mode.value)}
          // In full: a phone has room for one letter of it. And which is chosen is said, not only colored.
          aria-label={mode.label}
          aria-pressed={displaySettings.mode === mode.value}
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

/**
 * Select Range, in the header where a small screen still shows it: while it
 * is on, a tap extends the selection from where it began.
 */
export function HeaderRangeSelectToggle({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      aria-label="Select Range"
      title="While on, a tap extends the selection to the byte tapped, as Shift+click does"
      className={`px-2 py-1 text-xs rounded transition-colors ${
        active ? "bg-retro-cyan/20 text-retro-cyan" : "text-gray-400 hover:text-white hover:bg-retro-grid/20"
      }`}
    >
      Range
    </button>
  );
}

/** One of a few values, as a row of buttons of which one is taken. */
function Choice<T extends string | number>({
  label,
  options,
  value,
  name,
  text = String,
  onChoose,
}: {
  label: string;
  options: readonly T[];
  value: T;
  /** What a choice is called to a screen reader: "8 bytes per row". */
  name: (option: T) => string;
  /** What its button shows; the value itself unless given. */
  text?: (option: T) => string;
  onChoose: (option: T) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-gray-400">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex items-center gap-1 bg-retro-dark/30 rounded p-0.5">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={option === value}
            aria-label={name(option)}
            onClick={() => onChoose(option)}
            className={`px-2 py-1 text-xs rounded transition-colors ${
              option === value ? "bg-retro-cyan/20 text-retro-cyan" : "text-gray-400 hover:text-white hover:bg-retro-grid/20"
            }`}
          >
            {text(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

const OFFSET_BASES = ["hex", "decimal"] as const;

/**
 * The grid's layout, from the header's View button: row width, grouping, the
 * offset and ASCII columns, the offsets' base and the letters' case. The grid
 * drew by all of them and kept them between visits, with no control for any.
 */
export function HeaderViewSettings({
  displaySettings,
  onChange,
}: {
  displaySettings: DisplaySettings;
  onChange: (settings: Partial<DisplaySettings>) => void;
}) {
  const { ref, isOpen, toggle } = useDropdown<HTMLDivElement>();
  const panelId = useId();
  const switches = [
    ["Offset column", "showOffsets"],
    ["ASCII column", "showAscii"],
    ["Uppercase", "uppercase"],
  ] as const;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        title="Row width, grouping, columns and case"
        className={`px-2 py-1 text-xs rounded transition-colors ${
          isOpen ? "bg-retro-cyan/20 text-retro-cyan" : "text-gray-400 hover:text-white hover:bg-retro-grid/20"
        }`}
      >
        View
      </button>
      {isOpen && (
        <div
          id={panelId}
          role="group"
          aria-label="View settings"
          className="absolute right-0 top-full mt-2 z-50 w-72 flex flex-col gap-3 rounded-lg border border-retro-grid/50 bg-retro-navy/95 p-3 text-xs text-gray-300 shadow-xl backdrop-blur-md"
        >
          <Choice
            label="Bytes per row"
            options={BYTES_PER_ROW_OPTIONS}
            value={displaySettings.bytesPerRow}
            name={(count) => `${count} bytes per row`}
            onChoose={(bytesPerRow) => onChange({ bytesPerRow })}
          />
          <Choice
            label="Grouping"
            options={BYTE_GROUPING_OPTIONS}
            value={displaySettings.grouping}
            name={(size) => `Groups of ${size}`}
            onChoose={(grouping) => onChange({ grouping })}
          />
          <Choice
            label="Offsets in"
            options={OFFSET_BASES}
            value={displaySettings.offsetBase}
            name={(base) => (base === "hex" ? "Hexadecimal offsets" : "Decimal offsets")}
            text={(base) => (base === "hex" ? "Hex" : "Dec")}
            onChoose={(offsetBase) => onChange({ offsetBase })}
          />
          {switches.map(([label, field]) => (
            <div key={field} className="flex items-center justify-between gap-3">
              <span className="text-gray-400">{label}</span>
              <ToggleSwitch checked={displaySettings[field]} onChange={(checked) => onChange({ [field]: checked })} aria-label={label} />
            </div>
          ))}
        </div>
      )}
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
  /** The document has bytes and the library does not hold it: a file opened from disk and not saved yet. */
  notInLibrary?: boolean;
  onShowShortcuts?: () => void;
  /** The keys the page binds to a shortcut id, as this keyboard has them; empty for none. */
  shortcutHint?: (id: string) => string;
}

/** Edit mode, modified state, file size and the shortcuts hint. */
export function StatusRight({ fileSize, isDirty, notInLibrary = false, onShowShortcuts, shortcutHint }: StatusRightProps) {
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

      {notInLibrary && (
        <span
          className="px-1.5 py-0.5 rounded text-xs bg-retro-amber/10 text-retro-amber-text whitespace-nowrap"
          title={`This file is open here and not in the library. Save${keysOf(shortcutHint, "save")} puts it there.`}
        >
          Not in library
        </span>
      )}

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
