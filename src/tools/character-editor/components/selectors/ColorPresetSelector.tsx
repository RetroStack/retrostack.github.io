/**
 * Color Preset Selector Component
 *
 * A dropdown selector for foreground/background color combinations.
 * Features:
 * - Preset color schemes (Classic Green, Amber, Blue, etc.)
 * - Custom color picker with RGB inputs
 * - Live preview swatches
 * - Persists selection to localStorage
 * - Drop-up mode for bottom-positioned toolbars
 *
 * @module components/character-editor/selectors/ColorPresetSelector
 */
"use client";

import { useState, useCallback, useEffect, useId } from "react";
import {
  COLOR_PRESETS,
  ColorPreset,
  CustomColors,
  getPresetById,
  getSavedPresetId,
  saveSelectedPreset,
  getCustomColors,
  saveCustomColors,
  findPresetIdByColors,
} from "@/tools/character-editor/lib/data/colorPresets";
import { useDropdown } from "@/core/hooks/useDropdown";
import { ChevronDownIcon } from "@/core/components/icons/NavigationIcons";
import { CheckmarkIcon, SettingsIcon } from "@/core/components/icons/StatusIcons";

export interface ColorPresetSelectorProps {
  /** Current colors */
  colors: CustomColors;
  /** Callback when colors change */
  onColorsChange: (colors: CustomColors) => void;
  /** Additional CSS classes */
  className?: string;
  /** Open dropdown upward instead of downward */
  dropUp?: boolean;
}

/**
 * Color preset selector dropdown
 */
