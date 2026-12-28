/**
 * Single-Select Dropdown Component
 *
 * A dropdown component for single selection with consistent styling.
 * Features:
 * - Single selection from a list of options
 * - Full-text search to filter options
 * - Options sorted alphabetically
 * - Consistent styling with MultiSelectDropdown
 * - Generic type support for string or number values
 * - Click-outside to close via useDropdown hook
 * - A keyboard's way through it: the arrows, Home and End move over the
 *   options that can be chosen, Enter chooses, Escape closes, and the focus
 *   goes back to the button. A long list opens with the cursor in its
 *   search box; a short one with the focus on the list.
 *
 * @module components/ui/SingleSelectDropdown
 */
"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useDropdown } from "@/core/hooks/useDropdown";
import { useDropdownFiltering, type DropdownOption } from "@/core/hooks/useDropdownFiltering";
import { ChevronDownIcon } from "@/core/components/icons/NavigationIcons";
import { CheckmarkIcon } from "@/core/components/icons/StatusIcons";

export interface SingleSelectDropdownProps<T extends string | number> {
  /** Available options. An option may set `disabled` to be shown but not chosen. */
  options: DropdownOption<T>[];
  /** Currently selected value */
  value: T;
  /** Callback when selection changes */
  onChange: (value: T) => void;
  /** Placeholder when nothing selected (optional) */
  placeholder?: string;
  /** Additional CSS classes */
  className?: string;
  /** Accessible label for the dropdown */
  ariaLabel?: string;
  /** Sort options numerically instead of alphabetically */
  numericSort?: boolean;
  /**
   * Keep the options in the order they were given.
   *
   * For lists whose declared order carries meaning — CPU variants, memory view
   * sizes, encodings — where sorting alphabetically would be a regression.
   */
  preserveOrder?: boolean;
  /** Disable the whole control - it renders its current value but will not open */
  disabled?: boolean;
}

/** A list longer than this opens with the cursor in its search box: a shorter one is read at a glance. */
const SEARCH_FIRST_ABOVE = 8;

/**
 * Single-select dropdown with consistent filter styling
 */
