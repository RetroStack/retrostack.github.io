"use client";

import { useState, useMemo, useCallback, useEffect, useRef, useId } from "react";
import type { PaddingDirection, BitDirection, ByteOrder } from "@/tools/character-editor/lib/types";
import {
  BINARY_EXPORT_SYSTEM_PRESETS,
  CHIP_BINARY_EXPORT_PRESETS,
  type BinaryExportSystemPreset,
  type ChipBinaryExportPreset,
  getBinaryExportPresetsByManufacturer,
  getChipBinaryExportPresetsByManufacturer,
  getSystemByName,
  ROM_CHIPS,
} from "@/core/lib/reference/systems";
import { useDropdown } from "@/core/hooks/useDropdown";
import {
  DropdownPanel,
  DropdownGroup,
  DropdownChipButton,
  DropdownClearButton,
  Picker3DButton,
  pickerInputClasses,
} from "@/core/components/DropdownPrimitives";
import { PaddingDirectionSelector } from "./PaddingDirectionSelector";
import { BitDirectionSelector } from "./BitDirectionSelector";
import { ByteOrderSelector } from "./ByteOrderSelector";
import { ChevronDownIcon } from "@/core/components/icons/NavigationIcons";

export interface BinaryFormatSectionProps {
  /** Current padding direction */
  padding: PaddingDirection;
  /** Current bit direction */
  bitDirection: BitDirection;
  /** Current byte order (only relevant for width > 8) */
  byteOrder?: ByteOrder;
  /** Callback when padding changes */
  onPaddingChange: (padding: PaddingDirection) => void;
  /** Callback when bit direction changes */
  onBitDirectionChange: (bitDirection: BitDirection) => void;
  /** Callback when byte order changes */
  onByteOrderChange?: (byteOrder: ByteOrder) => void;
  /** Current character width (to determine if byte order is relevant) */
  characterWidth?: number;
  /** Initial chip/character generator name to pre-select (higher priority than system) */
  initialChipName?: string;
  /** Initial system name to pre-select (from character set metadata) */
  initialSystemName?: string;
  /**
   * Whether to start the layout from the chip or system named above. A caller that keeps the
   * layout while this section is unmounted says false once it is settled; the section alone
   * applies it each time it is mounted.
   */
  applyInitialPreset?: boolean;
  /** Whether the section is disabled */
  disabled?: boolean;
  /** Additional CSS classes for the container */
  className?: string;
}

/**
 * Combined binary format section with system/chip preset selector and collapsible custom options.
 *
 * - Primary UI: System/chip preset dropdown to select a target system or character generator
 * - Secondary UI: Collapsible "Bit Settings" section for manual padding/bit direction
 * - When a preset is selected, both padding and bit direction are set automatically
 * - When custom values differ from selected preset, shows "Custom" in the input
 *
 * Used in:
 * - ExportView (binary and code export)
 */

/** Union type for selected preset - can be system or chip */
type SelectedPreset =
  | { type: "system"; preset: BinaryExportSystemPreset }
  | { type: "chip"; preset: ChipBinaryExportPreset };

/**
 * Find a chip preset by chip/character generator name.
 * Matches against: id, partNumber, manufacturer name, or any combination.
 * Examples: "2513", "signetics-2513", "Signetics 2513", "signetics"
 */
function findChipPresetByName(chipName: string): ChipBinaryExportPreset | undefined {
  if (!chipName) return undefined;
  const lowerName = chipName.toLowerCase();

  // Try exact match on id first
  let found = CHIP_BINARY_EXPORT_PRESETS.find((c) => c.id.toLowerCase() === lowerName);
  if (found) return found;

  // Try exact match on part number
  found = CHIP_BINARY_EXPORT_PRESETS.find((c) => c.partNumber.toLowerCase() === lowerName);
  if (found) return found;

  // Try partial match - chip name contains part number or vice versa
  found = CHIP_BINARY_EXPORT_PRESETS.find(
    (c) => c.partNumber.toLowerCase().includes(lowerName) || lowerName.includes(c.partNumber.toLowerCase()),
  );
  if (found) return found;

  // Try matching "Manufacturer PartNumber" format (e.g., "Signetics 2513")
  found = CHIP_BINARY_EXPORT_PRESETS.find((c) => {
    const fullName = `${c.manufacturer} ${c.partNumber}`.toLowerCase();
    return fullName === lowerName || fullName.includes(lowerName) || lowerName.includes(fullName);
  });
  if (found) return found;

  // Try matching manufacturer name alone if it uniquely identifies a chip
  found = CHIP_BINARY_EXPORT_PRESETS.find(
    (c) => c.manufacturer.toLowerCase().includes(lowerName) || lowerName.includes(c.manufacturer.toLowerCase()),
  );

  return found;
}