export function ColorPresetSelector({
  colors,
  onColorsChange,
  className = "",
  dropUp = false,
}: ColorPresetSelectorProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const { ref: dropdownRef, isOpen, toggle, close } = useDropdown<HTMLDivElement>();
  // Initialize selectedPresetId by finding which preset matches the current colors
  const [selectedPresetId, setSelectedPresetId] = useState(() => {
    // First try to match colors to a preset
    const matchedPresetId = findPresetIdByColors(colors);
    if (matchedPresetId !== "custom") {
      return matchedPresetId;
    }
    // Fall back to saved preset if colors don't match any preset
    return getSavedPresetId();
  });
  const [customColors, setCustomColors] = useState<CustomColors>(() => getCustomColors());
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  // Sync selectedPresetId when colors prop changes (e.g., from URL state restoration)
  useEffect(() => {
    const matchedPresetId = findPresetIdByColors(colors);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Intentional: sync state with prop
    setSelectedPresetId(matchedPresetId);
    // If it's a custom color, update our custom colors state too
    if (matchedPresetId === "custom") {
       
      setCustomColors(colors);
    }
  }, [colors]);

  // Reset custom picker view when dropdown closes
  useEffect(() => {
    if (!isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Intentional: reset state when dropdown closes
      setShowCustomPicker(false);
    }
  }, [isOpen]);

  const handlePresetSelect = useCallback(
    (preset: ColorPreset) => {
      if (preset.id === "custom") {
        setShowCustomPicker(true);
        return;
      }

      setSelectedPresetId(preset.id);
      saveSelectedPreset(preset.id);
      onColorsChange({
        foreground: preset.foreground,
        background: preset.background,
        gridColor: preset.gridColor,
      });
      close();
    },
    [onColorsChange, close],
  );

  const handleCustomColorChange = useCallback(
    (key: keyof CustomColors, value: string) => {
      const newColors = { ...customColors, [key]: value };
      setCustomColors(newColors);
      saveCustomColors(newColors);
      setSelectedPresetId("custom");
      saveSelectedPreset("custom");
      onColorsChange(newColors);
    },
    [customColors, onColorsChange],
  );

  const currentPreset = getPresetById(selectedPresetId);
  const displayName = currentPreset?.name || "Custom";

  return (
    <div data-testid="color-preset-selector" className={`relative ${className}`} ref={dropdownRef}>
      {/* Trigger button */}
      <button
        onClick={toggle}
        data-testid="color-preset-trigger"
        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 bg-retro-navy/50 border rounded text-sm text-left transition-colors ${
          isOpen ? "border-retro-cyan" : "border-retro-grid/50 hover:border-retro-grid"
        } text-gray-200`}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={`Color scheme: ${displayName}`}
      >
        {/* Left side: color swatches + name */}
        <div className="flex items-center gap-2 truncate">
          <div className="flex gap-0.5 flex-shrink-0">
            <div className="w-3 h-3 rounded-sm border border-white/20" style={{ backgroundColor: colors.foreground }} />
            <div className="w-3 h-3 rounded-sm border border-white/20" style={{ backgroundColor: colors.background }} />
          </div>
          <span className="truncate">{displayName}</span>
        </div>
        <ChevronDownIcon className={`w-4 h-4 flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div
          data-testid="color-preset-dropdown"
          className={`absolute z-50 w-full bg-retro-navy border border-retro-grid/50 rounded-lg shadow-xl overflow-hidden ${dropUp ? "bottom-full mb-1" : "mt-1"}`}
        >
          {showCustomPicker ? (
            <div className="p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-300">Custom Colors</span>
                <button
                  onClick={() => setShowCustomPicker(false)}
                  className="text-xs text-gray-400 hover:text-gray-300"
                >
                  Back
                </button>
              </div>

              {/* Foreground color */}
              <div>
                <label htmlFor={`${fieldId}-foreground`} className="block text-xs text-gray-400 mb-1">Foreground</label>
                <div className="flex items-center gap-2">
                  <input
                    id={`${fieldId}-foreground`}
                    type="color"
                    value={customColors.foreground}
                    onChange={(e) => handleCustomColorChange("foreground", e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <input
                    aria-label="Foreground, as hex"
                    type="text"
                    value={customColors.foreground}
                    onChange={(e) => handleCustomColorChange("foreground", e.target.value)}
                    className="flex-1 px-2 py-1 bg-retro-dark border border-retro-grid/50 rounded text-xs text-gray-300 font-mono"
                  />
                </div>
              </div>

              {/* Background color */}
              <div>
                <label htmlFor={`${fieldId}-background`} className="block text-xs text-gray-400 mb-1">Background</label>
                <div className="flex items-center gap-2">
                  <input
                    id={`${fieldId}-background`}
                    type="color"
                    value={customColors.background}
                    onChange={(e) => handleCustomColorChange("background", e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <input
                    aria-label="Background, as hex"
                    type="text"
                    value={customColors.background}
                    onChange={(e) => handleCustomColorChange("background", e.target.value)}
                    className="flex-1 px-2 py-1 bg-retro-dark border border-retro-grid/50 rounded text-xs text-gray-300 font-mono"
                  />
                </div>
              </div>

              {/* Grid color */}
              <div>
                <label htmlFor={`${fieldId}-grid-lines`} className="block text-xs text-gray-400 mb-1">Grid Lines</label>
                <div className="flex items-center gap-2">
                  <input
                    id={`${fieldId}-grid-lines`}
                    type="color"
                    value={customColors.gridColor}
                    onChange={(e) => handleCustomColorChange("gridColor", e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <input
                    aria-label="Grid lines, as hex"
                    type="text"
                    value={customColors.gridColor}
                    onChange={(e) => handleCustomColorChange("gridColor", e.target.value)}
                    className="flex-1 px-2 py-1 bg-retro-dark border border-retro-grid/50 rounded text-xs text-gray-300 font-mono"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="py-1 max-h-80 overflow-y-auto" role="listbox" aria-label="Color presets">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handlePresetSelect(preset)}
                  className={`
                    w-full flex items-center gap-3 px-3 py-2 text-left text-sm
                    transition-colors
                    ${
                      selectedPresetId === preset.id
                        ? "bg-retro-cyan/10 text-retro-cyan"
                        : "text-gray-300 hover:bg-retro-purple/20"
                    }
                  `}
                  role="option"
                  aria-selected={selectedPresetId === preset.id}
                >
                  {/* Color swatches */}
                  {preset.id !== "custom" ? (
                    <div className="flex gap-0.5 flex-shrink-0">
                      <div
                        className="w-4 h-4 rounded-sm border border-white/20"
                        style={{ backgroundColor: preset.foreground }}
                      />
                      <div
                        className="w-4 h-4 rounded-sm border border-white/20"
                        style={{ backgroundColor: preset.background }}
                      />
                    </div>
                  ) : (
                    <div className="w-[34px] h-4 flex items-center justify-center">
                      <SettingsIcon className="w-4 h-4 text-gray-400" />
                    </div>
                  )}

                  <span className="flex-1">{preset.name}</span>

                  {selectedPresetId === preset.id && <CheckmarkIcon className="w-4 h-4 flex-shrink-0" />}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
