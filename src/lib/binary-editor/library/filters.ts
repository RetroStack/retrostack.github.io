/**
 * Binary ROM Editor - Library Filter Logic
 *
 * Pure functions for filtering and sorting binary documents.
 * These functions have no dependencies on React or browser APIs,
 * making them easy to unit test.
 */

import type { SerializedBinaryDocument, DocumentOrigin } from "../types";

/**
 * Sort field options for binary documents
 */
export type SortField =
  | "name"
  | "fileName"
  | "fileSize"
  | "updatedAt"
  | "createdAt";

/**
 * Sort direction
 */
export type SortDirection = "asc" | "desc";

/**
 * isPinned filter option values
 */
export type IsPinnedFilterValue = "pinned" | "not-pinned";

/**
 * File size range for filtering
 */
export type FileSizeRange =
  | "0-1kb"
  | "1-4kb"
  | "4-8kb"
  | "8-16kb"
  | "16kb-1mb"
  | "1mb+";

/**
 * Date range quick filters
 */
export type DateRangeFilter =
  | "today"
  | "this-week"
  | "this-month"
  | "older";

/**
 * Library filter state
 */
export interface LibraryFilterState {
  searchQuery: string;
  fileSizeFilters: FileSizeRange[];
  originFilters: DocumentOrigin[];
  tagFilters: string[];
  isPinnedFilters: IsPinnedFilterValue[];
  sourceFilters: string[];
  dateRangeFilters: DateRangeFilter[];
  manufacturerFilters: string[];
  systemFilters: string[];
  chipFilters: string[];
  localeFilters: string[];
}

/**
 * Create an empty filter state
 */
export function createEmptyFilterState(): LibraryFilterState {
  return {
    searchQuery: "",
    fileSizeFilters: [],
    originFilters: [],
    tagFilters: [],
    isPinnedFilters: [],
    sourceFilters: [],
    dateRangeFilters: [],
    manufacturerFilters: [],
    systemFilters: [],
    chipFilters: [],
    localeFilters: [],
  };
}

/**
 * Check if any filters are active
 */
export function hasActiveFilters(filters: LibraryFilterState): boolean {
  return (
    filters.searchQuery.length > 0 ||
    filters.fileSizeFilters.length > 0 ||
    filters.originFilters.length > 0 ||
    filters.tagFilters.length > 0 ||
    filters.isPinnedFilters.length > 0 ||
    filters.sourceFilters.length > 0 ||
    filters.dateRangeFilters.length > 0 ||
    filters.manufacturerFilters.length > 0 ||
    filters.systemFilters.length > 0 ||
    filters.chipFilters.length > 0 ||
    filters.localeFilters.length > 0
  );
}

/**
 * Check if any dropdown filters are active (excludes search query)
 */
export function hasActiveDropdownFilters(filters: LibraryFilterState): boolean {
  return (
    filters.fileSizeFilters.length > 0 ||
    filters.originFilters.length > 0 ||
    filters.tagFilters.length > 0 ||
    filters.isPinnedFilters.length > 0 ||
    filters.sourceFilters.length > 0 ||
    filters.dateRangeFilters.length > 0 ||
    filters.manufacturerFilters.length > 0 ||
    filters.systemFilters.length > 0 ||
    filters.chipFilters.length > 0 ||
    filters.localeFilters.length > 0
  );
}

/**
 * Count the number of active dropdown filter categories
 */
export function countActiveDropdownFilters(filters: LibraryFilterState): number {
  let count = 0;
  if (filters.fileSizeFilters.length > 0) count++;
  if (filters.originFilters.length > 0) count++;
  if (filters.tagFilters.length > 0) count++;
  if (filters.isPinnedFilters.length > 0) count++;
  if (filters.sourceFilters.length > 0) count++;
  if (filters.dateRangeFilters.length > 0) count++;
  if (filters.manufacturerFilters.length > 0) count++;
  if (filters.systemFilters.length > 0) count++;
  if (filters.chipFilters.length > 0) count++;
  if (filters.localeFilters.length > 0) count++;
  return count;
}

/**
 * Get file size range label
 */
