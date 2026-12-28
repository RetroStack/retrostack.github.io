/**
 * Chip Select Base Component
 *
 * A generic dropdown selector for ROM chips that can be customized
 * for different chip types. Features:
 * - Editable text input for custom chip names
 * - 3D picker button to open dropdown
 * - Chips grouped by manufacturer
 * - Search and filter functionality
 * - Optional "matching" section for highlighted chips
 * - Clear button to reset selection
 *
 * @module components/ui/selectors/ChipSelectBase
 */
"use client";

import { useMemo, useState, useCallback } from "react";
import { useDropdown } from "@/core/hooks/useDropdown";
import {
  DropdownPanel,
  DropdownSection,
  DropdownGroup,
  DropdownChipButton,
  DropdownClearButton,
  Picker3DButton,
  pickerInputClasses,
} from "@/core/components/DropdownPrimitives";

/**
 * Generic chip info that all chip types must satisfy
 */
export interface ChipInfoBase {
  id: string;
  manufacturer: string;
}

/**
 * Render props for customizing chip display
 */
export interface ChipRenderProps<TChip extends ChipInfoBase> {
  /** Get the display label for a chip */
  getLabel: (chip: TChip) => string;
  /** Get the tooltip text for a chip */
  getTooltip: (chip: TChip) => string;
  /** Check if a chip is selected given current value */
  isSelected: (chip: TChip, currentValue: string) => boolean;
  /** Get the value to set when a chip is selected */
  getValue: (chip: TChip) => string;
}

/**
 * Filter props for matching chips section
 */
export interface ChipMatchingProps<TChip extends ChipInfoBase> {
  /** Title for the matching section */
  sectionTitle: string;
  /** Function to check if a chip matches criteria */
  isMatching: (chip: TChip) => boolean;
}

export interface ChipSelectBaseProps<TChip extends ChipInfoBase> {
  /** Currently selected chip value */
  value: string;
  /** Callback when chip changes */
  onChange: (value: string) => void;
  /** All available chips */
  chips: TChip[];
  /** Render props for customizing display */
  renderProps: ChipRenderProps<TChip>;
  /** Optional matching criteria for highlighted section */
  matchingProps?: ChipMatchingProps<TChip>;
  /** Function to check if chip matches search query */
  matchesSearch: (chip: TChip, query: string) => boolean;
  /** Input placeholder text */
  placeholder?: string;
  /** Search input placeholder text */
  searchPlaceholder?: string;
  /** Whether the select is disabled */
  disabled?: boolean;
  /** The id of the text box, for a label elsewhere to name it by */
  inputId?: string;
  /** Additional CSS classes */
  className?: string;
  /** Dropdown panel width */
  panelWidth?: number;
  /** Dropdown panel max height */
  panelMaxHeight?: number;
}

/**
 * Group chips by manufacturer
 */
function groupByManufacturer<TChip extends ChipInfoBase>(chips: TChip[]): Record<string, TChip[]> {
  const grouped: Record<string, TChip[]> = {};
  for (const chip of chips) {
    if (!grouped[chip.manufacturer]) {
      grouped[chip.manufacturer] = [];
    }
    grouped[chip.manufacturer].push(chip);
  }
  return grouped;
}

/**
 * Generic chip selector component
 */
export function ChipSelectBase<TChip extends ChipInfoBase>({
  value,
  onChange,
  chips,
  renderProps,
  matchingProps,
  matchesSearch,
  placeholder = "Enter chip name...",
  searchPlaceholder = "Search chips...",
  disabled = false,
  inputId,
  className = "",
  panelWidth = 420,
  panelMaxHeight = 400,
}: ChipSelectBaseProps<TChip>) {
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
    const grouped = groupByManufacturer(chips);
    return Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b));
  }, [chips]);

  // Get matching chips (if criteria provided)
  const matchingChips = useMemo(() => {
    if (!matchingProps) return [];
    return chips.filter(matchingProps.isMatching);
  }, [chips, matchingProps]);

  // Filter chips based on search query
  const filteredChipsByManufacturer = useMemo(() => {
    if (!searchQuery.trim()) {
      return chipsByManufacturer;
    }

    const query = searchQuery.toLowerCase().trim();

    return chipsByManufacturer
      .map(([manufacturer, groupChips]) => {
        const manufacturerMatches = manufacturer.toLowerCase().includes(query);
        const matchingGroupChips = groupChips.filter((chip) => manufacturerMatches || matchesSearch(chip, query));

        if (matchingGroupChips.length === 0) {
          return null;
        }

        return [manufacturer, matchingGroupChips] as [string, TChip[]];
      })
      .filter((entry): entry is [string, TChip[]] => entry !== null);
  }, [chipsByManufacturer, searchQuery, matchesSearch]);

  // Filter matching chips based on search query
  const filteredMatchingChips = useMemo(() => {
    if (matchingChips.length === 0) return [];

    if (!searchQuery.trim()) {
      return matchingChips;
    }

    const query = searchQuery.toLowerCase().trim();
    return matchingChips.filter((chip) => matchesSearch(chip, query));
  }, [matchingChips, searchQuery, matchesSearch]);

  const handleChipClick = (chip: TChip) => {
    onChange(renderProps.getValue(chip));
    close();
    setSearchQuery("");
  };

  const handleClear = () => {
    onChange("");
    close();
    setSearchQuery("");
  };

  const hasNoResults = filteredChipsByManufacturer.length === 0 && filteredMatchingChips.length === 0;

  return (
    <div className={`flex gap-2 ${className}`}>
      {/* Chip input */}
      <input
        id={inputId}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className={pickerInputClasses}
      />

      {/* Picker dropdown */}
      <div ref={dropdownRef} className="relative flex-shrink-0">
        <Picker3DButton onClick={handleToggle} disabled={disabled} title="Select ROM chip" aria-expanded={isOpen} />

        {/* Dropdown panel */}
        {isOpen && (
          <DropdownPanel width={panelWidth} maxHeight={panelMaxHeight}>
            {/* Search input - sticky at top */}
            <div className="sticky top-0 z-10 p-2 border-b border-retro-grid/30 bg-retro-navy">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                autoFocus
                className="w-full px-3 py-1.5 text-sm bg-retro-dark border border-retro-grid/50 rounded text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
              />
            </div>

            {/* Clear option */}
            {value && !searchQuery && <DropdownClearButton onClick={handleClear} />}

            {hasNoResults ? (
              <div className="text-center text-gray-400 text-sm py-4">No chips found</div>
            ) : (
              <>
                {/* Matching chips section (if criteria provided) */}
                {matchingProps && filteredMatchingChips.length > 0 && (
                  <DropdownSection title={matchingProps.sectionTitle}>
                    <div className="flex flex-wrap gap-1">
                      {filteredMatchingChips.map((chip) => (
                        <DropdownChipButton
                          key={chip.id}
                          label={renderProps.getLabel(chip)}
                          isSelected={renderProps.isSelected(chip, value)}
                          onClick={() => handleChipClick(chip)}
                          title={renderProps.getTooltip(chip)}
                        />
                      ))}
                    </div>
                  </DropdownSection>
                )}

                {/* All chips by manufacturer */}
                <div className="p-2">
                  {filteredChipsByManufacturer.map(([manufacturer, groupChips]) => (
                    <DropdownGroup key={manufacturer} label={manufacturer}>
                      {groupChips.map((chip) => (
                        <DropdownChipButton
                          key={chip.id}
                          label={renderProps.getLabel(chip)}
                          isSelected={renderProps.isSelected(chip, value)}
                          onClick={() => handleChipClick(chip)}
                          title={renderProps.getTooltip(chip)}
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
