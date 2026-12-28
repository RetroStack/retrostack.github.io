/**
 * Chip Select Component
 *
 * A dropdown selector for ROM chip part numbers. Shows chips
 * grouped by manufacturer with filtering and search.
 * Features:
 * - Editable text input for custom chip names
 * - 3D picker button to open dropdown
 * - Chips grouped by manufacturer (e.g., Intel, Texas Instruments)
 * - Common chips highlighted (8x8, 8x16 patterns)
 * - Clear button to reset selection
 *
 * @module components/character-editor/selectors/ChipSelect
 */
"use client";

import { useMemo } from "react";
import { ROM_CHIPS, type RomChipInfo } from "@/core/lib/reference/systems";
import {
  ChipSelectBase,
  type ChipRenderProps,
  type ChipMatchingProps,
} from "@/core/components/selectors/ChipSelectBase";

export interface ChipSelectProps {
  /** Currently selected chip (part number) */
  chip: string;
  /** Callback when chip changes */
  onChipChange: (chip: string) => void;
  /** Optional system to filter/highlight compatible chips */
  system?: string;
  /** Whether the select is disabled */
  disabled?: boolean;
  /** The id of the text box, for the form's label to name it by */
  inputId?: string;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Render props for RomChipInfo
 */
const renderProps: ChipRenderProps<RomChipInfo> = {
  getLabel: (chip) => chip.partNumber,
  getTooltip: (chip) =>
    `${chip.manufacturer} - ${chip.type} - ${chip.glyph.width}x${chip.glyph.height}${
      chip.usedIn && chip.usedIn.length > 0 ? ` - Used in: ${chip.usedIn.join(", ")}` : ""
    }`,
  isSelected: (chip, currentValue) =>
    currentValue === `${chip.manufacturer} ${chip.partNumber}` || currentValue === chip.partNumber,
  getValue: (chip) => `${chip.manufacturer} ${chip.partNumber}`,
};

/**
 * Check if a chip matches the search query
 */
function matchesSearch(chip: RomChipInfo, query: string): boolean {
  return (
    chip.partNumber.toLowerCase().includes(query) ||
    chip.id.toLowerCase().includes(query) ||
    chip.type.toLowerCase().includes(query) ||
    (chip.usedIn?.some((s) => s.toLowerCase().includes(query)) ?? false)
  );
}

/**
 * Display chip as editable input with a picker dropdown
 */
export function ChipSelect({ chip, onChipChange, system, disabled = false, inputId, className = "" }: ChipSelectProps) {
  // Create matching props if system is selected
  const matchingProps = useMemo<ChipMatchingProps<RomChipInfo> | undefined>(() => {
    if (!system) return undefined;

    return {
      sectionTitle: `Compatible with ${system}`,
      isMatching: (c) => c.usedIn?.some((s) => s.toLowerCase() === system.toLowerCase()) ?? false,
    };
  }, [system]);

  return (
    <ChipSelectBase
      value={chip}
      onChange={onChipChange}
      chips={ROM_CHIPS}
      renderProps={renderProps}
      matchingProps={matchingProps}
      matchesSearch={matchesSearch}
      placeholder="e.g. MOS Technology 901225-01"
      searchPlaceholder="Search chips by name, manufacturer, or system..."
      disabled={disabled}
      inputId={inputId}
      className={className}
    />
  );
}