export function getFileSizeRangeLabel(range: FileSizeRange): string {
  switch (range) {
    case "0-1kb":
      return "0 - 1 KB";
    case "1-4kb":
      return "1 - 4 KB";
    case "4-8kb":
      return "4 - 8 KB";
    case "8-16kb":
      return "8 - 16 KB";
    case "16kb-1mb":
      return "16 KB - 1 MB";
    case "1mb+":
      return "1 MB+";
  }
}

/**
 * Check if a file size falls within a range
 */
export function fileSizeInRange(size: number, range: FileSizeRange): boolean {
  const kb = 1024;
  const mb = kb * 1024;

  switch (range) {
    case "0-1kb":
      return size >= 0 && size < kb;
    case "1-4kb":
      return size >= kb && size < 4 * kb;
    case "4-8kb":
      return size >= 4 * kb && size < 8 * kb;
    case "8-16kb":
      return size >= 8 * kb && size < 16 * kb;
    case "16kb-1mb":
      return size >= 16 * kb && size < mb;
    case "1mb+":
      return size >= mb;
    default:
      return false;
  }
}

/**
 * Check if a document matches the search query
 * Searches across name, fileName, description, and tags
 */
export function matchesSearchQuery(doc: SerializedBinaryDocument, query: string): boolean {
  if (!query.trim()) return true;

  const lowerQuery = query.toLowerCase();
  const tagsMatch = (doc.metadata.tags ?? []).some((tag) =>
    tag.toLowerCase().includes(lowerQuery)
  );

  return (
    doc.metadata.name.toLowerCase().includes(lowerQuery) ||
    doc.metadata.fileName.toLowerCase().includes(lowerQuery) ||
    (doc.metadata.description?.toLowerCase().includes(lowerQuery) ?? false) ||
    tagsMatch
  );
}

/**
 * Check if a document matches the file size filters
 */
export function matchesFileSizeFilters(
  doc: SerializedBinaryDocument,
  fileSizeFilters: FileSizeRange[]
): boolean {
  if (fileSizeFilters.length === 0) return true;
  return fileSizeFilters.some((range) => fileSizeInRange(doc.metadata.fileSize, range));
}

/**
 * Check if a document matches the origin filter
 */
export function matchesOriginFilter(
  doc: SerializedBinaryDocument,
  originFilters: DocumentOrigin[]
): boolean {
  if (originFilters.length === 0) return true;
  return originFilters.includes(doc.metadata.origin);
}

/**
 * Check if a document matches the tag filter
 * Uses OR logic - matches if ANY selected tag is present
 */
export function matchesTagFilter(
  doc: SerializedBinaryDocument,
  tagFilters: string[]
): boolean {
  if (tagFilters.length === 0) return true;
  const docTags = doc.metadata.tags ?? [];
  return tagFilters.some((tag) => docTags.includes(tag));
}

/**
 * Check if a document matches the isPinned filters
 */
export function matchesIsPinnedFilter(
  doc: SerializedBinaryDocument,
  isPinnedFilters: IsPinnedFilterValue[]
): boolean {
  if (isPinnedFilters.length === 0) return true;
  const isPinned = doc.metadata.isPinned ?? false;
  return isPinnedFilters.some((filter) => {
    if (filter === "pinned") return isPinned === true;
    if (filter === "not-pinned") return isPinned === false;
    return false;
  });
}

/**
 * Check if a document matches the source filter
 */
export function matchesSourceFilter(
  doc: SerializedBinaryDocument,
  sourceFilters: string[]
): boolean {
  if (sourceFilters.length === 0) return true;
  const source = doc.metadata.source ?? "yourself";
  return sourceFilters.includes(source);
}

/**
 * Check if a document matches the manufacturer filter
 */
export function matchesManufacturerFilter(
  doc: SerializedBinaryDocument,
  manufacturerFilters: string[]
): boolean {
  if (manufacturerFilters.length === 0) return true;
  const manufacturer = doc.metadata.manufacturer;
  if (!manufacturer) return false;
  return manufacturerFilters.includes(manufacturer);
}

/**
 * Check if a document matches the system filter
 */
export function matchesSystemFilter(
  doc: SerializedBinaryDocument,
  systemFilters: string[]
): boolean {
  if (systemFilters.length === 0) return true;
  const system = doc.metadata.system;
  if (!system) return false;
  return systemFilters.includes(system);
}

/**
 * Check if a document matches the chip filter
 */
