/**
 * Search Modal
 *
 * Modal dialog for searching binary data with hex patterns,
 * ASCII text, or wildcard patterns.
 *
 * @module tools/binary-editor/views/edit/modals/SearchModal
 */
"use client";

import { useCallback, useEffect, useRef, useId } from "react";
import { Modal, ModalHeader, ModalContent, ModalActions } from "@/core/components/Modal";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import type { SearchQuery, SearchQueryType, SearchResults } from "@/tools/binary-editor/lib/types";
import { pluralOf } from "@/core/lib/utils/formatting";

/**
 * Props for SearchModal
 */
export interface SearchModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback to close the modal */
  onClose: () => void;
  /** Current search query */
  query: SearchQuery;
  /** Callback when query changes */
  onQueryChange: (query: Partial<SearchQuery>) => void;
  /** Callback to execute search */
  onSearch: () => void;
  /** Search results (if any) */
  results: SearchResults | null;
  /** Whether a search is in progress */
  isSearching: boolean;
  /** Whether the current pattern is valid */
  isValidPattern: boolean;
  /** What is wrong with the pattern, in a sentence; null when nothing is, or nothing is typed. */
  patternProblem: string | null;
  /** The searches made before, the latest first: the first few are offered under the box. */
  history?: SearchQuery[];
  /** Forget the searches made before */
  onClearHistory?: () => void;
}

/** How many earlier searches the dialog offers. */
const HISTORY_SHOWN = 8;

/**
 * Search type options
 */
const searchTypes: Array<{ value: SearchQueryType; label: string; description: string }> = [
  { value: "hex", label: "Hex", description: "Search for hex bytes (e.g., 00 FF A5)" },
  { value: "text", label: "Text", description: "Search for ASCII text" },
  { value: "wildcard", label: "Wildcard", description: "Search with wildcards (e.g., ?? 00 ?F)" },
];

/**
 * SearchModal Component
 *
 * Provides a UI for searching binary data with different pattern types.
 */