/**
 * Find a system preset by chip/character generator name.
 * Looks up which systems use this chip and returns the first matching preset.
 * Matches against: id, partNumber, manufacturer name, or any combination.
 */
function findSystemPresetByChipName(chipName: string): BinaryExportSystemPreset | undefined {
  if (!chipName) return undefined;
  const lowerName = chipName.toLowerCase();

  // Find the chip by various matching strategies
  let chip = ROM_CHIPS.find((c) => c.id.toLowerCase() === lowerName);
  if (!chip) {
    chip = ROM_CHIPS.find((c) => c.partNumber.toLowerCase() === lowerName);
  }
  if (!chip) {
    chip = ROM_CHIPS.find(
      (c) => c.partNumber.toLowerCase().includes(lowerName) || lowerName.includes(c.partNumber.toLowerCase()),
    );
  }
  if (!chip) {
    // Try "Manufacturer PartNumber" format
    chip = ROM_CHIPS.find((c) => {
      const fullName = `${c.manufacturer} ${c.partNumber}`.toLowerCase();
      return fullName === lowerName || fullName.includes(lowerName) || lowerName.includes(fullName);
    });
  }

  if (chip && chip.usedIn && chip.usedIn.length > 0) {
    // Find the first system that uses this chip
    for (const systemName of chip.usedIn) {
      const preset = BINARY_EXPORT_SYSTEM_PRESETS.find((p) => p.name.toLowerCase() === systemName.toLowerCase());
      if (preset) return preset;
    }
  }

  return undefined;
}

/**
 * Find a preset by system name (case-insensitive, supports alternate names)
 * Matches against: id, name, manufacturer + name, alternate names
 * Examples: "apple-i", "Apple I", "Apple Computer Inc Apple I", "Apple-1"
 */
function findPresetBySystemName(systemName: string): BinaryExportSystemPreset | undefined {
  if (!systemName) return undefined;
  const lowerName = systemName.toLowerCase();

  // Try exact match on id first
  let preset = BINARY_EXPORT_SYSTEM_PRESETS.find((p) => p.id.toLowerCase() === lowerName);
  if (preset) return preset;

  // Use the system lookup which supports alternate names
  const system = getSystemByName(systemName);
  if (system) {
    preset = BINARY_EXPORT_SYSTEM_PRESETS.find((p) => p.id === system.id);
    if (preset) return preset;
  }

  // Try exact match on name
  preset = BINARY_EXPORT_SYSTEM_PRESETS.find((p) => p.name.toLowerCase() === lowerName);
  if (preset) return preset;

  // Try matching "Manufacturer SystemName" format (e.g., "Apple Computer Inc Apple I")
  preset = BINARY_EXPORT_SYSTEM_PRESETS.find((p) => {
    const fullName = `${p.manufacturer} ${p.name}`.toLowerCase();
    return fullName === lowerName || fullName.includes(lowerName) || lowerName.includes(fullName);
  });
  if (preset) return preset;

  // Try partial match (system name contains the search term or vice versa)
  preset = BINARY_EXPORT_SYSTEM_PRESETS.find(
    (p) => p.name.toLowerCase().includes(lowerName) || lowerName.includes(p.name.toLowerCase()),
  );
  if (preset) return preset;

  // Try matching id with partial match (e.g., "apple" matches "apple-i", "apple-ii", etc.)
  preset = BINARY_EXPORT_SYSTEM_PRESETS.find(
    (p) => p.id.toLowerCase().includes(lowerName) || lowerName.includes(p.id.toLowerCase()),
  );

  return preset;
}

/**
 * Find initial selection: chip preset first, then system preset by chip, then system preset by name
 */
function findInitialSelection(chipName?: string, systemName?: string): { type: "system" | "chip"; id: string } | null {
  // First try to find a chip preset directly
  if (chipName) {
    const chipPreset = findChipPresetByName(chipName);
    if (chipPreset) {
      return { type: "chip", id: chipPreset.id };
    }

    // Try to find a system that uses this chip
    const systemPreset = findSystemPresetByChipName(chipName);
    if (systemPreset) {
      return { type: "system", id: systemPreset.id };
    }
  }

  // Fall back to system name
  if (systemName) {
    const preset = findPresetBySystemName(systemName);
    if (preset) {
      return { type: "system", id: preset.id };
    }
  }

  return null;
}