export function matchesChipFilter(
  doc: SerializedBinaryDocument,
  chipFilters: string[]
): boolean {
  if (chipFilters.length === 0) return true;
  const chip = doc.metadata.chip;
  if (!chip) return false;
  return chipFilters.includes(chip);
}

/**
 * Check if a document matches the locale filter
 */
export function matchesLocaleFilter(
  doc: SerializedBinaryDocument,
  localeFilters: string[]
): boolean {
  if (localeFilters.length === 0) return true;
  const locale = doc.metadata.locale;
  if (!locale) return false;
  return localeFilters.includes(locale);
}

/**
 * Get start of today (midnight)
 */
function getStartOfToday(): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.getTime();
}

/**
 * Get start of current week (Monday)
 */
function getStartOfWeek(): number {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  now.setDate(diff);
  now.setHours(0, 0, 0, 0);
  return now.getTime();
}

/**
 * Get start of current month
 */
function getStartOfMonth(): number {
  const now = new Date();
  now.setDate(1);
  now.setHours(0, 0, 0, 0);
  return now.getTime();
}

/**
 * Check if a document matches the date range filter
 */
export function matchesDateRangeFilter(
  doc: SerializedBinaryDocument,
  dateRangeFilters: DateRangeFilter[]
): boolean {
  if (dateRangeFilters.length === 0) return true;

  const updatedAt = doc.metadata.updatedAt;
  const startOfToday = getStartOfToday();
  const startOfWeek = getStartOfWeek();
  const startOfMonth = getStartOfMonth();

  return dateRangeFilters.some((filter) => {
    switch (filter) {
      case "today":
        return updatedAt >= startOfToday;
      case "this-week":
        return updatedAt >= startOfWeek;
      case "this-month":
        return updatedAt >= startOfMonth;
      case "older":
        return updatedAt < startOfMonth;
      default:
        return false;
    }
  });
}

/**
 * Check if a document matches all filters
 */
export function matchesAllFilters(
  doc: SerializedBinaryDocument,
  filters: LibraryFilterState
): boolean {
  return (
    matchesSearchQuery(doc, filters.searchQuery) &&
    matchesFileSizeFilters(doc, filters.fileSizeFilters) &&
    matchesOriginFilter(doc, filters.originFilters) &&
    matchesTagFilter(doc, filters.tagFilters) &&
    matchesIsPinnedFilter(doc, filters.isPinnedFilters) &&
    matchesSourceFilter(doc, filters.sourceFilters) &&
    matchesDateRangeFilter(doc, filters.dateRangeFilters) &&
    matchesManufacturerFilter(doc, filters.manufacturerFilters) &&
    matchesSystemFilter(doc, filters.systemFilters) &&
    matchesChipFilter(doc, filters.chipFilters) &&
    matchesLocaleFilter(doc, filters.localeFilters)
  );
}

/**
 * Filter documents based on filter state
 */
export function filterDocuments(
  docs: SerializedBinaryDocument[],
  filters: LibraryFilterState
): SerializedBinaryDocument[] {
  return docs.filter((doc) => matchesAllFilters(doc, filters));
}

/**
 * Compare two documents by the specified field
 */
export function compareByField(
  a: SerializedBinaryDocument,
  b: SerializedBinaryDocument,
  field: SortField
): number {
  switch (field) {
    case "name":
      return a.metadata.name.localeCompare(b.metadata.name);
    case "fileName":
      return a.metadata.fileName.localeCompare(b.metadata.fileName);
    case "fileSize":
      return a.metadata.fileSize - b.metadata.fileSize;
    case "updatedAt":
      return a.metadata.updatedAt - b.metadata.updatedAt;
    case "createdAt":
      return a.metadata.createdAt - b.metadata.createdAt;
    default:
      return 0;
  }
}

/**
 * Sort documents by field and direction
 * Pinned items always come first, then sorted by the specified field
 */
export function sortDocuments(
  docs: SerializedBinaryDocument[],
  field: SortField,
  direction: SortDirection
): SerializedBinaryDocument[] {
  return [...docs].sort((a, b) => {
    // Pinned items always come first
    const aPinned = a.metadata.isPinned ? 1 : 0;
    const bPinned = b.metadata.isPinned ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;

    // Apply selected sort
    const comparison = compareByField(a, b, field);
    return direction === "asc" ? comparison : -comparison;
  });
}

