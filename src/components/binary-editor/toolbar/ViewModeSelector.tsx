/**
 * View Mode Selector
 *
 * Component for selecting display mode and related settings.
 * Features:
 * - Display mode (Hex, Binary, Decimal, Octal)
 * - Bytes per row (8, 16, 32)
 * - Byte grouping (1, 2, 4, 8)
 * - Uppercase toggle
 *
 * @module components/binary-editor/toolbar/ViewModeSelector
 */
"use client";

import { memo } from "react";
import type { DisplayMode, BytesPerRow, ByteGrouping, DisplaySettings } from "@/lib/binary-editor/types";
import { SingleSelectDropdown } from "@/components/ui/SingleSelectDropdown";

/**
 * Props for ViewModeSelector
 */
export interface ViewModeSelectorProps {
  /** Current display settings */
  settings: DisplaySettings;
  /** Update display settings */
  onSettingsChange: (updates: Partial<DisplaySettings>) => void;
  /** Variant: compact for toolbar, expanded for panel */
  variant?: "compact" | "expanded";
}

/**
 * Display mode options
 */
const DISPLAY_MODE_OPTIONS = [
  { value: "hex" as DisplayMode, label: "Hex", shortLabel: "HEX" },
  { value: "binary" as DisplayMode, label: "Binary", shortLabel: "BIN" },
  { value: "decimal" as DisplayMode, label: "Decimal", shortLabel: "DEC" },
  { value: "octal" as DisplayMode, label: "Octal", shortLabel: "OCT" },
];

/**
 * Bytes per row options
 */
const BYTES_PER_ROW_OPTIONS = [
  { value: 8 as BytesPerRow, label: "8 bytes" },
  { value: 16 as BytesPerRow, label: "16 bytes" },
  { value: 32 as BytesPerRow, label: "32 bytes" },
];

/**
 * Byte grouping options
 */
const GROUPING_OPTIONS = [
  { value: 1 as ByteGrouping, label: "1 byte" },
  { value: 2 as ByteGrouping, label: "2 bytes" },
  { value: 4 as ByteGrouping, label: "4 bytes" },
  { value: 8 as ByteGrouping, label: "8 bytes" },
];

/**
 * Compact mode selector (for toolbar)
 */
const CompactSelector = memo(function CompactSelector({
  settings,
  onSettingsChange,
}: ViewModeSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      {/* Display mode buttons */}
      <div className="flex items-center bg-retro-dark rounded overflow-hidden border border-retro-grid/30">
        {DISPLAY_MODE_OPTIONS.map((option) => (
          <button
            key={option.value}
            onClick={() => onSettingsChange({ mode: option.value })}
            className={`
              px-2 py-1 text-xs font-medium transition-colors
              ${
                settings.mode === option.value
                  ? "bg-retro-cyan/20 text-retro-cyan"
                  : "text-gray-500 hover:text-white"
              }
            `}
            title={option.label}
          >
            {option.shortLabel}
          </button>
        ))}
      </div>

      {/* Bytes per row dropdown */}
      <SingleSelectDropdown
        value={settings.bytesPerRow.toString()}
        options={BYTES_PER_ROW_OPTIONS.map((o) => ({ value: o.value.toString(), label: o.label }))}
        onChange={(value) => onSettingsChange({ bytesPerRow: parseInt(value) as BytesPerRow })}
        placeholder="Bytes/row"
        className="w-24"
      />

      {/* Grouping dropdown */}
      <SingleSelectDropdown
        value={settings.grouping.toString()}
        options={GROUPING_OPTIONS.map((o) => ({ value: o.value.toString(), label: o.label }))}
        onChange={(value) => onSettingsChange({ grouping: parseInt(value) as ByteGrouping })}
        placeholder="Grouping"
        className="w-24"
      />

      {/* Uppercase toggle */}
      <button
        onClick={() => onSettingsChange({ uppercase: !settings.uppercase })}
        className={`
          px-2 py-1 text-xs rounded border transition-colors
          ${
            settings.uppercase
              ? "bg-retro-cyan/20 border-retro-cyan/50 text-retro-cyan"
              : "border-retro-grid/30 text-gray-500 hover:text-white"
          }
        `}
        title="Uppercase hex digits"
      >
        Aa
      </button>
    </div>
  );
});

/**
 * Expanded selector (for settings panel)
 */
