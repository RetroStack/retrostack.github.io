/**
 * Binary ROM Editor - Library Filter Logic
 *
 * Pure functions for filtering and sorting binary documents.
 * These functions have no dependencies on React or browser APIs,
 * making them easy to unit test.
 */

import type { SerializedBinaryDocument, DocumentOrigin } from "../types";

// Re-export common filter types from shared module
export type { SortDirection, IsPinnedFilterValue } from "@/lib/filters/types";

// Import for local use
import type { SortDirection, IsPinnedFilterValue } from "@/lib/filters/types";

// Import shared filter state base
import type { BaseLibraryFilterState } from "@/lib/filters/filterState";
import { createEmptyBaseFilterState } from "@/lib/filters/filterState";

// Import shared filter utilities
import {
  matchesOptionalStringFilter,
  matchesArrayFilter,
  matchesPinnedFilter,
  sortWithPinnedFirst,
  getUniqueOptionalStrings,
  getUniqueTags,
  getSystemsForManufacturers,
  removeInvalidSystemFilters,
} from "@/lib/filters/utils";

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
 *
 * Extends BaseLibraryFilterState with binary-editor-specific filters.
 * See BaseLibraryFilterState for inherited fields (searchQuery, manufacturerFilters, etc.)
 */
export interface LibraryFilterState extends BaseLibraryFilterState {
  /** File size range filters (OR logic) */
  fileSizeFilters: FileSizeRange[];
  /** Origin/source type filters (OR logic) */
  originFilters: DocumentOrigin[];
  /** Date range filters (OR logic) */
  dateRangeFilters: DateRangeFilter[];
}

/**
 * Create an empty filter state
 */
export function createEmptyFilterState(): LibraryFilterState {
  return {
    ...createEmptyBaseFilterState(),
    // Binary-editor-specific filters
    fileSizeFilters: [],
    originFilters: [],
    dateRangeFilters: [],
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
  return matchesArrayFilter(doc, tagFilters, (d) => d.metadata.tags ?? []);
}

/**
 * Check if a document matches the isPinned filters
 */
export function matchesIsPinnedFilter(
  doc: SerializedBinaryDocument,
  isPinnedFilters: IsPinnedFilterValue[]
): boolean {
  return matchesPinnedFilter(doc, isPinnedFilters, (d) => d.metadata.isPinned ?? false);
}

/**
 * Check if a document matches the source filter
 */
export function matchesSourceFilter(
  doc: SerializedBinaryDocument,
  sourceFilters: string[]
): boolean {
  // Note: source defaults to "yourself" if not set, so we can't use matchesOptionalStringFilter directly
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
  return matchesOptionalStringFilter(doc, manufacturerFilters, (d) => d.metadata.manufacturer);
}

/**
 * Check if a document matches the system filter
 */
export function matchesSystemFilter(
  doc: SerializedBinaryDocument,
  systemFilters: string[]
): boolean {
  return matchesOptionalStringFilter(doc, systemFilters, (d) => d.metadata.system);
}

/**
 * Check if a document matches the chip filter
 */
export function matchesChipFilter(
  doc: SerializedBinaryDocument,
  chipFilters: string[]
): boolean {
  return matchesOptionalStringFilter(doc, chipFilters, (d) => d.metadata.chip);
}

/**
 * Check if a document matches the locale filter
 */
export function matchesLocaleFilter(
  doc: SerializedBinaryDocument,
  localeFilters: string[]
): boolean {
  return matchesOptionalStringFilter(doc, localeFilters, (d) => d.metadata.locale);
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
  return sortWithPinnedFirst(
    docs,
    (d) => d.metadata.isPinned ?? false,
    (a, b) => compareByField(a, b, field),
    direction
  );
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
  return getUniqueTags(docs, (d) => d.metadata.tags ?? []);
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
 * Note: Includes default "yourself" for documents without source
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
  return getUniqueOptionalStrings(docs, (d) => d.metadata.manufacturer);
}

/**
 * Get unique systems from documents
 * Optionally filter by selected manufacturers
 */
export function getAvailableSystems(
  docs: SerializedBinaryDocument[],
  manufacturerFilters: string[] = []
): string[] {
  return getSystemsForManufacturers(
    docs,
    manufacturerFilters,
    (d) => d.metadata.manufacturer,
    (d) => d.metadata.system
  );
}

/**
 * Get unique chips from documents
 */
export function getAvailableChips(docs: SerializedBinaryDocument[]): string[] {
  return getUniqueOptionalStrings(docs, (d) => d.metadata.chip);
}

/**
 * Get unique locales from documents
 */
export function getAvailableLocales(docs: SerializedBinaryDocument[]): string[] {
  return getUniqueOptionalStrings(docs, (d) => d.metadata.locale);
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
  return removeInvalidSystemFilters(systemFilters, validSystems);
}

// ============================================================================
// Pagination (Re-exported from shared pagination module)
// ============================================================================

export {
  PAGE_SIZE_OPTIONS,
  DEFAULT_PAGE_SIZE,
  paginateItems,
  parsePageSize,
} from "@/lib/pagination/paginationUtils";

export type { PageSize, PaginationState, PaginatedResult } from "@/lib/pagination/paginationUtils";
