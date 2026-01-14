/**
 * Search Results Panel
 *
 * Panel displaying search results with navigation controls.
 * Shows list of matches and allows jumping to specific matches.
 *
 * @module components/binary-editor/panels/SearchResultsPanel
 */
"use client";

import { useCallback, useRef, useEffect } from "react";
import type { SearchResults, SearchMatch } from "@/lib/binary-editor/types";
import { formatOffsetHex } from "@/lib/binary-editor/utils/conversion";

/**
 * Props for SearchResultsPanel
 */
export interface SearchResultsPanelProps {
  /** Search results */
  results: SearchResults | null;
  /** Current match index (0-based) */
  currentIndex: number;
  /** Callback when navigating to next match */
  onNext: () => void;
  /** Callback when navigating to previous match */
  onPrevious: () => void;
  /** Callback when clicking a specific match */
  onGoToMatch: (index: number) => void;
  /** Callback to close/clear the panel */
  onClose: () => void;
  /** Whether to use hex or decimal offsets */
  offsetBase?: "hex" | "decimal";
  /** Whether the panel is compact (inline) or full (sidebar) */
  variant?: "inline" | "sidebar";
}

/**
 * SearchResultsPanel Component
 *
 * Displays search results with navigation controls.
 */
export function SearchResultsPanel({
  results,
  currentIndex,
  onNext,
  onPrevious,
  onGoToMatch,
  onClose,
  offsetBase = "hex",
  variant = "inline",
}: SearchResultsPanelProps) {
  const listRef = useRef<HTMLDivElement>(null);

  // Scroll current match into view
  useEffect(() => {
    if (listRef.current && currentIndex >= 0 && variant === "sidebar") {
      const item = listRef.current.querySelector(`[data-index="${currentIndex}"]`);
      if (item) {
        item.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
  }, [currentIndex, variant]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        onNext();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        onPrevious();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    },
    [onNext, onPrevious, onClose]
  );

  if (!results) {
    return null;
  }

  const { matches, query, searchTime } = results;
  const hasMatches = matches.length > 0;

  // Format match offset for display
  const formatMatchOffset = (match: SearchMatch): string => {
    if (offsetBase === "hex") {
      return formatOffsetHex(match.offset);
    }
    return match.offset.toString();
  };

  // Inline variant (compact bar)
  if (variant === "inline") {
    return (
      <div
        className="flex items-center gap-2 px-3 py-2 bg-retro-navy border-b border-retro-grid/30"
        onKeyDown={handleKeyDown}
        tabIndex={0}
      >
        {/* Result count */}
        <span className="text-sm text-gray-400">
          {!hasMatches ? (
            <span className="text-amber-400">No results</span>
          ) : (
            <>
              <span className="text-retro-cyan">{currentIndex + 1}</span>
              <span className="text-gray-500"> / </span>
              <span>{matches.length.toLocaleString()}</span>
              {matches.length === 10000 && <span className="text-gray-500">+</span>}
            </>
          )}
        </span>

        {/* Pattern display */}
        <span className="text-xs text-gray-500 font-mono truncate max-w-32" title={query.pattern}>
          &quot;{query.pattern}&quot;
        </span>

        {/* Navigation buttons */}
        {hasMatches && (
          <div className="flex gap-1 ml-auto">
            <button
              onClick={onPrevious}
              className="p-1 text-gray-400 hover:text-white transition-colors"
              title="Previous match (↑)"
              aria-label="Previous match"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
              </svg>
            </button>
            <button
              onClick={onNext}
              className="p-1 text-gray-400 hover:text-white transition-colors"
              title="Next match (↓)"
              aria-label="Next match"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        )}

        {/* Close button */}
        <button
          onClick={onClose}
          className="p-1 text-gray-400 hover:text-white transition-colors ml-2"
          title="Close search"
          aria-label="Close search results"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    );
  }

  // Sidebar variant (full panel with list)
  return (
    <div className="flex flex-col h-full bg-retro-navy border-l border-retro-grid/30">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-retro-grid/30">
        <h3 className="text-sm font-medium text-white">Search Results</h3>
        <button
          onClick={onClose}
          className="p-1 text-gray-400 hover:text-white transition-colors"
          title="Close"
          aria-label="Close search results"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Summary */}
      <div className="px-3 py-2 border-b border-retro-grid/30 bg-retro-dark/30">
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-400 font-mono truncate" title={query.pattern}>
            &quot;{query.pattern}&quot;
          </span>
          <span className="text-xs text-gray-500 ml-2 flex-shrink-0">
            {searchTime.toFixed(1)}ms
          </span>
        </div>
        <div className="text-xs text-gray-400 mt-1">
          {!hasMatches ? (
            <span className="text-amber-400">No matches found</span>
          ) : (
            <>
              <span className="text-retro-cyan">{matches.length.toLocaleString()}</span>
              {matches.length === 10000 && "+"} matches
            </>
          )}
        </div>
      </div>

      {/* Navigation bar */}
      {hasMatches && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-retro-grid/30">
          <button
            onClick={onPrevious}
            className="px-2 py-1 text-xs text-gray-400 hover:text-white border border-retro-grid/50 rounded hover:border-retro-grid transition-colors"
          >
            ← Prev
          </button>
          <span className="flex-1 text-center text-sm text-gray-400">
            <span className="text-retro-cyan">{currentIndex + 1}</span>
            <span className="text-gray-500"> / </span>
            <span>{matches.length}</span>
          </span>
          <button
            onClick={onNext}
            className="px-2 py-1 text-xs text-gray-400 hover:text-white border border-retro-grid/50 rounded hover:border-retro-grid transition-colors"
          >
            Next →
          </button>
        </div>
      )}

      {/* Match list */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto"
        onKeyDown={handleKeyDown}
        tabIndex={0}
      >
        {matches.length === 0 ? (
          <div className="p-4 text-center text-gray-500 text-sm">No matches found</div>
        ) : (
          <ul className="divide-y divide-retro-grid/20">
            {matches.map((match, index) => (
              <li
                key={`${match.offset}-${index}`}
                data-index={index}
                className={`
                  px-3 py-2 cursor-pointer transition-colors
                  ${
                    index === currentIndex
                      ? "bg-retro-cyan/20 text-retro-cyan"
                      : "text-gray-400 hover:bg-retro-dark/50 hover:text-white"
                  }
                `}
                onClick={() => onGoToMatch(index)}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm">{formatMatchOffset(match)}</span>
                  <span className="text-xs text-gray-500">{match.length} bytes</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default SearchResultsPanel;
