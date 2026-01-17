/**
 * Shared Pagination Utilities
 *
 * Common pagination types and functions used across tools.
 *
 * @module lib/pagination
 */

/**
 * Available page size options
 * "all" means show all items without pagination
 */
export const PAGE_SIZE_OPTIONS = [20, 50, 100, "all"] as const;
export type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];

/**
 * Default page size
 */
export const DEFAULT_PAGE_SIZE: PageSize = 20;

/**
 * Pagination state
 */
export interface PaginationState {
  currentPage: number;
  pageSize: PageSize;
}

/**
 * Pagination result with metadata
 */
export interface PaginatedResult<T> {
  items: T[];
  totalItems: number;
  totalPages: number;
  currentPage: number;
  pageSize: PageSize;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

/**
 * Apply pagination to an array of items
 *
 * @param items - Array of items to paginate
 * @param currentPage - Current page number (1-indexed)
 * @param pageSize - Number of items per page, or "all" for no pagination
 * @returns Paginated result with items and metadata
 */
export function paginateItems<T>(items: T[], currentPage: number, pageSize: PageSize): PaginatedResult<T> {
  const totalItems = items.length;

  // "all" means show all items without pagination
  if (pageSize === "all") {
    return {
      items,
      totalItems,
      totalPages: 1,
      currentPage: 1,
      pageSize,
      hasNextPage: false,
      hasPreviousPage: false,
    };
  }

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  // Ensure current page is within valid range
  const validatedPage = Math.max(1, Math.min(currentPage, totalPages));
  const startIndex = (validatedPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;

  return {
    items: items.slice(startIndex, endIndex),
    totalItems,
    totalPages,
    currentPage: validatedPage,
    pageSize,
    hasNextPage: validatedPage < totalPages,
    hasPreviousPage: validatedPage > 1,
  };
}

/**
 * Validate and parse page size from storage
 *
 * @param value - String value from storage (or null)
 * @returns Valid PageSize value
 */
export function parsePageSize(value: string | null): PageSize {
  if (!value) return DEFAULT_PAGE_SIZE;
  if (value === "all") return "all";
  const parsed = parseInt(value, 10);
  if (PAGE_SIZE_OPTIONS.includes(parsed as PageSize)) {
    return parsed as PageSize;
  }
  return DEFAULT_PAGE_SIZE;
}
