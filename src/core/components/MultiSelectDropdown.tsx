/**
 * Multi-Select Dropdown Component
 *
 * A dropdown component allowing multiple selections with checkboxes.
 * Features:
 * - Checkbox-based multi-selection
 * - Full-text search to filter options
 * - Options sorted alphabetically
 * - Selected items displayed as removable chips
 * - Optional "All" option to clear selection
 * - Generic type support for string or number values
 * - Click-outside to close via useDropdown hook
 *
 * @module components/ui/MultiSelectDropdown
 */
"use client";

import { useCallback, useState, useEffect, useRef } from "react";
import { useDropdown } from "@/core/hooks/useDropdown";
import { useDropdownFiltering } from "@/core/hooks/useDropdownFiltering";
import { CloseIcon } from "@/core/components/icons/ActionIcons";
import { ChevronDownIcon } from "@/core/components/icons/NavigationIcons";
import { CheckmarkIcon, CheckmarkStrokeIcon } from "@/core/components/icons/StatusIcons";

export interface MultiSelectDropdownProps<T extends string | number> {
  /** Label for the dropdown */
  label: string;
  /** Available options */
  options: { value: T; label: string }[];
  /** Currently selected values */
  selected: T[];
  /** Callback when selection changes */
  onChange: (selected: T[]) => void;
  /** Placeholder when nothing selected */
  placeholder?: string;
  /** Additional CSS classes */
  className?: string;
  /** Whether to show "All" option that clears selection */
  showAllOption?: boolean;
  /** Label for "All" option */
  allOptionLabel?: string;
  /** Sort options numerically instead of alphabetically */
  numericSort?: boolean;
}

/** A list longer than this opens with the cursor in its search box, as the single-select's does. */
const SEARCH_FIRST_ABOVE = 8;

/**
 * Multi-select dropdown with checkboxes
 * Selected items shown as chips/tags
 */
export function MultiSelectDropdown<T extends string | number>({
  label,
  options,
  selected,
  onChange,
  placeholder = "All",
  className = "",
  showAllOption = true,
  allOptionLabel = "All",
  numericSort = false,
}: MultiSelectDropdownProps<T>) {
  const { ref: dropdownRef, isOpen, toggle, close } = useDropdown<HTMLDivElement>();
  const [searchQuery, setSearchQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchFirst = options.length > SEARCH_FIRST_ABOVE;

  // A long list opens with the cursor in its search box. A short one is read at a glance, and Tab goes into it.
  useEffect(() => {
    if (isOpen && searchFirst) searchRef.current?.focus();
  }, [isOpen, searchFirst]);

  /** Escape is the list's: it closes, the focus goes back to its button, and a dialog around it stays open. */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    close();
    triggerRef.current?.focus();
  };

  // Wrapper for toggle that clears search when opening
  const handleToggle = useCallback(() => {
    if (!isOpen) {
      setSearchQuery("");
    }
    toggle();
  }, [isOpen, toggle]);

  const toggleOption = useCallback(
    (value: T) => {
      if (selected.includes(value)) {
        onChange(selected.filter((v) => v !== value));
      } else {
        onChange([...selected, value]);
      }
    },
    [selected, onChange],
  );

  const clearSelection = useCallback(() => {
    onChange([]);
  }, [onChange]);

  const removeItem = useCallback(
    (value: T, e: React.MouseEvent) => {
      e.stopPropagation();
      onChange(selected.filter((v) => v !== value));
    },
    [selected, onChange],
  );

  const getLabel = (value: T): string => {
    const option = options.find((o) => o.value === value);
    return option?.label ?? String(value);
  };

  // Sort options and filter by search query
  const filteredOptions = useDropdownFiltering({
    options,
    searchQuery,
    numericSort,
  });

  const hasSelection = selected.length > 0;

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Trigger button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        className={`
          flex items-center justify-between gap-2 w-full px-3 py-1.5
          bg-retro-navy/50 border rounded text-sm text-left
          transition-colors
          ${isOpen ? "border-retro-cyan" : "border-retro-grid/50 hover:border-retro-grid"}
          ${hasSelection ? "text-gray-200" : "text-gray-400"}
        `}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <span className="truncate">{hasSelection ? `${label} (${selected.length})` : placeholder}</span>
        <ChevronDownIcon className={`w-4 h-4 flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {/* Selected chips */}
      {hasSelection && (
        <div className="flex flex-wrap gap-1 mt-1">
          {selected.map((value) => (
            <span
              key={String(value)}
              className="inline-flex items-center gap-1 px-2 py-0.5 bg-retro-cyan/20 text-retro-cyan rounded text-xs"
            >
              {getLabel(value)}
              <button
                type="button"
                onClick={(e) => removeItem(value, e)}
                className="hover:text-white transition-colors"
                aria-label={`Remove ${getLabel(value)}`}
              >
                <CloseIcon className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Dropdown */}
      {isOpen && (
        <div
          className="absolute z-50 w-full mt-1 bg-retro-navy border border-retro-grid/50 rounded-lg shadow-xl overflow-hidden"
          onKeyDown={handleKeyDown}
        >
          {/* Search input - sticky at top */}
          <div className="sticky top-0 z-10 p-2 border-b border-retro-grid/30 bg-retro-navy">
            <input
              ref={searchRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="w-full px-3 py-1.5 text-sm bg-retro-dark border border-retro-grid/50 rounded text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
            />
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {/* All option - only show when not searching */}
            {showAllOption && !searchQuery && (
              <>
                <button
                  type="button"
                  onClick={clearSelection}
                  className={`
                    w-full flex items-center gap-2 px-3 py-2 text-sm text-left
                    transition-colors
                    ${!hasSelection ? "bg-retro-cyan/10 text-retro-cyan" : "text-gray-300 hover:bg-retro-purple/20"}
                  `}
                  // An option like the ones under it, chosen while none of them is.
                  role="option"
                  aria-selected={!hasSelection}
                >
                  <span className="w-4 h-4 flex items-center justify-center">
                    {!hasSelection && (
                      <CheckmarkIcon className="w-4 h-4" />
                    )}
                  </span>
                  {allOptionLabel}
                </button>
                <div className="h-px bg-retro-grid/30 mx-2 my-1" />
              </>
            )}

            {/* Options */}
            {filteredOptions.map((option) => {
              const isSelected = selected.includes(option.value);
              return (
                <button
                  key={String(option.value)}
                  type="button"
                  onClick={() => toggleOption(option.value)}
                  className={`
                    w-full flex items-center gap-2 px-3 py-2 text-sm text-left
                    transition-colors
                    ${isSelected ? "bg-retro-cyan/10 text-retro-cyan" : "text-gray-300 hover:bg-retro-purple/20"}
                  `}
                  role="option"
                  aria-selected={isSelected}
                >
                  {/* Checkbox */}
                  <span
                    className={`
                      w-4 h-4 flex items-center justify-center rounded border
                      ${isSelected ? "bg-retro-cyan border-retro-cyan" : "border-gray-500"}
                    `}
                  >
                    {isSelected && (
                      <CheckmarkStrokeIcon strokeWidth={3} className="w-3 h-3 text-retro-dark" />
                    )}
                  </span>
                  {option.label}
                </button>
              );
            })}

            {filteredOptions.length === 0 && (
              <div className="px-3 py-2 text-sm text-gray-400 text-center">
                {searchQuery ? "No matches found" : "No options available"}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
