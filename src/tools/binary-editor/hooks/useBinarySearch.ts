/**
 * Binary Search Hook
 *
 * React hook for searching binary data with support for hex patterns,
 * ASCII text, and wildcard patterns.
 *
 * @module hooks/binary-editor/useBinarySearch
 */
"use client";

import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import type { SearchQuery, SearchResults, SearchMatch, SearchQueryType } from "@/tools/binary-editor/lib/types";
import { DEFAULT_SEARCH_QUERY } from "@/tools/binary-editor/lib/types";
import { searchHex } from "@/tools/binary-editor/lib/search/hexSearch";
import { patternProblem } from "@/tools/binary-editor/lib/search/patternProblem";
import { searchText } from "@/tools/binary-editor/lib/search/textSearch";
import { searchWildcard } from "@/tools/binary-editor/lib/search/wildcard";
import { createLogger } from "@/core/lib/log";
import type { ISettingsStorage } from "@/tools/binary-editor/lib/storage/interfaces";
import { settingsStorage } from "@/tools/binary-editor/lib/storage/settings";

const log = createLogger("binary-editor");

/**
 * Options for the useBinarySearch hook
 */
export interface UseBinarySearchOptions {
  /** Binary data to search in */
  data: Uint8Array;
  /** Maximum number of results to return (default: 10000) */
  maxResults?: number;
  /** Callback when search completes */
  onSearchComplete?: (results: SearchResults) => void;
  /** Callback when navigating to a match */
  onNavigateToMatch?: (match: SearchMatch, index: number) => void;
  /** Where the searches made are kept; the editor's settings unless given. */
  historyStorage?: Pick<ISettingsStorage, "getSearchHistory" | "addSearchHistory" | "clearSearchHistory">;
}

/**
 * Return type for useBinarySearch hook
 */
export interface UseBinarySearchResult {
  /** Current search query */
  query: SearchQuery;
  /** Search results */
  results: SearchResults | null;
  /** Whether a search is in progress */
  isSearching: boolean;
  /** Current match index (0-based, -1 if no matches) */
  currentIndex: number;
  /** Current match (or null if no matches) */
  currentMatch: SearchMatch | null;
  /** Total number of matches */
  matchCount: number;
  /** Whether the pattern is valid */
  isValidPattern: boolean;
  /** What is wrong with the pattern, in a sentence; null when nothing is, or nothing is typed. */
  patternProblem: string | null;

  /** Update the search query */
  setQuery: (query: Partial<SearchQuery>) => void;
  /** Set the search pattern */
  setPattern: (pattern: string) => void;
  /** Set the search type */
  setType: (type: SearchQueryType) => void;
  /** Toggle case sensitivity (for text search) */
  toggleCaseSensitive: () => void;
  /** Toggle whole word match (for text search) */
  toggleWholeWord: () => void;

  /** The searches made before, the latest first */
  history: SearchQuery[];
  /** Forget the searches made before */
  clearHistory: () => Promise<void>;

  /** Execute search with current query */
  search: () => void;
  /** Clear search results */
  clear: () => void;

  /** Navigate to next match */
  nextMatch: () => void;
  /** Navigate to previous match */
  previousMatch: () => void;
  /** Navigate to a specific match by index */
  goToMatch: (index: number) => void;

  /** Find next occurrence from a specific offset */
  findNext: (fromOffset: number) => SearchMatch | null;
  /** Find previous occurrence from a specific offset */
  findPrevious: (fromOffset: number) => SearchMatch | null;
}

/**
 * Hook for searching binary data
 *
 * Supports hex patterns, ASCII text, and wildcard patterns.
 *
 * @param options - Hook options
 * @returns Search state and actions
 *
 * @example
 * ```typescript
 * const search = useBinarySearch({
 *   data: binaryData,
 *   onNavigateToMatch: (match) => scrollToOffset(match.offset),
 * });
 *
 * // Set pattern and search
 * search.setPattern("00 FF");
 * search.search();
 *
 * // Navigate results
 * search.nextMatch();
 * search.previousMatch();
 * ```
 */
