/**
 * Character Count Preset Selector Component
 *
 * An adaptive preset selector for character set sizes (number of characters).
 * Shows common counts as buttons with overflow in a dropdown.
 * Features:
 * - Common presets: 128, 256, 512, etc.
 * - Priority-based visibility (most common shown first)
 * - Dropdown sections for system-specific and chip-specific presets
 * - Tooltip showing which systems use each count
 *
 * @module components/character-editor/selectors/CharacterCountPresetSelector
 */
"use client";

import { formatCount } from "@/core/lib/utils/formatting";
import { useCallback } from "react";
import {
  CharacterCountPresetWithExamples,
  UNIFIED_CHARACTER_COUNT_PRESETS,
} from "@/tools/character-editor/lib/presets";
import {
  getSystemCharacterCountPresetsByManufacturer,
  getRomChipCharacterCountPresetsByManufacturer,
} from "@/core/lib/reference/systems";
import { AdaptivePresetSelector } from "@/core/components/AdaptivePresetSelector";
import { DropdownChipButton, DropdownGroup, DropdownSectionHeader } from "@/core/components/DropdownPrimitives";

export interface CharacterCountPresetSelectorProps {
  /** Current character count */
  currentCount: number;
  /** Callback when a preset is selected */
  onSelect: (count: number) => void;
  /** Which presets to show (defaults to all unified presets) */
  presets?: CharacterCountPresetWithExamples[];
  /** Whether the selector is disabled */
  disabled?: boolean;
  /** Additional CSS classes for the container */
  className?: string;
}

/**
 * Reusable component for selecting character count presets
 * Shows presets adaptively based on available space, with overflow in dropdown
 *
 * Used in:
 * - AddView (new character set wizard)
 */
export function CharacterCountPresetSelector({
  currentCount,
  onSelect,
  presets = UNIFIED_CHARACTER_COUNT_PRESETS,
  disabled = false,
  className = "",
}: CharacterCountPresetSelectorProps) {
  // Get system presets grouped by manufacturer
  const systemPresetsByManufacturer = getSystemCharacterCountPresetsByManufacturer();

  // Get ROM chip presets grouped by manufacturer
  const romChipPresetsByManufacturer = getRomChipCharacterCountPresetsByManufacturer();

  const isSelected = useCallback(
    (preset: CharacterCountPresetWithExamples) => currentCount === preset.count,
    [currentCount],
  );

  const isCurrentCount = useCallback((count: number) => currentCount === count, [currentCount]);

  const handleSelect = useCallback(
    (preset: CharacterCountPresetWithExamples) => {
      onSelect(preset.count);
    },
    [onSelect],
  );

  const getTooltip = useCallback((preset: CharacterCountPresetWithExamples) => {
    if (preset.description) {
      return preset.examples.length > 0 ? `${preset.description} - ${preset.examples.join(", ")}` : preset.description;
    }
    return preset.examples.length > 0 ? preset.examples.join(", ") : undefined;
  }, []);

  const renderDropdownSections = useCallback(
    (closeDropdown: () => void) => (
      <>
        {/* Systems section */}
        {Object.keys(systemPresetsByManufacturer).length > 0 && <DropdownSectionHeader title="Systems" />}

        {Object.entries(systemPresetsByManufacturer)
          .filter(([, systemPresets]) => systemPresets.length > 0)
          .map(([manufacturer, systemPresets]) => (
            <DropdownGroup key={manufacturer} label={manufacturer}>
              {systemPresets.map((systemPreset) => (
                <DropdownChipButton
                  key={`${systemPreset.system}-${systemPreset.count}`}
                  label={systemPreset.system}
                  isSelected={isCurrentCount(systemPreset.count)}
                  onClick={() => {
                    onSelect(systemPreset.count);
                    closeDropdown();
                  }}
                  title={formatCount(systemPreset.count, "character")}
                  disabled={disabled}
                />
              ))}
            </DropdownGroup>
          ))}

        {/* ROM ICs section */}
        {Object.keys(romChipPresetsByManufacturer).length > 0 && (
          <DropdownSectionHeader title="Character ROM ICs" showDivider />
        )}

        {Object.entries(romChipPresetsByManufacturer)
          .filter(([, chipPresets]) => chipPresets.length > 0)
          .map(([manufacturer, chipPresets]) => (
            <DropdownGroup key={`rom-${manufacturer}`} label={manufacturer}>
              {chipPresets.map((chipPreset) => (
                <DropdownChipButton
                  key={`${chipPreset.id}-${chipPreset.count}`}
                  label={chipPreset.partNumber}
                  isSelected={isCurrentCount(chipPreset.count)}
                  onClick={() => {
                    onSelect(chipPreset.count);
                    closeDropdown();
                  }}
                  title={
                    chipPreset.usedIn.length > 0
                      ? `${formatCount(chipPreset.count, "character")} - Used in: ${chipPreset.usedIn.join(", ")}`
                      : formatCount(chipPreset.count, "character")
                  }
                  disabled={disabled}
                />
              ))}
            </DropdownGroup>
          ))}
      </>
    ),
    [systemPresetsByManufacturer, romChipPresetsByManufacturer, isCurrentCount, onSelect, disabled],
  );

  return (
    <AdaptivePresetSelector
      presets={presets}
      isSelected={isSelected}
      onSelect={handleSelect}
      getTooltip={getTooltip}
      overflowSectionLabel="Other Counts"
      renderDropdownSections={renderDropdownSections}
      disabled={disabled}
      className={className}
    />
  );
}