/**
 * Filter and sort documents in one operation
 */
export function filterAndSortDocuments(
  docs: SerializedBinaryDocument[],
  filters: LibraryFilterState,
  sortField: SortField,
  sortDirection: SortDirection
): SerializedBinaryDocument[] {
  const filtered = filterDocuments(docs, filters);
  return sortDocuments(filtered, sortField, sortDirection);
}

// ============================================================================
// Available values extraction
// ============================================================================

/**
 * Get unique tags from documents
 */
export function getAvailableTags(docs: SerializedBinaryDocument[]): string[] {
  const tags = new Set<string>();
  for (const doc of docs) {
    for (const tag of doc.metadata.tags ?? []) {
      tags.add(tag);
    }
  }
  return Array.from(tags).sort();
}

/**
 * Get unique origins from documents
 */
export function getAvailableOrigins(docs: SerializedBinaryDocument[]): DocumentOrigin[] {
  const origins = new Set<DocumentOrigin>();
  for (const doc of docs) {
    origins.add(doc.metadata.origin);
  }
  return Array.from(origins).sort();
}

/**
 * Get all file size ranges that have at least one document
 */
export function getAvailableFileSizeRanges(docs: SerializedBinaryDocument[]): FileSizeRange[] {
  const ranges: FileSizeRange[] = ["0-1kb", "1-4kb", "4-8kb", "8-16kb", "16kb-1mb", "1mb+"];
  return ranges.filter((range) =>
    docs.some((doc) => fileSizeInRange(doc.metadata.fileSize, range))
  );
}

/**
 * Get unique sources from documents
 */
export function getAvailableSources(docs: SerializedBinaryDocument[]): string[] {
  const sources = new Set<string>();
  for (const doc of docs) {
    const source = doc.metadata.source ?? "yourself";
    sources.add(source);
  }
  return Array.from(sources).sort();
}

/**
 * Get unique manufacturers from documents
 */
export function getAvailableManufacturers(docs: SerializedBinaryDocument[]): string[] {
  const manufacturers = new Set<string>();
  for (const doc of docs) {
    if (doc.metadata.manufacturer) {
      manufacturers.add(doc.metadata.manufacturer);
    }
  }
  return Array.from(manufacturers).sort();
}

/**
 * Get unique systems from documents
 * Optionally filter by selected manufacturers
 */
export function getAvailableSystems(
  docs: SerializedBinaryDocument[],
  manufacturerFilters: string[] = []
): string[] {
  const systems = new Set<string>();
  for (const doc of docs) {
    if (doc.metadata.system) {
      // If manufacturer filters are active, only include systems from those manufacturers
      if (manufacturerFilters.length === 0 ||
          (doc.metadata.manufacturer && manufacturerFilters.includes(doc.metadata.manufacturer))) {
        systems.add(doc.metadata.system);
      }
    }
  }
  return Array.from(systems).sort();
}

/**
 * Get unique chips from documents
 */
export function getAvailableChips(docs: SerializedBinaryDocument[]): string[] {
  const chips = new Set<string>();
  for (const doc of docs) {
    if (doc.metadata.chip) {
      chips.add(doc.metadata.chip);
    }
  }
  return Array.from(chips).sort();
}

/**
 * Get unique locales from documents
 */
export function getAvailableLocales(docs: SerializedBinaryDocument[]): string[] {
  const locales = new Set<string>();
  for (const doc of docs) {
    if (doc.metadata.locale) {
      locales.add(doc.metadata.locale);
    }
  }
  return Array.from(locales).sort();
}

/**
 * Filter out invalid systems when manufacturer filters change
 */
export function filterInvalidSystems(
  systemFilters: string[],
  docs: SerializedBinaryDocument[],
  manufacturerFilters: string[]
): string[] {
  const validSystems = getAvailableSystems(docs, manufacturerFilters);
  return systemFilters.filter((system) => validSystems.includes(system));
}

// ============================================================================
// Pagination
// ============================================================================

/**
 * Available page size options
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
 */
export function paginateItems<T>(
  items: T[],
  currentPage: number,
  pageSize: PageSize
): PaginatedResult<T> {
  const totalItems = items.length;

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