export function SearchModal({
  isOpen,
  onClose,
  query,
  onQueryChange,
  onSearch,
  results,
  isSearching,
  isValidPattern,
  patternProblem,
  history = [],
  onClearHistory,
}: SearchModalProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      // Delay focus to after modal animation
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Handle search type change
  const handleTypeChange = useCallback(
    (type: SearchQueryType) => {
      onQueryChange({ type });
    },
    [onQueryChange],
  );

  // Handle pattern change
  const handlePatternChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onQueryChange({ pattern: e.target.value });
    },
    [onQueryChange],
  );

  // Handle case sensitivity toggle
  const handleCaseSensitiveChange = useCallback(
    (checked: boolean) => {
      onQueryChange({ caseSensitive: checked });
    },
    [onQueryChange],
  );

  // Handle whole word toggle
  const handleWholeWordChange = useCallback(
    (checked: boolean) => {
      onQueryChange({ wholeWord: checked });
    },
    [onQueryChange],
  );

  // Handle wrap toggle
  const handleWrapChange = useCallback(
    (checked: boolean) => {
      onQueryChange({ wrap: checked });
    },
    [onQueryChange],
  );

  // Handle form submit
  const handleSubmit = useCallback(
    (e?: React.FormEvent) => {
      e?.preventDefault();
      if (isValidPattern && !isSearching) {
        onSearch();
      }
    },
    [isValidPattern, isSearching, onSearch],
  );

  // Get placeholder text based on search type
  const getPlaceholder = (): string => {
    switch (query.type) {
      case "hex":
        return "00 FF A5 B3 or 00FFA5B3";
      case "text":
        return "Search text...";
      case "wildcard":
        return "?? 00 ?F FF";
      default:
        return "";
    }
  };

  return (
    // Enter runs the search through Modal's own `confirmOnEnter`, not through a
    // nested <form>. The form used to wrap this content, and pressing Enter in
    // the pattern field closed the dialog without searching while logging
    // "Form submission canceled because the form is not connected" — the modal
    // renders through a portal, so the implicit submit fired against a form the
    // browser no longer considered part of the document.
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      ariaLabel="Search"
      confirmOnEnter
      confirmDisabled={!isValidPattern || isSearching}
      onConfirm={handleSubmit}
    >
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Find in File</h2>
      </ModalHeader>

      <>
        <ModalContent>
          {/* Search Type Selection */}
          <div role="group" aria-labelledby={`${fieldId}-search-type`} className="mb-4">
            <span id={`${fieldId}-search-type`} className="block text-sm text-gray-400 mb-2">Search Type</span>
            <div className="flex gap-2">
              {searchTypes.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  aria-pressed={query.type === type.value}
                  onClick={() => handleTypeChange(type.value)}
                  className={`
                    flex-1 px-3 py-2 text-sm rounded border transition-colors
                    ${
                      query.type === type.value
                        ? "bg-retro-cyan/20 border-retro-cyan text-retro-cyan"
                        : "bg-retro-dark border-retro-grid/50 text-gray-400 hover:border-retro-grid hover:text-white"
                    }
                  `}
                  title={type.description}
                >
                  {type.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-400 mt-1">{searchTypes.find((t) => t.value === query.type)?.description}</p>
          </div>

          {/* Search Pattern Input */}
          <div className="mb-4">
            <label htmlFor={`${fieldId}-pattern`} className="block text-sm text-gray-400 mb-2">Pattern</label>
            <input
              id={`${fieldId}-pattern`}
              ref={inputRef}
              type="text"
              value={query.pattern}
              onChange={handlePatternChange}
              placeholder={getPlaceholder()}
              className={`
                w-full px-3 py-2 bg-retro-dark border rounded text-sm text-white font-mono
                placeholder-gray-400 focus:outline-none transition-colors
                ${
                  patternProblem
                    ? "border-red-500/50 focus:border-red-500"
                    : "border-retro-grid/50 focus:border-retro-cyan"
                }
              `}
            />
            {patternProblem && <p className="text-xs text-red-400 mt-1">{patternProblem}</p>}
            {history.length > 0 && (
              <div role="group" aria-label="Recent searches" className="mt-3">
                <div className="text-xs text-gray-400 mb-1">Recent searches</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {history.slice(0, HISTORY_SHOWN).map((made) => {
                    const kind = searchTypes.find((type) => type.value === made.type)?.label ?? made.type;
                    return (
                      <button
                        key={`${made.type}:${made.pattern}`}
                        type="button"
                        aria-label={`${kind} ${made.pattern}`}
                        // Chosen, not run: the box takes the search as it was made, and Search is still to press.
                        onClick={() => onQueryChange({ type: made.type, pattern: made.pattern, caseSensitive: made.caseSensitive, wholeWord: made.wholeWord })}
                        className="max-w-full truncate rounded border border-retro-grid/40 bg-retro-dark/40 px-2 py-0.5 text-xs text-gray-200 hover:border-retro-cyan/60 transition-colors"
                      >
                        <span className="mr-1 text-gray-400">{kind}</span>
                        <span className="font-mono">{made.pattern}</span>
                      </button>
                    );
                  })}
                  {onClearHistory && (
                    <button type="button" onClick={onClearHistory} className="text-xs text-gray-400 hover:text-white transition-colors">
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Text-specific options */}
          {query.type === "text" && (
            <div className="mb-4 flex gap-6">
              <div className="flex items-center gap-2">
                <ToggleSwitch id={`${fieldId}-case-sensitive`} checked={query.caseSensitive} onChange={handleCaseSensitiveChange} />
                <label htmlFor={`${fieldId}-case-sensitive`} className="text-sm text-gray-400">Case sensitive</label>
              </div>
              <div className="flex items-center gap-2">
                <ToggleSwitch id={`${fieldId}-whole-word`} checked={query.wholeWord} onChange={handleWholeWordChange} />
                <label htmlFor={`${fieldId}-whole-word`} className="text-sm text-gray-400">Whole word</label>
              </div>
            </div>
          )}

          {/* Wrap option */}
          <div className="mb-4 flex items-center gap-2">
            <ToggleSwitch id={`${fieldId}-wrap`} checked={query.wrap} onChange={handleWrapChange} />
            <label htmlFor={`${fieldId}-wrap`} className="text-sm text-gray-400">Wrap around</label>
          </div>

          {/* Search Results Summary */}
          {results && (
            <div className="p-3 bg-retro-dark/50 border border-retro-grid/30 rounded">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-400">
                  {results.matches.length === 0 ? (
                    <span className="text-amber-400">No matches found</span>
                  ) : (
                    <>
                      Found <span className="text-retro-cyan">{results.matches.length.toLocaleString()}</span>
                      {results.truncated && "+"} {pluralOf(results.matches.length, "match", "matches")}
                    </>
                  )}
                </span>
                {results.searchTime > 0 && (
                  <span className="text-xs text-gray-400">{results.searchTime.toFixed(1)}ms</span>
                )}
              </div>
            </div>
          )}
        </ModalContent>

        <ModalActions
          onCancel={onClose}
          onConfirm={handleSubmit}
          cancelLabel="Close"
          confirmLabel={isSearching ? "Searching..." : "Find All"}
          confirmDisabled={!isValidPattern || isSearching}
        />
      </>
    </Modal>
  );
}