export function useBinarySearch(options: UseBinarySearchOptions): UseBinarySearchResult {
  const { data, maxResults = 10000, onSearchComplete, onNavigateToMatch, historyStorage = settingsStorage } = options;

  // The searches made before, here and on earlier visits: the dialog offers them again.
  const [history, setHistory] = useState<SearchQuery[]>([]);
  useEffect(() => {
    let superseded = false;
    historyStorage.getSearchHistory().then(
      (made) => {
        if (!superseded) setHistory(made);
      },
      (error: unknown) => log.warn("the search history could not be read:", error),
    );
    return () => {
      superseded = true;
    };
  }, [historyStorage]);

  /** Keep a search that was run. A convenience: one that cannot be kept must not get in the search's way. */
  const remember = useCallback(
    (made: SearchQuery) => {
      historyStorage
        .addSearchHistory(made)
        .then(() => historyStorage.getSearchHistory())
        .then(setHistory, (error: unknown) => log.warn("the search could not be added to the history:", error));
    },
    [historyStorage],
  );

  const clearHistory = useCallback(async () => {
    await historyStorage.clearSearchHistory();
    setHistory([]);
  }, [historyStorage]);

  // Search query state
  const [query, setQueryState] = useState<SearchQuery>(DEFAULT_SEARCH_QUERY);

  // What the last search found, with the bytes it searched. Results are
  // offsets into those bytes and stand only for them: when the data is another
  // array - another document, an edit, an undo - they are stale, and are not
  // shown. They were, and the grid highlighted the old document's matches in
  // the new one. The query is kept; searching again finds what is there now.
  const [found, setFound] = useState<{ results: SearchResults; data: Uint8Array } | null>(null);
  const results = found && found.data === data ? found.results : null;

  // Current match index, among those results.
  const [index, setCurrentIndex] = useState<number>(-1);
  const currentIndex = results ? index : -1;

  // Search in progress flag
  const [isSearching, setIsSearching] = useState(false);

  // Ref to track latest data for async operations
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  /**
   * Check if the current pattern is valid
   */
  const problem = useMemo(() => patternProblem(query.type, query.pattern), [query.pattern, query.type]);
  // Nothing typed is not a problem to report, and not a pattern to search for either.
  const isValidPattern = query.pattern !== "" && problem === null;

  /**
   * Update query
   */
  const setQuery = useCallback((updates: Partial<SearchQuery>) => {
    setQueryState((prev) => ({ ...prev, ...updates }));
  }, []);

  /**
   * Set pattern
   */
  const setPattern = useCallback((pattern: string) => {
    setQueryState((prev) => ({ ...prev, pattern }));
  }, []);

  /**
   * Set search type
   */
  const setType = useCallback((type: SearchQueryType) => {
    setQueryState((prev) => ({ ...prev, type }));
  }, []);

  /**
   * Toggle case sensitivity
   */
  const toggleCaseSensitive = useCallback(() => {
    setQueryState((prev) => ({ ...prev, caseSensitive: !prev.caseSensitive }));
  }, []);

  /**
   * Toggle whole word match
   */
  const toggleWholeWord = useCallback(() => {
    setQueryState((prev) => ({ ...prev, wholeWord: !prev.wholeWord }));
  }, []);

  /**
   * Execute search
   */
  const search = useCallback(() => {
    if (!isValidPattern || !query.pattern) {
      setFound(null);
      setCurrentIndex(-1);
      return;
    }

    setIsSearching(true);
    remember(query);

    // Use setTimeout to allow UI to update
    setTimeout(() => {
      const searched = dataRef.current;
      const startTime = performance.now();
      let matches: SearchMatch[] = [];
      let searchTime = 0;
      // One more than is kept: finding it is how the search knows there were
      // more, which a count equal to the limit does not say.
      const limit = maxResults + 1;

      try {
        switch (query.type) {
          case "hex": {
            const result = searchHex(searched, query.pattern, { maxResults: limit });
            matches = result.matches;
            searchTime = result.searchTime;
            break;
          }
          case "text": {
            const result = searchText(searched, query.pattern, {
              caseSensitive: query.caseSensitive,
              wholeWord: query.wholeWord,
              maxResults: limit,
            });
            matches = result.matches;
            searchTime = result.searchTime;
            break;
          }
          case "wildcard": {
            const result = searchWildcard(searched, query.pattern, { maxResults: limit });
            matches = result.matches;
            searchTime = result.searchTime;
            break;
          }
        }
      } catch (error) {
        // The search ends with no results. Said in the console, so a searcher
        // that is broken does not read as a pattern that is not there.
        log.error(`the ${query.type} search failed:`, error);
        matches = [];
        searchTime = performance.now() - startTime;
      }

      const truncated = matches.length > maxResults;
      if (truncated) matches = matches.slice(0, maxResults);

      const newResults: SearchResults = {
        query,
        matches,
        currentIndex: matches.length > 0 ? 0 : -1,
        searchTime,
        truncated,
      };

      setFound({ results: newResults, data: searched });
      setCurrentIndex(matches.length > 0 ? 0 : -1);
      setIsSearching(false);

      onSearchComplete?.(newResults);

      // Navigate to first match if found
      if (matches.length > 0) {
        onNavigateToMatch?.(matches[0], 0);
      }
    }, 0);
  }, [isValidPattern, query, maxResults, onSearchComplete, onNavigateToMatch, remember]);

  /**
   * Clear search results
   */
  const clear = useCallback(() => {
    setFound(null);
    setCurrentIndex(-1);
    setQueryState(DEFAULT_SEARCH_QUERY);
  }, []);

  /**
   * Navigate to next match
   */
  const nextMatch = useCallback(() => {
    if (!results || results.matches.length === 0) {
      return;
    }

    let newIndex = currentIndex + 1;
    if (newIndex >= results.matches.length) {
      // Wrap around if wrap is enabled
      if (query.wrap) {
        newIndex = 0;
      } else {
        return;
      }
    }

    setCurrentIndex(newIndex);
    onNavigateToMatch?.(results.matches[newIndex], newIndex);
  }, [results, currentIndex, query.wrap, onNavigateToMatch]);

  /**
   * Navigate to previous match
   */
  const previousMatch = useCallback(() => {
    if (!results || results.matches.length === 0) {
      return;
    }

    let newIndex = currentIndex - 1;
    if (newIndex < 0) {
      // Wrap around if wrap is enabled
      if (query.wrap) {
        newIndex = results.matches.length - 1;
      } else {
        return;
      }
    }

    setCurrentIndex(newIndex);
    onNavigateToMatch?.(results.matches[newIndex], newIndex);
  }, [results, currentIndex, query.wrap, onNavigateToMatch]);

  /**
   * Navigate to specific match
   */
  const goToMatch = useCallback(
    (index: number) => {
      if (!results || index < 0 || index >= results.matches.length) {
        return;
      }

      setCurrentIndex(index);
      onNavigateToMatch?.(results.matches[index], index);
    },
    [results, onNavigateToMatch],
  );

  /**
   * Find next match from offset (doesn't update state)
   */
  const findNext = useCallback(
    (fromOffset: number): SearchMatch | null => {
      if (!isValidPattern || !query.pattern) {
        return null;
      }

      switch (query.type) {
        case "hex": {
          const result = searchHex(dataRef.current, query.pattern, {
            startOffset: fromOffset,
            maxResults: 1,
            direction: "forward",
            wrap: query.wrap,
          });
          return result.matches[0] || null;
        }
        case "text": {
          const result = searchText(dataRef.current, query.pattern, {
            caseSensitive: query.caseSensitive,
            wholeWord: query.wholeWord,
            startOffset: fromOffset,
            maxResults: 1,
            direction: "forward",
            wrap: query.wrap,
          });
          return result.matches[0] || null;
        }
        case "wildcard": {
          const result = searchWildcard(dataRef.current, query.pattern, {
            startOffset: fromOffset,
            maxResults: 1,
            direction: "forward",
            wrap: query.wrap,
          });
          return result.matches[0] || null;
        }
        default:
          return null;
      }
    },
    [isValidPattern, query],
  );

  /**
   * Find previous match from offset (doesn't update state)
   */
  const findPrevious = useCallback(
    (fromOffset: number): SearchMatch | null => {
      if (!isValidPattern || !query.pattern) {
        return null;
      }

      switch (query.type) {
        case "hex": {
          const result = searchHex(dataRef.current, query.pattern, {
            startOffset: fromOffset,
            maxResults: 1,
            direction: "backward",
            wrap: query.wrap,
          });
          return result.matches[0] || null;
        }
        case "text": {
          const result = searchText(dataRef.current, query.pattern, {
            caseSensitive: query.caseSensitive,
            wholeWord: query.wholeWord,
            startOffset: fromOffset,
            maxResults: 1,
            direction: "backward",
            wrap: query.wrap,
          });
          return result.matches[0] || null;
        }
        case "wildcard": {
          const result = searchWildcard(dataRef.current, query.pattern, {
            startOffset: fromOffset,
            maxResults: 1,
            direction: "backward",
            wrap: query.wrap,
          });
          return result.matches[0] || null;
        }
        default:
          return null;
      }
    },
    [isValidPattern, query],
  );

  // Derived values
  const currentMatch = useMemo(() => {
    if (!results || currentIndex < 0 || currentIndex >= results.matches.length) {
      return null;
    }
    return results.matches[currentIndex];
  }, [results, currentIndex]);

  const matchCount = results?.matches.length ?? 0;

  return {
    query,
    results,
    isSearching,
    currentIndex,
    currentMatch,
    matchCount,
    isValidPattern,
    patternProblem: problem,

    setQuery,
    setPattern,
    setType,
    toggleCaseSensitive,
    toggleWholeWord,

    history,
    clearHistory,

    search,
    clear,

    nextMatch,
    previousMatch,
    goToMatch,

    findNext,
    findPrevious,
  };
}