export function BinaryFormatSection({
  padding,
  bitDirection,
  byteOrder = "big",
  onPaddingChange,
  onBitDirectionChange,
  onByteOrderChange,
  characterWidth,
  initialChipName,
  initialSystemName,
  applyInitialPreset = true,
  disabled = false,
  className = "",
}: BinaryFormatSectionProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const { ref: dropdownRef, isOpen, toggle, close } = useDropdown<HTMLDivElement>();
  const [customExpanded, setCustomExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Wrapper for toggle that clears search when opening
  const handleToggle = useCallback(() => {
    if (!isOpen) {
      setSearchQuery("");
    }
    toggle();
  }, [isOpen, toggle]);

  // Compute initial selection based on props - this recalculates when props change
  const computedInitialSelection = useMemo(
    () => findInitialSelection(initialChipName, initialSystemName),
    [initialChipName, initialSystemName],
  );

  // Track the selected preset (type + id)
  // Use computed initial selection, but allow user to override
  const [userSelection, setUserSelection] = useState<{
    type: "system" | "chip";
    id: string;
  } | null>(null);
  const [hasUserSelected, setHasUserSelected] = useState(false);

  // The actual selection: user's choice if they've selected, otherwise computed from props
  const selection = hasUserSelected ? userSelection : computedInitialSelection;

  // Track if we've applied the initial preset settings
  const hasAppliedInitialSettings = useRef(false);

  // Apply preset settings when initial selection is computed (only once)
  useEffect(() => {
    // Only apply if:
    // 1. We have a computed initial selection
    // 2. User hasn't manually selected anything yet
    // 3. We haven't already applied initial settings
    if (applyInitialPreset && computedInitialSelection && !hasUserSelected && !hasAppliedInitialSettings.current) {
      hasAppliedInitialSettings.current = true;

      if (computedInitialSelection.type === "system") {
        const preset = BINARY_EXPORT_SYSTEM_PRESETS.find((p) => p.id === computedInitialSelection.id);
        if (preset) {
          onPaddingChange(preset.padding);
          onBitDirectionChange(preset.bitDirection);
          if (onByteOrderChange && preset.byteOrder) {
            onByteOrderChange(preset.byteOrder);
          }
        }
      } else {
        const preset = CHIP_BINARY_EXPORT_PRESETS.find((p) => p.id === computedInitialSelection.id);
        if (preset) {
          onPaddingChange(preset.padding);
          onBitDirectionChange(preset.bitDirection);
          if (onByteOrderChange && preset.byteOrder) {
            onByteOrderChange(preset.byteOrder);
          }
        }
      }
    }
  }, [applyInitialPreset, computedInitialSelection, hasUserSelected, onPaddingChange, onBitDirectionChange, onByteOrderChange]);

  // Get system presets grouped by manufacturer
  const systemGroups = useMemo(() => getBinaryExportPresetsByManufacturer(), []);

  // Get chip presets grouped by manufacturer
  const chipGroups = useMemo(() => getChipBinaryExportPresetsByManufacturer(), []);

  // Filter system groups based on search query
  const filteredSystemGroups = useMemo(() => {
    if (!searchQuery.trim()) {
      return systemGroups;
    }

    const query = searchQuery.toLowerCase().trim();

    return systemGroups
      .map((group) => {
        const manufacturerMatches = group.manufacturer.toLowerCase().includes(query);
        const matchingSystems = group.systems.filter(
          (preset) =>
            manufacturerMatches || preset.name.toLowerCase().includes(query) || preset.id.toLowerCase().includes(query),
        );

        if (matchingSystems.length === 0) {
          return null;
        }

        return {
          manufacturer: group.manufacturer,
          systems: matchingSystems,
        };
      })
      .filter((group): group is NonNullable<typeof group> => group !== null);
  }, [systemGroups, searchQuery]);

  // Filter chip groups based on search query
  const filteredChipGroups = useMemo(() => {
    if (!searchQuery.trim()) {
      return chipGroups;
    }

    const query = searchQuery.toLowerCase().trim();

    return chipGroups
      .map((group) => {
        const manufacturerMatches = group.manufacturer.toLowerCase().includes(query);
        const matchingChips = group.chips.filter(
          (preset) =>
            manufacturerMatches ||
            preset.partNumber.toLowerCase().includes(query) ||
            preset.id.toLowerCase().includes(query),
        );

        if (matchingChips.length === 0) {
          return null;
        }

        return {
          manufacturer: group.manufacturer,
          chips: matchingChips,
        };
      })
      .filter((group): group is NonNullable<typeof group> => group !== null);
  }, [chipGroups, searchQuery]);

  // Find the current preset based on selection
  const currentPreset = useMemo((): SelectedPreset | null => {
    if (!selection) return null;

    if (selection.type === "system") {
      const preset = BINARY_EXPORT_SYSTEM_PRESETS.find((p) => p.id === selection.id);
      if (preset && preset.padding === padding && preset.bitDirection === bitDirection) {
        return { type: "system", preset };
      }
    } else {
      const preset = CHIP_BINARY_EXPORT_PRESETS.find((p) => p.id === selection.id);
      if (preset && preset.padding === padding && preset.bitDirection === bitDirection) {
        return { type: "chip", preset };
      }
    }

    return null;
  }, [selection, padding, bitDirection]);

  // Display text for the input
  // Shows the preset name if selected, even if settings don't match exactly
  const displayText = useMemo(() => {
    // If currentPreset is set (settings match), use it
    if (currentPreset) {
      if (currentPreset.type === "system") {
        return `${currentPreset.preset.manufacturer} ${currentPreset.preset.name}`;
      } else {
        return `${currentPreset.preset.manufacturer} ${currentPreset.preset.partNumber}`;
      }
    }

    // If we have a selection but settings don't match, still show the preset name
    // This happens when the character set has chip metadata but different settings
    if (selection) {
      if (selection.type === "system") {
        const preset = BINARY_EXPORT_SYSTEM_PRESETS.find((p) => p.id === selection.id);
        if (preset) {
          return `${preset.manufacturer} ${preset.name}`;
        }
      } else {
        const preset = CHIP_BINARY_EXPORT_PRESETS.find((p) => p.id === selection.id);
        if (preset) {
          return `${preset.manufacturer} ${preset.partNumber}`;
        }
      }
    }

    return "Custom";
  }, [currentPreset, selection]);

  // Close dropdown and clear search
  const closeDropdown = useCallback(() => {
    close();
    setSearchQuery("");
  }, [close]);

  const handleSystemPresetClick = useCallback(
    (preset: BinaryExportSystemPreset) => {
      setUserSelection({ type: "system", id: preset.id });
      setHasUserSelected(true);
      onPaddingChange(preset.padding);
      onBitDirectionChange(preset.bitDirection);
      if (onByteOrderChange && preset.byteOrder) {
        onByteOrderChange(preset.byteOrder);
      }
      closeDropdown();
    },
    [onPaddingChange, onBitDirectionChange, onByteOrderChange, closeDropdown],
  );

  const handleChipPresetClick = useCallback(
    (preset: ChipBinaryExportPreset) => {
      setUserSelection({ type: "chip", id: preset.id });
      setHasUserSelected(true);
      onPaddingChange(preset.padding);
      onBitDirectionChange(preset.bitDirection);
      if (onByteOrderChange && preset.byteOrder) {
        onByteOrderChange(preset.byteOrder);
      }
      closeDropdown();
    },
    [onPaddingChange, onBitDirectionChange, onByteOrderChange, closeDropdown],
  );

  const handleClear = useCallback(() => {
    // Reset to default (most common: right padding, MSB first, big-endian)
    setUserSelection(null);
    setHasUserSelected(true);
    onPaddingChange("right");
    onBitDirectionChange("msb");
    if (onByteOrderChange) {
      onByteOrderChange("big");
    }
    closeDropdown();
  }, [onPaddingChange, onBitDirectionChange, onByteOrderChange, closeDropdown]);

  const toggleCustomSection = useCallback(() => {
    setCustomExpanded((prev) => !prev);
  }, []);

  const hasNoResults = filteredSystemGroups.length === 0 && filteredChipGroups.length === 0;

  return (
    <div className={`space-y-3 ${className}`}>
      {/* System/chip preset selector */}
      <div>
        <h3 className="text-xs font-medium text-gray-400 mb-2">Target System / Character Generator</h3>
        <div className="flex gap-2">
          {/* Read-only display input */}
          <input
            type="text"
            value={displayText}
            readOnly
            disabled={disabled}
            className={pickerInputClasses}
            title="Select a target system or character generator from the picker"
          />

          {/* Picker dropdown */}
          <div ref={dropdownRef} className="relative flex-shrink-0">
            <Picker3DButton onClick={handleToggle} disabled={disabled} title="Select target system or chip" aria-expanded={isOpen} />

            {/* Dropdown panel */}
            {isOpen && (
              <DropdownPanel width={420} maxHeight={400}>
                {/* Search input - sticky at top */}
                <div className="sticky top-0 z-10 p-2 border-b border-retro-grid/30 bg-retro-navy">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search systems or chips..."
                    autoFocus
                    className="w-full px-3 py-1.5 text-sm bg-retro-dark border border-retro-grid/50 rounded text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
                  />
                </div>

                {/* Clear option - only show if not already default */}
                {(padding !== "right" || bitDirection !== "msb") && !searchQuery && (
                  <DropdownClearButton onClick={handleClear} label="Reset to default" />
                )}

                {/* Content area */}
                <div className="p-2">
                  {hasNoResults ? (
                    <div className="text-center text-gray-400 text-sm py-4">No systems or chips found</div>
                  ) : (
                    <>
                      {/* Character Generators section */}
                      {filteredChipGroups.length > 0 && (
                        <div className="mb-3">
                          <div className="text-xs font-semibold text-retro-cyan uppercase tracking-wider mb-2 px-1">
                            Character Generators
                          </div>
                          {filteredChipGroups.map((group) => (
                            <DropdownGroup key={`chip-${group.manufacturer}`} label={group.manufacturer}>
                              {group.chips.map((preset) => (
                                <DropdownChipButton
                                  key={preset.id}
                                  label={preset.partNumber}
                                  isSelected={currentPreset?.type === "chip" && currentPreset.preset.id === preset.id}
                                  onClick={() => handleChipPresetClick(preset)}
                                />
                              ))}
                            </DropdownGroup>
                          ))}
                        </div>
                      )}

                      {/* Systems section */}
                      {filteredSystemGroups.length > 0 && (
                        <div>
                          <div className="text-xs font-semibold text-retro-pink uppercase tracking-wider mb-2 px-1">
                            Computer Systems
                          </div>
                          {filteredSystemGroups.map((group) => (
                            <DropdownGroup key={`system-${group.manufacturer}`} label={group.manufacturer}>
                              {group.systems.map((preset) => (
                                <DropdownChipButton
                                  key={preset.id}
                                  label={preset.name}
                                  isSelected={currentPreset?.type === "system" && currentPreset.preset.id === preset.id}
                                  onClick={() => handleSystemPresetClick(preset)}
                                />
                              ))}
                            </DropdownGroup>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </DropdownPanel>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible custom section */}
      <div className="border border-retro-grid/30 rounded bg-retro-dark/50">
        {/* Collapsible header */}
        <button
          onClick={toggleCustomSection}
          disabled={disabled}
          className="w-full flex items-center justify-between p-2 text-sm text-gray-300 hover:text-retro-cyan transition-colors disabled:opacity-50 disabled:hover:text-gray-300"
          aria-expanded={customExpanded}
        >
          <span className="font-medium">Bit Settings</span>
          <ChevronDownIcon className={`w-4 h-4 transition-transform ${customExpanded ? "rotate-180" : ""}`} />
        </button>

        {/* Collapsible content */}
        {customExpanded && (
          <div className="p-3 pt-1 space-y-3 border-t border-retro-grid/30">
            <div role="group" aria-labelledby={`${fieldId}-bit-padding`}>
              <span id={`${fieldId}-bit-padding`} className="block text-xs text-gray-400 mb-1.5">Bit Padding</span>
              <PaddingDirectionSelector value={padding} onChange={onPaddingChange} disabled={disabled} />
            </div>

            <div role="group" aria-labelledby={`${fieldId}-bit-direction`}>
              <span id={`${fieldId}-bit-direction`} className="block text-xs text-gray-400 mb-1.5">Bit Direction</span>
              <BitDirectionSelector value={bitDirection} onChange={onBitDirectionChange} disabled={disabled} />
            </div>

            {/* Only show byte order for multi-byte rows (width > 8) */}
            {characterWidth !== undefined && characterWidth > 8 && onByteOrderChange && (
              <div role="group" aria-labelledby={`${fieldId}-byte-order`}>
                <span id={`${fieldId}-byte-order`} className="block text-xs text-gray-400 mb-1.5">Byte Order</span>
                <ByteOrderSelector value={byteOrder} onChange={onByteOrderChange} disabled={disabled} />
                <p className="text-xs text-gray-400 mt-1">Controls byte arrangement in multi-byte rows</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

BinaryFormatSection.displayName = "BinaryFormatSection";
