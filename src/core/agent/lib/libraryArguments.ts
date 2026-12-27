/**
 * Library arguments
 *
 * The arguments every library's tools take the same way: the pinned choice,
 * the sort direction, a page of a list, a page of the view, the details an
 * item carries, and the question a delete asks. Each tool spreads them into
 * its own schema beside its own filters, so what a browser agent is told is
 * one text, not four that have to be kept alike.
 *
 * `library.ts` is the other half: what the bindings of those tools do.
 *
 * @module core/agent/lib/libraryArguments
 */
import { s } from "@/core/agent/lib/schema";
import type { AgentConfirmation } from "@/core/agent/lib/types";
import { PAGE_SIZE_OPTIONS } from "@/core/lib/pagination/paginationUtils";

/** A list of names: the tags, manufacturers or systems a filter includes, or the tags an item is given. */
export const namesArgument = (description?: string) =>
  s.array(s.string({ minLength: 1, maxLength: 100 }), description === undefined ? { maxItems: 50 } : { maxItems: 50, description });

/** The pinned filter: one of its two values, or "any" to take it off. */
export const pinnedArgument = s.enumOf(["pinned", "not-pinned", "any"]);

export const directionArgument = s.enumOf(["asc", "desc"]);

/** Which part of a list to return. `nouns` is what the list holds, capitalised: "Songs". */
export const listPageArguments = (nouns: string) => ({
  offset: s.integer({ minimum: 0, description: "Where to start: the last call's nextOffset, for the page after it" }),
  limit: s.integer({ minimum: 1, maximum: 100, description: `${nouns} to return (default 50)` }),
});

/**
 * What a `list` call takes beside its filters: reading past the filters the
 * page has set, which stay set, and asking what each filter can be set to.
 */
export const listFilterArguments = {
  clearFilters: s.boolean({ description: "Start from no filters; filters given here still apply. The page keeps its own" }),
  filterValues: s.boolean({ description: "Also return the values each filter can take" }),
};

/** Where the library page is, and how it is laid out. */
export const libraryLayoutArguments = {
  page: s.integer({ minimum: 1 }),
  pageSize: s.enumOf(PAGE_SIZE_OPTIONS.map(String) as [string, ...string[]]),
  view: s.enumOf(["grid", "list"]),
};

/** What a `set_library_view` call takes after its filters: Clear, then the layout. */
export const libraryViewArguments = {
  clearFilters: s.boolean({ description: "Start from no filters, as Clear does; filters given here then apply" }),
  ...libraryLayoutArguments,
};

/** The details an item carries, as Edit Metadata takes them. */
export const entityDetailsArguments = {
  description: s.string({ maxLength: 2000 }),
  manufacturer: s.string({ maxLength: 100 }),
  system: s.string({ maxLength: 100 }),
  chip: s.string({ maxLength: 100 }),
  locale: s.string({ maxLength: 100 }),
  source: s.string({ maxLength: 200, description: 'Where it came from (blank means "yourself")' }),
};

/**
 * The question a library's delete tool asks: about "this song" for one, and
 * about how many for more. Undo does not bring a library item back, which is
 * what the message says unless the tool has its own.
 */
export const deleteConfirm =
  (one: string, many: string, message = "They are removed from this browser, and undo cannot bring them back.") =>
  ({ ids }: { ids: readonly unknown[] }): AgentConfirmation => ({
    title: ids.length === 1 ? `Delete this ${one}?` : `Delete ${ids.length} ${many}?`,
    message,
    confirmLabel: "Delete",
  });
