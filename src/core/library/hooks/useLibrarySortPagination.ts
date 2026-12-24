/**
 * useLibrarySortPagination Hook
 *
 * Manages sort and pagination state with localStorage persistence.
 * Provides a consistent pattern for library pages to handle:
 * - Sort field and direction with persistence
 * - Page size and current page with persistence
 * - Automatic page reset when filters change
 *
 * @module core/library/hooks/useLibrarySortPagination
 */

import { useState, useCallback, useMemo } from "react";
import type { SortDirection, PageSize } from "@/core/library/lib/types";
import { parsePageSize, DEFAULT_PAGE_SIZE } from "@/core/lib/pagination/paginationUtils";

/**
 * Load a value from storage, returning null if unavailable
 */
function loadFromStorage(storage: Storage | null, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export interface UseLibrarySortPaginationOptions<TSortField extends string> {
  /** Default sort field */
  defaultSortField: TSortField;

  /**
   * Every field the library can be sorted by. A stored field that is not one
   * of them, left by an earlier version, is passed over for the default.
   * Without the list the stored field is taken as it is.
   */
  sortFields?: readonly TSortField[];

  /** Default sort direction */
  defaultSortDirection?: SortDirection;

  /** Default page size */
  defaultPageSize?: PageSize;

  /** localStorage keys for persistence */
  storageKeys: {
    sortField: string;
    sortDirection: string;
    pageSize: string;
  };

  /** Optional storage implementation for testing */
  storage?: Storage;

  /**
   * What narrows the list: the page's filter state. When it is another value
   * than at the last render, the list is a different one and starts at its
   * first page. Sorting does the same without being asked.
   */
  resetOn?: unknown;
}

export interface UseLibrarySortPaginationResult<TSortField extends string> {
  // Sort state
  sortField: TSortField;
  sortDirection: SortDirection;
  setSortField: (field: TSortField) => void;
  toggleSortDirection: () => void;
  setSortDirection: (direction: SortDirection) => void;

  // Pagination state
  currentPage: number;
  pageSize: PageSize;
  setCurrentPage: (page: number) => void;
  setPageSize: (size: PageSize) => void;

  // Utilities
  resetToFirstPage: () => void;
}

/**
 * Hook for managing sort and pagination state with localStorage persistence
 *
 * @param options - Configuration options
 * @returns Sort and pagination state with handlers
 *
 * @example
 * ```tsx
 * const sortPagination = useLibrarySortPagination({
 *   defaultSortField: "name" as SortField,
 *   storageKeys: {
 *     sortField: "myapp-sort-field",
 *     sortDirection: "myapp-sort-direction",
 *     pageSize: "myapp-page-size",
 *   },
 *   resetOn: filterState,
 * });
 *
 * // Use in filters component
 * <LibraryFilters
 *   sortField={sortPagination.sortField}
 *   sortDirection={sortPagination.sortDirection}
 *   onSortFieldChange={sortPagination.setSortField}
 *   onSortDirectionToggle={sortPagination.toggleSortDirection}
 *   pageSize={sortPagination.pageSize}
 *   onPageSizeChange={sortPagination.setPageSize}
 *   currentPage={sortPagination.currentPage}
 *   onPageChange={sortPagination.setCurrentPage}
 * />
 *
 * ```
 *
 * A list in a new order, with another page size, or narrowed by other filters
 * is a different list, and starts at its first page: the setters see to the
 * first two, and `resetOn` (the page's filter state) to the third.
 */
export function useLibrarySortPagination<TSortField extends string>(
  options: UseLibrarySortPaginationOptions<TSortField>,
): UseLibrarySortPaginationResult<TSortField> {
  const {
    defaultSortField,
    sortFields,
    defaultSortDirection = "asc",
    defaultPageSize = DEFAULT_PAGE_SIZE,
    storageKeys,
    storage,
    resetOn,
  } = options;

  // Get storage implementation (allows injection for testing)
  const getStorage = useCallback((): Storage | null => {
    if (storage) return storage;
    try {
      return typeof window !== "undefined" ? localStorage : null;
    } catch {
      return null;
    }
  }, [storage]);

  // Get initial storage for lazy initialization
  const initialStorage = useMemo(() => getStorage(), [getStorage]);

  // Sort state with lazy initialization from storage
  const [sortField, setSortFieldState] = useState<TSortField>(() => {
    const stored = loadFromStorage(initialStorage, storageKeys.sortField);
    const known = sortFields ? (sortFields as readonly string[]).includes(stored ?? "") : Boolean(stored);
    return known ? (stored as TSortField) : defaultSortField;
  });

  const [sortDirection, setSortDirectionState] = useState<SortDirection>(() => {
    const stored = loadFromStorage(initialStorage, storageKeys.sortDirection);
    return stored === "asc" || stored === "desc" ? stored : defaultSortDirection;
  });

  // Pagination state with lazy initialization from storage
  const [currentPage, setCurrentPage] = useState(1);

  const [pageSize, setPageSizeState] = useState<PageSize>(() => {
    const stored = loadFromStorage(initialStorage, storageKeys.pageSize);
    return stored ? parsePageSize(stored) : defaultPageSize;
  });

  // New filters: back to the first page, in the render that first sees them. (From an
  // effect, the narrowed list was drawn once at the old page and then again.)
  const [seenResetOn, setSeenResetOn] = useState(resetOn);
  if (!Object.is(seenResetOn, resetOn)) {
    setSeenResetOn(resetOn);
    setCurrentPage(1);
  }

  // Sort field setter with persistence
  const setSortField = useCallback(
    (field: TSortField) => {
      setSortFieldState(field);
      setCurrentPage(1); // A list in a new order starts at its first page
      const store = getStorage();
      if (store) {
        try {
          store.setItem(storageKeys.sortField, field);
        } catch {
          // Storage might not be available
        }
      }
    },
    [getStorage, storageKeys.sortField],
  );

  // Sort direction setter with persistence
  const setSortDirection = useCallback(
    (direction: SortDirection) => {
      setSortDirectionState(direction);
      setCurrentPage(1);
      const store = getStorage();
      if (store) {
        try {
          store.setItem(storageKeys.sortDirection, direction);
        } catch {
          // Storage might not be available
        }
      }
    },
    [getStorage, storageKeys.sortDirection],
  );

  // Toggle sort direction
  const toggleSortDirection = useCallback(() => {
    setCurrentPage(1);
    setSortDirectionState((prev) => {
      const newDirection = prev === "asc" ? "desc" : "asc";
      const store = getStorage();
      if (store) {
        try {
          store.setItem(storageKeys.sortDirection, newDirection);
        } catch {
          // Storage might not be available
        }
      }
      return newDirection;
    });
  }, [getStorage, storageKeys.sortDirection]);

  // Page size setter with persistence
  const setPageSize = useCallback(
    (size: PageSize) => {
      setPageSizeState(size);
      setCurrentPage(1); // Reset to first page when page size changes
      const store = getStorage();
      if (store) {
        try {
          store.setItem(storageKeys.pageSize, String(size));
        } catch {
          // Storage might not be available
        }
      }
    },
    [getStorage, storageKeys.pageSize],
  );

  // Reset to first page utility
  const resetToFirstPage = useCallback(() => {
    setCurrentPage(1);
  }, []);

  return {
    // Sort state
    sortField,
    sortDirection,
    setSortField,
    toggleSortDirection,
    setSortDirection,

    // Pagination state
    currentPage,
    pageSize,
    setCurrentPage,
    setPageSize,

    // Utilities
    resetToFirstPage,
  };
}
