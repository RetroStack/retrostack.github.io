/**
 * Library bindings
 *
 * What every library's `list` and `set_library_view` tools do the same way:
 * tell whether a call touches the filters, map the pinned choice, cut a page
 * out of what matched, and put a view on the page in the order that works.
 * Each tool keeps its own filters, its own description of an item and its own
 * setters.
 *
 * @module core/agent/lib/library
 */
import { parsePageSize, type PageSize } from "@/core/lib/pagination/paginationUtils";

/** Whether the input names any of these filter fields. An empty value counts: it clears a filter. */
export function filtersTouched<I extends object>(input: I, fields: readonly (keyof I)[]): boolean {
  return fields.some((field) => input[field] !== undefined);
}

/** The page's pinned filter after a query: untouched when the query says nothing, none for "any", else the one value. */
export function pinnedFiltersFrom<V extends string>(value: string | undefined, current: V[]): V[] {
  return value === undefined ? current : value === "any" ? [] : [value as V];
}

/**
 * One page of a list, with the counts and where the next page starts: fifty
 * items from the start unless asked otherwise. `nextOffset` is the offset to
 * ask for next, and null once the last of what matched has been given.
 */
export function listPage<T, D>(all: readonly T[], matched: readonly T[], input: { offset?: number; limit?: number }, describe: (item: T) => D) {
  const offset = input.offset ?? 0;
  const end = offset + (input.limit ?? 50);
  return {
    total: all.length,
    matched: matched.length,
    offset,
    nextOffset: end < matched.length ? end : null,
    items: matched.slice(offset, end).map(describe),
  };
}

/** The details a library item may carry. Any of them may be blank. */
export interface EntityDetails {
  description?: string;
  manufacturer?: string;
  system?: string;
  chip?: string;
  locale?: string;
  source?: string;
  tags?: readonly string[];
}

/**
 * An item's details as list and view calls return them: the ones that are
 * set, in this order. Spread into a result where they belong.
 */
export function describeEntityDetails(metadata: EntityDetails) {
  return {
    ...(metadata.description && { description: metadata.description }),
    ...(metadata.manufacturer && { manufacturer: metadata.manufacturer }),
    ...(metadata.system && { system: metadata.system }),
    ...(metadata.chip && { chip: metadata.chip }),
    ...(metadata.locale && { locale: metadata.locale }),
    ...(metadata.source && { source: metadata.source }),
    ...(metadata.tags?.length && { tags: metadata.tags }),
  };
}

/** What a `set_library_view` call may name besides filters. */
export interface LibraryViewInput {
  sort?: string;
  direction?: "asc" | "desc";
  view?: string;
  pageSize?: string;
  page?: number;
}

/** The page's own setters, as the view helper calls them. */
export interface LibraryViewSetters {
  /** Put the call's filters on the page. Called only when the call names one. */
  applyFilters: () => void;
  setSortField: (field: string) => void;
  setSortDirection: (direction: "asc" | "desc") => void;
  setViewMode: (view: string) => void;
  setPageSize: (size: PageSize) => void;
  setCurrentPage: (page: number) => void;
}

/**
 * Put a view on the library page. Filters, sort, view and page size go in one
 * commit. The page number goes in a second, because a new filter sends the
 * page back to the first one and a page set with it would be undone.
 *
 * `resetsPage` is for a page that does not go back to the first page by
 * itself when its filters change: the call then does it. `page` is read
 * inside each commit, since the first changes what it gives.
 */
export function setLibraryView(
  input: LibraryViewInput,
  ctx: { commit<T>(fn: () => T): T },
  options: { filtersChanged: boolean; resetsPage: boolean; page: () => LibraryViewSetters },
): void {
  ctx.commit(() => {
    const page = options.page();
    if (options.filtersChanged) page.applyFilters();
    if (input.sort) page.setSortField(input.sort);
    if (input.direction) page.setSortDirection(input.direction);
    if (input.view) page.setViewMode(input.view);
    if (input.pageSize) page.setPageSize(parsePageSize(input.pageSize));
  });
  if (input.page || (options.resetsPage && options.filtersChanged)) ctx.commit(() => options.page().setCurrentPage(input.page ?? 1));
}
