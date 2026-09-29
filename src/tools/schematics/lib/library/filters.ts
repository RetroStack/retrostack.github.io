import { COMMON_SORT_OPTIONS, type FilterOption } from "@/core/lib/filters/filterOptions";
import type { IsPinnedFilterValue, SortDirection } from "@/core/lib/filters/types";
import type { ProjectListItem } from "@/tools/schematics/lib/library/projectItems";

/** What the library sorts by: the common three, and the size of the design. */
export type ProjectSortField = "updatedAt" | "createdAt" | "name" | "parts" | "nets";

export const PROJECT_SORT_OPTIONS: FilterOption<ProjectSortField>[] = [...COMMON_SORT_OPTIONS, { value: "parts", label: "Parts" }, { value: "nets", label: "Nets" }];

export type ProjectOriginFilter = ProjectListItem["origin"];
export const ORIGIN_OPTIONS: FilterOption<ProjectOriginFilter>[] = [
  { value: "built-in", label: "Built-in" },
  { value: "imported", label: "Imported" },
];

export type ProjectBoardFilter = "with-pcb" | "schematic-only";
export const BOARD_OPTIONS: FilterOption<ProjectBoardFilter>[] = [
  { value: "with-pcb", label: "With PCB" },
  { value: "schematic-only", label: "Schematic only" },
];

export interface ProjectFilterState {
  searchQuery: string;
  originFilters: ProjectOriginFilter[];
  boardFilters: ProjectBoardFilter[];
  isPinnedFilters: IsPinnedFilterValue[];
}

export function createEmptyProjectFilters(): ProjectFilterState {
  return { searchQuery: "", originFilters: [], boardFilters: [], isPinnedFilters: [] };
}

/** Whether anything at all is narrowing the list. */
export function hasActiveProjectFilters(filters: ProjectFilterState): boolean {
  return filters.searchQuery.trim() !== "" || countActiveProjectFilters(filters) > 0;
}

/** Dropdown filters only, for the badge on the Filters button. */
export function countActiveProjectFilters(filters: ProjectFilterState): number {
  return [filters.originFilters, filters.boardFilters, filters.isPinnedFilters].filter((values) => values.length > 0).length;
}

/** The repository or folder a project came from, as searched and shown. */
function sourceName(item: ProjectListItem): string {
  if (!item.source) return "";
  return item.source.kind === "git" ? item.source.repository : item.source.name;
}

function matchesSearch(item: ProjectListItem, query: string): boolean {
  const term = query.trim().toLowerCase();
  if (!term) return true;
  return [item.name, item.title, item.projectName, item.revision, sourceName(item)].some((text) => (text ?? "").toLowerCase().includes(term));
}

function matchesPinned(item: ProjectListItem, values: readonly IsPinnedFilterValue[]): boolean {
  return values.length === 0 || values.some((value) => (value === "pinned" ? item.isPinned === true : item.isPinned !== true));
}

function matchesBoard(item: ProjectListItem, values: readonly ProjectBoardFilter[]): boolean {
  return values.length === 0 || values.some((value) => (value === "with-pcb" ? item.hasBoard : !item.hasBoard));
}

export function filterProjects(items: readonly ProjectListItem[], filters: ProjectFilterState): ProjectListItem[] {
  return items.filter(
    (item) =>
      matchesSearch(item, filters.searchQuery) &&
      (filters.originFilters.length === 0 || filters.originFilters.includes(item.origin)) &&
      matchesBoard(item, filters.boardFilters) &&
      matchesPinned(item, filters.isPinnedFilters),
  );
}

/** Sorts with pinned projects first, whatever the order chosen; a project whose counts are unknown counts as empty. */
export function sortProjects(items: readonly ProjectListItem[], field: ProjectSortField, direction: SortDirection): ProjectListItem[] {
  const sign = direction === "asc" ? 1 : -1;
  const value = (item: ProjectListItem): number => (field === "parts" || field === "nets" ? (item.stats?.[field] ?? 0) : field === "name" ? 0 : item[field]);
  return [...items].sort((a, b) => {
    const pinned = Number(b.isPinned ?? false) - Number(a.isPinned ?? false);
    if (pinned !== 0) return pinned;
    if (field === "name") return sign * a.name.localeCompare(b.name, undefined, { numeric: true });
    return sign * (value(a) - value(b)) || a.name.localeCompare(b.name, undefined, { numeric: true });
  });
}

export function filterAndSortProjects(items: readonly ProjectListItem[], filters: ProjectFilterState, field: ProjectSortField, direction: SortDirection): ProjectListItem[] {
  return sortProjects(filterProjects(items, filters), field, direction);
}
