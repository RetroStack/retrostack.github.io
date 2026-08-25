/**
 * Filtering and sorting the song library.
 *
 * Pure functions over the view model, so the library page holds only state and
 * the behaviour is testable without rendering anything.
 */

import type { FilterOption } from "@/core/lib/filters/filterOptions";
import { COMMON_SORT_OPTIONS } from "@/core/lib/filters/filterOptions";
import type { IsPinnedFilterValue, SortDirection } from "@/core/lib/filters/types";
import type { SongListItem } from "@/tools/chiptune/lib/library/listItem";
import { formatChips } from "@/tools/chiptune/lib/library/listItem";

/** What the library can sort by. The common three plus two musical ones. */
export type SongSortField = "updatedAt" | "createdAt" | "name" | "bpm" | "durationSeconds";

export const SONG_SORT_OPTIONS: FilterOption<SongSortField>[] = [
  ...COMMON_SORT_OPTIONS,
  { value: "bpm", label: "Tempo" },
  { value: "durationSeconds", label: "Length" },
];

export interface SongFilterState {
  searchQuery: string;
  /** Chip combinations, matched exactly against `chipsKey`. */
  chipFilters: string[];
  tagFilters: string[];
  authorFilters: string[];
  isPinnedFilters: IsPinnedFilterValue[];
}

export function createEmptySongFilters(): SongFilterState {
  return { searchQuery: "", chipFilters: [], tagFilters: [], authorFilters: [], isPinnedFilters: [] };
}

/** Whether anything at all is narrowing the list. */
export function hasActiveSongFilters(filters: SongFilterState): boolean {
  return (
    filters.searchQuery.trim() !== "" ||
    filters.chipFilters.length > 0 ||
    filters.tagFilters.length > 0 ||
    filters.authorFilters.length > 0 ||
    filters.isPinnedFilters.length > 0
  );
}

/** Dropdown filters only — this drives the badge on the Filters button. */
export function countActiveSongFilters(filters: SongFilterState): number {
  return (
    (filters.chipFilters.length > 0 ? 1 : 0) +
    (filters.tagFilters.length > 0 ? 1 : 0) +
    (filters.authorFilters.length > 0 ? 1 : 0) +
    (filters.isPinnedFilters.length > 0 ? 1 : 0)
  );
}

function matchesSearch(item: SongListItem, query: string): boolean {
  const term = query.trim().toLowerCase();
  if (!term) return true;
  return (
    item.name.toLowerCase().includes(term) ||
    (item.description ?? "").toLowerCase().includes(term) ||
    (item.author ?? "").toLowerCase().includes(term) ||
    (item.tags ?? []).some((tag) => tag.toLowerCase().includes(term))
  );
}

function matchesPinned(item: SongListItem, values: IsPinnedFilterValue[]): boolean {
  if (values.length === 0) return true;
  const pinned = item.isPinned === true;
  return values.some((value) => (value === "pinned" ? pinned : !pinned));
}

export function filterSongs(items: readonly SongListItem[], filters: SongFilterState): SongListItem[] {
  return items.filter(
    (item) =>
      matchesSearch(item, filters.searchQuery) &&
      (filters.chipFilters.length === 0 || filters.chipFilters.includes(item.chipsKey)) &&
      (filters.tagFilters.length === 0 || (item.tags ?? []).some((tag) => filters.tagFilters.includes(tag))) &&
      (filters.authorFilters.length === 0 || (item.author ? filters.authorFilters.includes(item.author) : false)) &&
      matchesPinned(item, filters.isPinnedFilters),
  );
}

/**
 * Sort, with pinned songs always first.
 *
 * Pinning is a user's explicit "keep this at hand", so it outranks whatever
 * sort they happen to have chosen.
 */
export function sortSongs(
  items: readonly SongListItem[],
  field: SongSortField,
  direction: SortDirection,
): SongListItem[] {
  const sign = direction === "asc" ? 1 : -1;

  return [...items].sort((a, b) => {
    const pinned = Number(b.isPinned ?? false) - Number(a.isPinned ?? false);
    if (pinned !== 0) return pinned;

    if (field === "name") return sign * a.name.localeCompare(b.name);
    return sign * (a[field] - b[field]);
  });
}

export function filterAndSortSongs(
  items: readonly SongListItem[],
  filters: SongFilterState,
  field: SongSortField,
  direction: SortDirection,
): SongListItem[] {
  return sortSongs(filterSongs(items, filters), field, direction);
}

/** Chip combinations present in the library, as dropdown options. */
export function getAvailableChipOptions(items: readonly SongListItem[]): FilterOption<string>[] {
  return [...new Set(items.map((item) => item.chipsKey).filter(Boolean))]
    .sort()
    .map((chipsKey) => ({ value: chipsKey, label: formatChips(chipsKey) }));
}

export function getAvailableTags(items: readonly SongListItem[]): FilterOption<string>[] {
  return [...new Set(items.flatMap((item) => item.tags ?? []))]
    .sort()
    .map((tag) => ({ value: tag, label: tag }));
}

export function getAvailableAuthors(items: readonly SongListItem[]): FilterOption<string>[] {
  return [...new Set(items.map((item) => item.author).filter((author): author is string => Boolean(author)))]
    .sort()
    .map((author) => ({ value: author, label: author }));
}
