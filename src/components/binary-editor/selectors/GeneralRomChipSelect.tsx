/**
 * General ROM Chip Select Component
 *
 * A dropdown selector for general ROM/EPROM/EEPROM chips.
 * Features:
 * - Editable text input for custom chip names
 * - 3D picker button to open dropdown
 * - Chips grouped by manufacturer (Intel, AMD, etc.)
 * - Search and filter functionality
 * - Clear button to reset selection
 *
 * @module components/binary-editor/selectors/GeneralRomChipSelect
 */
"use client";

import { useMemo } from "react";
import {
  GENERAL_ROM_CHIPS,
  type GeneralRomChip,
  getChipTypeName,
  formatChipSize,
} from "@/lib/binary-editor/data/romChips";
import {
  ChipSelectBase,
  type ChipRenderProps,
  type ChipMatchingProps,
} from "@/components/ui/selectors/ChipSelectBase";

export interface GeneralRomChipSelectProps {
  /** Currently selected chip (part number with manufacturer) */
  chip: string;
  /** Callback when chip changes */
  onChipChange: (chip: string) => void;
  /** Optional file size to highlight matching chips */
  fileSize?: number;
  /** Whether the select is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Render props for GeneralRomChip
 */
const renderProps: ChipRenderProps<GeneralRomChip> = {
  getLabel: (chip) => chip.partNumbers[0],
  getTooltip: (chip) =>
    `${getChipTypeName(chip.type)} - ${chip.organization}${
      chip.description ? ` - ${chip.description}` : ""
    }`,
  isSelected: (chip, currentValue) =>
    chip.partNumbers.some(
      (pn) =>
        currentValue === `${chip.manufacturer} ${pn}` ||
        currentValue === pn ||
        currentValue.includes(pn)
    ),
  getValue: (chip) => `${chip.manufacturer} ${chip.partNumbers[0]}`,
};

/**
 * Check if a chip matches the search query
 */
function matchesSearch(chip: GeneralRomChip, query: string): boolean {
  return (
    chip.partNumbers.some((pn) => pn.toLowerCase().includes(query)) ||
    chip.id.toLowerCase().includes(query) ||
    chip.type.toLowerCase().includes(query) ||
    chip.organization.toLowerCase().includes(query) ||
    (chip.description?.toLowerCase().includes(query) ?? false)
  );
}

/**
 * Display chip as editable input with a picker dropdown
 */
export function GeneralRomChipSelect({
  chip,
  onChipChange,
  fileSize,
  disabled = false,
  className = "",
}: GeneralRomChipSelectProps) {
  // Create matching props if file size is provided
  const matchingProps = useMemo<ChipMatchingProps<GeneralRomChip> | undefined>(() => {
    if (!fileSize) return undefined;

    return {
      sectionTitle: `Matching ${formatChipSize(fileSize)} chips`,
      isMatching: (c) => c.sizeBytes === fileSize,
    };
  }, [fileSize]);

  return (
    <ChipSelectBase
      value={chip}
      onChange={onChipChange}
      chips={GENERAL_ROM_CHIPS}
      renderProps={renderProps}
      matchingProps={matchingProps}
      matchesSearch={matchesSearch}
      placeholder="e.g., Intel 27256 or AT28C256"
      searchPlaceholder="Search chips by name, manufacturer, or type..."
      disabled={disabled}
      className={className}
    />
  );
}