export function SingleSelectDropdown<T extends string | number>({
  options,
  value,
  onChange,
  placeholder,
  className = "",
  ariaLabel,
  numericSort = false,
  preserveOrder = false,
  disabled = false,
}: SingleSelectDropdownProps<T>) {
  const { ref: dropdownRef, isOpen, toggle, close } = useDropdown<HTMLDivElement>();
  const [searchQuery, setSearchQuery] = useState("");
  /** The option the keyboard is on, by its value. A search that takes it away leaves the first that is left. */
  const [activeValue, setActiveValue] = useState<T | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  // Wrapper for toggle that clears search when opening
  const handleToggle = useCallback(() => {
    if (disabled) return;
    if (!isOpen) {
      setSearchQuery("");
      // The keyboard starts on what is chosen.
      setActiveValue(value);
    }
    toggle();
  }, [disabled, isOpen, toggle, value]);

  /** Close, and give the focus back to the button: it was on something that is now gone. */
  const closeToTrigger = useCallback(() => {
    close();
    setSearchQuery("");
    triggerRef.current?.focus();
  }, [close]);

  const handleSelect = useCallback(
    (selectedValue: T, optionDisabled?: boolean) => {
      // Guarded here as well as on the button: a disabled option must not be
      // selectable by any route, including a keyboard activation that skips the
      // button's own disabled handling.
      if (optionDisabled) return;
      onChange(selectedValue);
      closeToTrigger();
    },
    [onChange, closeToTrigger],
  );

  // Sort options and filter by search query
  const filteredOptions = useDropdownFiltering({
    options,
    searchQuery,
    numericSort,
    preserveOrder,
  });

  const choosable = filteredOptions.filter((option) => option.disabled !== true);
  const activeOption = choosable.find((option) => option.value === activeValue) ?? choosable[0] ?? null;
  const activeId = activeOption ? `${listId}-${filteredOptions.indexOf(activeOption)}` : undefined;
  const searchFirst = options.length > SEARCH_FIRST_ABOVE;

  // The focus comes into the list when it opens: into the search box of a long one, onto the list of a short one.
  useEffect(() => {
    if (!isOpen) return;
    (searchFirst ? searchRef.current : listRef.current)?.focus();
  }, [isOpen, searchFirst]);

  // What the keyboard is on is kept in sight.
  useEffect(() => {
    if (isOpen && activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" });
  }, [isOpen, activeId]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const at = activeOption ? choosable.indexOf(activeOption) : -1;
    const moveTo = (index: number) => {
      const next = choosable[Math.max(0, Math.min(choosable.length - 1, index))];
      if (next) setActiveValue(next.value);
    };
    // In the search box Home and End are the text's own.
    const inSearch = event.target === searchRef.current;

    if (event.key === "ArrowDown") moveTo(at + 1);
    else if (event.key === "ArrowUp") moveTo(at - 1);
    else if (event.key === "Home" && !inSearch) moveTo(0);
    else if (event.key === "End" && !inSearch) moveTo(choosable.length - 1);
    else if (event.key === "Enter") {
      if (activeOption) handleSelect(activeOption.value);
    } else if (event.key === "Escape") closeToTrigger();
    else {
      // Tab leaves the list, which does not stay open behind the focus.
      if (event.key === "Tab") close();
      return;
    }
    // The key was the list's: a dialog around it must not take Escape for its own, nor Enter for a confirmation.
    event.preventDefault();
    event.stopPropagation();
  };

  const selectedOption = options.find((o) => o.value === value);
  const displayText = selectedOption?.label ?? placeholder ?? "";

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Trigger button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        disabled={disabled}
        className={`
          flex items-center justify-between gap-2 w-full px-3 py-1.5
          bg-retro-navy/50 border rounded text-sm text-left
          transition-colors
          ${isOpen ? "border-retro-cyan" : "border-retro-grid/50 hover:border-retro-grid"}
          ${selectedOption ? "text-gray-200" : "text-gray-400"}
          ${disabled ? "opacity-50 cursor-not-allowed" : ""}
        `}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={isOpen ? listId : undefined}
        aria-label={ariaLabel}
      >
        <span className="truncate">{displayText}</span>
        <ChevronDownIcon className={`w-4 h-4 flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div
          className="absolute z-50 w-full mt-1 bg-retro-navy border border-retro-grid/50 rounded-lg shadow-xl overflow-hidden"
          onKeyDown={handleKeyDown}
        >
          {/* Search input - sticky at top. It stands over the list and not in it: a listbox holds options. */}
          <div className="sticky top-0 z-10 p-2 border-b border-retro-grid/30 bg-retro-navy">
            <input
              ref={searchRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              aria-controls={listId}
              aria-activedescendant={activeId}
              className="w-full px-3 py-1.5 text-sm bg-retro-dark border border-retro-grid/50 rounded text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
            />
          </div>

          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            aria-activedescendant={activeId}
            tabIndex={-1}
            className="max-h-60 overflow-y-auto py-1 focus:outline-none"
          >
            {filteredOptions.map((option, index) => {
              const isSelected = option.value === value;
              const isDisabled = option.disabled === true;
              const isActive = option === activeOption;
              return (
                <button
                  key={String(option.value)}
                  id={`${listId}-${index}`}
                  type="button"
                  // The keyboard moves over the options from the list or its search box, which keep the focus.
                  tabIndex={-1}
                  onClick={() => handleSelect(option.value, option.disabled)}
                  disabled={isDisabled}
                  className={`
                    w-full flex items-center gap-2 px-3 py-2 text-sm text-left
                    transition-colors
                    ${
                      isDisabled
                        ? "text-gray-500 opacity-60 cursor-not-allowed"
                        : isSelected
                          ? "bg-retro-cyan/10 text-retro-cyan"
                          : "text-gray-300 hover:bg-retro-purple/20"
                    }
                    ${isActive ? "ring-1 ring-inset ring-retro-cyan" : ""}
                  `}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={isDisabled || undefined}
                  title={option.hint}
                >
                  {/* Checkmark for selected item */}
                  <span className="w-4 h-4 flex items-center justify-center">
                    {isSelected && (
                      <CheckmarkIcon className="w-4 h-4" />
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
