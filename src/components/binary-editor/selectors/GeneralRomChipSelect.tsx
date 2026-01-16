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

import { useMemo, useState, useCallback } from "react";
import {
  GENERAL_ROM_CHIPS,
  type GeneralRomChip,
  getChipTypeName,
  formatChipSize,
} from "@/lib/binary-editor/data/romChips";
import { useDropdown } from "@/hooks/useDropdown";
import {
  DropdownPanel,
  DropdownSection,
  DropdownGroup,
  DropdownChipButton,
  DropdownClearButton,
  Picker3DButton,
  pickerInputClasses,
} from "@/components/ui/DropdownPrimitives";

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
 * Get chips grouped by manufacturer
 */
function getChipsByManufacturer(): Record<string, GeneralRomChip[]> {
  const grouped: Record<string, GeneralRomChip[]> = {};
  for (const chip of GENERAL_ROM_CHIPS) {
    if (!grouped[chip.manufacturer]) {
      grouped[chip.manufacturer] = [];
    }
    grouped[chip.manufacturer].push(chip);
  }
  return grouped;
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
  const { ref: dropdownRef, isOpen, toggle, close } = useDropdown<HTMLDivElement>();
  const [searchQuery, setSearchQuery] = useState("");

  // Wrapper for toggle that clears search when opening
  const handleToggle = useCallback(() => {
    if (!isOpen) {
      setSearchQuery("");
    }
    toggle();
  }, [isOpen, toggle]);

  // Get chips grouped by manufacturer, sorted alphabetically
  const chipsByManufacturer = useMemo(() => {
    const grouped = getChipsByManufacturer();
    return Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b));
  }, []);

  // Get chips matching file size
  const matchingChipIds = useMemo(() => {
    if (!fileSize) return new Set<string>();
    return new Set(
      GENERAL_ROM_CHIPS.filter((c) => c.sizeBytes === fileSize).map((c) => c.id)
    );
  }, [fileSize]);

  // Filter chips based on search query
  const filteredChipsByManufacturer = useMemo(() => {
    if (!searchQuery.trim()) {
      return chipsByManufacturer;
    }

    const query = searchQuery.toLowerCase().trim();

    return chipsByManufacturer
      .map(([manufacturer, chips]) => {
        const manufacturerMatches = manufacturer.toLowerCase().includes(query);
        const matchingChips = chips.filter(
          (chipInfo) =>
            manufacturerMatches ||
            chipInfo.partNumbers.some((pn) => pn.toLowerCase().includes(query)) ||
            chipInfo.id.toLowerCase().includes(query) ||
            chipInfo.type.toLowerCase().includes(query) ||
            chipInfo.organization.toLowerCase().includes(query) ||
            chipInfo.description?.toLowerCase().includes(query)
        );

        if (matchingChips.length === 0) {
          return null;
        }

        return [manufacturer, matchingChips] as [string, GeneralRomChip[]];
      })
      .filter((entry): entry is [string, GeneralRomChip[]] => entry !== null);
  }, [chipsByManufacturer, searchQuery]);

  // Filter matching chips based on search query
  const filteredMatchingChips = useMemo(() => {
    if (!fileSize || matchingChipIds.size === 0) return [];

    const matchingChips = GENERAL_ROM_CHIPS.filter((c) => matchingChipIds.has(c.id));

    if (!searchQuery.trim()) {
      return matchingChips;
    }

    const query = searchQuery.toLowerCase().trim();
    return matchingChips.filter(
      (chipInfo) =>
        chipInfo.partNumbers.some((pn) => pn.toLowerCase().includes(query)) ||
        chipInfo.id.toLowerCase().includes(query) ||
        chipInfo.manufacturer.toLowerCase().includes(query) ||
        chipInfo.type.toLowerCase().includes(query)
    );
  }, [fileSize, matchingChipIds, searchQuery]);

  const handleChipClick = (partNumber: string, chipManufacturer: string) => {
    onChipChange(`${chipManufacturer} ${partNumber}`);
    close();
    setSearchQuery("");
  };

  const handleClear = () => {
    onChipChange("");
    close();
    setSearchQuery("");
  };

  const isSelected = (partNumbers: string[], chipManufacturer: string) =>
    partNumbers.some(
      (pn) =>
        chip === `${chipManufacturer} ${pn}` || chip === pn || chip.includes(pn)
    );

  const hasNoResults =
    filteredChipsByManufacturer.length === 0 && filteredMatchingChips.length === 0;

  return (
    <div className={`flex gap-2 ${className}`}>
      {/* Chip input */}
      <input
        type="text"
        value={chip}
        onChange={(e) => onChipChange(e.target.value)}
        placeholder="e.g., Intel 27256 or AT28C256"
        disabled={disabled}
        className={pickerInputClasses}
      />

      {/* Picker dropdown */}
      <div ref={dropdownRef} className="relative flex-shrink-0">
        <Picker3DButton onClick={handleToggle} disabled={disabled} title="Select ROM chip" />

        {/* Dropdown panel */}
        {isOpen && (
          <DropdownPanel width={420} maxHeight={400}>
            {/* Search input - sticky at top */}
            <div className="sticky top-0 z-10 p-2 border-b border-retro-grid/30 bg-retro-navy">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chips by name, manufacturer, or type..."
                autoFocus
                className="w-full px-3 py-1.5 text-sm bg-retro-dark border border-retro-grid/50 rounded text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
              />
            </div>

            {/* Clear option */}
            {chip && !searchQuery && <DropdownClearButton onClick={handleClear} />}

            {hasNoResults ? (
              <div className="text-center text-gray-500 text-sm py-4">No chips found</div>
            ) : (
              <>
                {/* Matching chips section (if file size is provided) */}
                {fileSize && filteredMatchingChips.length > 0 && (
                  <DropdownSection title={`Matching ${formatChipSize(fileSize)} chips`}>
                    <div className="flex flex-wrap gap-1">
                      {filteredMatchingChips.map((chipInfo) => (
                        <DropdownChipButton
                          key={chipInfo.id}
                          label={chipInfo.partNumbers[0]}
                          isSelected={isSelected(chipInfo.partNumbers, chipInfo.manufacturer)}
                          onClick={() =>
                            handleChipClick(chipInfo.partNumbers[0], chipInfo.manufacturer)
                          }
                          title={`${chipInfo.manufacturer} - ${getChipTypeName(chipInfo.type)} - ${chipInfo.organization}`}
                        />
                      ))}
                    </div>
                  </DropdownSection>
                )}

                {/* All chips by manufacturer */}
                <div className="p-2">
                  {filteredChipsByManufacturer.map(([manufacturer, chips]) => (
                    <DropdownGroup key={manufacturer} label={manufacturer}>
                      {chips.map((chipInfo) => (
                        <DropdownChipButton
                          key={chipInfo.id}
                          label={chipInfo.partNumbers[0]}
                          isSelected={isSelected(chipInfo.partNumbers, chipInfo.manufacturer)}
                          onClick={() =>
                            handleChipClick(chipInfo.partNumbers[0], chipInfo.manufacturer)
                          }
                          title={`${getChipTypeName(chipInfo.type)} - ${chipInfo.organization}${
                            chipInfo.description ? ` - ${chipInfo.description}` : ""
                          }`}
                        />
                      ))}
                    </DropdownGroup>
                  ))}
                </div>
              </>
            )}
          </DropdownPanel>
        )}
      </div>
    </div>
  );
}