const ExpandedSelector = memo(function ExpandedSelector({
  settings,
  onSettingsChange,
}: ViewModeSelectorProps) {
  return (
    <div className="space-y-4 p-3">
      {/* Display Mode */}
      <div>
        <label className="block text-xs text-gray-400 uppercase tracking-wider mb-2">
          Display Mode
        </label>
        <div className="grid grid-cols-2 gap-1">
          {DISPLAY_MODE_OPTIONS.map((option) => (
            <button
              key={option.value}
              onClick={() => onSettingsChange({ mode: option.value })}
              className={`
                px-3 py-1.5 text-sm rounded transition-colors
                ${
                  settings.mode === option.value
                    ? "bg-retro-cyan/20 text-retro-cyan border border-retro-cyan/50"
                    : "bg-retro-dark border border-retro-grid/30 text-gray-400 hover:text-white"
                }
              `}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bytes Per Row */}
      <div>
        <label className="block text-xs text-gray-400 uppercase tracking-wider mb-2">
          Bytes Per Row
        </label>
        <div className="flex gap-1">
          {BYTES_PER_ROW_OPTIONS.map((option) => (
            <button
              key={option.value}
              onClick={() => onSettingsChange({ bytesPerRow: option.value })}
              className={`
                flex-1 px-3 py-1.5 text-sm rounded transition-colors
                ${
                  settings.bytesPerRow === option.value
                    ? "bg-retro-pink/20 text-retro-pink border border-retro-pink/50"
                    : "bg-retro-dark border border-retro-grid/30 text-gray-400 hover:text-white"
                }
              `}
            >
              {option.value}
            </button>
          ))}
        </div>
      </div>

      {/* Byte Grouping */}
      <div>
        <label className="block text-xs text-gray-400 uppercase tracking-wider mb-2">
          Byte Grouping
        </label>
        <div className="flex gap-1">
          {GROUPING_OPTIONS.map((option) => (
            <button
              key={option.value}
              onClick={() => onSettingsChange({ grouping: option.value })}
              className={`
                flex-1 px-3 py-1.5 text-sm rounded transition-colors
                ${
                  settings.grouping === option.value
                    ? "bg-retro-violet/20 text-retro-violet border border-retro-violet/50"
                    : "bg-retro-dark border border-retro-grid/30 text-gray-400 hover:text-white"
                }
              `}
            >
              {option.value}
            </button>
          ))}
        </div>
      </div>

      {/* Toggle Options */}
      <div className="space-y-2">
        <label className="block text-xs text-gray-400 uppercase tracking-wider mb-2">
          Display Options
        </label>

        {/* Show Offsets */}
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.showOffsets}
            onChange={(e) => onSettingsChange({ showOffsets: e.target.checked })}
            className="sr-only"
          />
          <div
            className={`
              w-8 h-4 rounded-full transition-colors
              ${settings.showOffsets ? "bg-retro-cyan" : "bg-retro-grid/50"}
            `}
          >
            <div
              className={`
                w-4 h-4 rounded-full bg-white shadow transition-transform
                ${settings.showOffsets ? "translate-x-4" : "translate-x-0"}
              `}
            />
          </div>
          <span className="text-sm text-gray-400">Show Offsets</span>
        </label>

        {/* Show ASCII */}
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.showAscii}
            onChange={(e) => onSettingsChange({ showAscii: e.target.checked })}
            className="sr-only"
          />
          <div
            className={`
              w-8 h-4 rounded-full transition-colors
              ${settings.showAscii ? "bg-retro-cyan" : "bg-retro-grid/50"}
            `}
          >
            <div
              className={`
                w-4 h-4 rounded-full bg-white shadow transition-transform
                ${settings.showAscii ? "translate-x-4" : "translate-x-0"}
              `}
            />
          </div>
          <span className="text-sm text-gray-400">Show ASCII</span>
        </label>

        {/* Uppercase */}
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.uppercase}
            onChange={(e) => onSettingsChange({ uppercase: e.target.checked })}
            className="sr-only"
          />
          <div
            className={`
              w-8 h-4 rounded-full transition-colors
              ${settings.uppercase ? "bg-retro-cyan" : "bg-retro-grid/50"}
            `}
          >
            <div
              className={`
                w-4 h-4 rounded-full bg-white shadow transition-transform
                ${settings.uppercase ? "translate-x-4" : "translate-x-0"}
              `}
            />
          </div>
          <span className="text-sm text-gray-400">Uppercase Hex</span>
        </label>

        {/* Offset Base */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-400">Offset Format</span>
          <div className="flex items-center bg-retro-dark rounded overflow-hidden border border-retro-grid/30">
            <button
              onClick={() => onSettingsChange({ offsetBase: "hex" })}
              className={`
                px-2 py-0.5 text-xs transition-colors
                ${
                  settings.offsetBase === "hex"
                    ? "bg-retro-cyan/20 text-retro-cyan"
                    : "text-gray-500 hover:text-white"
                }
              `}
            >
              Hex
            </button>
            <button
              onClick={() => onSettingsChange({ offsetBase: "decimal" })}
              className={`
                px-2 py-0.5 text-xs transition-colors
                ${
                  settings.offsetBase === "decimal"
                    ? "bg-retro-cyan/20 text-retro-cyan"
                    : "text-gray-500 hover:text-white"
                }
              `}
            >
              Dec
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

/**
 * ViewModeSelector Component
 */
export const ViewModeSelector = memo(function ViewModeSelector(props: ViewModeSelectorProps) {
  const { variant = "compact" } = props;

  if (variant === "expanded") {
    return <ExpandedSelector {...props} />;
  }

  return <CompactSelector {...props} />;
});

ViewModeSelector.displayName = "ViewModeSelector";

export default ViewModeSelector;
