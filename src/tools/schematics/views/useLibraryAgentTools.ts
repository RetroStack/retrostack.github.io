/**
 * The KiCad project library's agent tools, bound to the library page.
 *
 * Listing reads the same filter and sort functions the page renders with;
 * changing the view sets the page's own filters, sort and pagination, so
 * the user sees what the agent asked for. Rename, pin and delete call the
 * library's own functions, with the toasts the page's buttons show.
 *
 * @module tools/schematics/views/useLibraryAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { lockedItemReason } from "@/core/library/lib/lockedItems";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { deleteQuestion } from "@/core/agent/lib/confirmText";
import type { IsPinnedFilterValue, SortDirection, ViewMode } from "@/core/lib/filters/types";
import type { PageSize } from "@/core/lib/pagination/paginationUtils";
import { kicadGoToBinding } from "@/tools/schematics/lib/agent/navigation";
import { LIBRARY_SPECS } from "@/tools/schematics/lib/agent/specs";
import {
  createEmptyProjectFilters,
  filterAndSortProjects,
  type ProjectBoardFilter,
  type ProjectFilterState,
  type ProjectOriginFilter,
  type ProjectSortField,
} from "@/tools/schematics/lib/library/filters";
import type { ProjectListItem } from "@/tools/schematics/lib/library/projectItems";

export interface KicadLibraryAgentState {
  items: ProjectListItem[];
  loading: boolean;
  /** Why this browser's files could not be opened, as the page shows it. */
  error: string | null;
  /** Why the hosted projects could not be listed, as the page's notice says. */
  hostedProblem: string | null;
  library: { togglePinned(id: string): Promise<void>; rename(id: string, name: string): Promise<void>; remove(id: string): Promise<void> };
  filters: ProjectFilterState;
  setFilters(filters: ProjectFilterState): void;
  sortField: ProjectSortField;
  sortDirection: SortDirection;
  setSortField(field: ProjectSortField): void;
  setSortDirection(direction: SortDirection): void;
  setCurrentPage(page: number): void;
  setPageSize(size: PageSize): void;
  setViewMode(mode: ViewMode): void;
  /** The projects on screen now: filtered, sorted and paginated. */
  visible: ProjectListItem[];
  totalFiltered: number;
  push(href: string): void;
  toast: { success(message: string): void };
}

interface QueryInput {
  clearFilters?: boolean;
  search?: string;
  origin?: string[];
  board?: string[];
  pinned?: string;
}

const FILTER_FIELDS = ["clearFilters", "search", "origin", "board", "pinned"] as const;

/** The page's filters with the query's fields applied; fields left out keep the page's. */
function applyQuery(current: ProjectFilterState, query: QueryInput): ProjectFilterState {
  const filters = query.clearFilters ? createEmptyProjectFilters() : current;
  return {
    searchQuery: query.search ?? filters.searchQuery,
    originFilters: (query.origin as ProjectOriginFilter[] | undefined) ?? filters.originFilters,
    boardFilters: (query.board as ProjectBoardFilter[] | undefined) ?? filters.boardFilters,
    isPinnedFilters: query.pinned === undefined ? filters.isPinnedFilters : query.pinned === "any" ? [] : [query.pinned as IsPinnedFilterValue],
  };
}

/** A project as its card describes it. */
function describeProject(item: ProjectListItem) {
  return {
    id: item.id,
    name: item.name,
    title: item.title ?? null,
    revision: item.revision ?? null,
    origin: item.origin,
    hasBoard: item.hasBoard,
    counts: item.stats ?? null,
    pinned: item.isPinned === true,
    source: item.source ? (item.source.kind === "git" ? item.source.repository : item.source.name) : null,
  };
}

export function useLibraryAgentTools(state: KicadLibraryAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  /** The library's projects, or why the page could not read them. */
  const projects = () => {
    const { items, error } = latest.current;
    if (error) throw new AgentToolError("unavailable", `The library could not be read: ${error}`);
    return items;
  };

  /** A project by its id, or by its exact name when exactly one project has it. */
  const find = (ref: string) => {
    const items = projects();
    const byId = items.find((item) => item.id === ref);
    if (byId) return byId;
    const named = items.filter((item) => item.name.trim().toLowerCase() === ref.trim().toLowerCase());
    if (named.length === 1) return named[0];
    if (named.length > 1) throw new AgentToolError("invalid-input", `${named.length} projects are named "${ref}"; give one of their ids: ${named.map((item) => item.id).join(", ")}.`);
    throw new AgentToolError("not-found", `No project has the id or name "${ref}" (see kicad_list_projects).`);
  };
  const findOrNull = (ref: string) => {
    try {
      return find(ref);
    } catch {
      return null;
    }
  };

  const imported = (id: string, verb: string) => {
    const item = find(id);
    // The card offers neither Rename nor Delete on a built-in.
    if (item.isBuiltIn) throw new AgentToolError("conflict", `"${item.name}" is built in; only imported projects can be ${verb}.`);
    // The file system refuses a file that is locked in Files: say so before anything is asked or changed.
    if (item.isLocked) throw new AgentToolError("conflict", lockedItemReason(item.name));
    return item;
  };

  useAgentTools(
    LIBRARY_SPECS,
    {
      kicad_list_projects: (input) => {
        const items = projects();
        const { filters, sortField, sortDirection, hostedProblem } = latest.current;
        const matched = filterAndSortProjects(
          items,
          applyQuery(filters, input),
          (input.sort as ProjectSortField | undefined) ?? sortField,
          (input.direction as SortDirection | undefined) ?? sortDirection,
        );
        const offset = input.offset ?? 0;
        return {
          total: items.length,
          matched: matched.length,
          offset,
          projects: matched.slice(offset, offset + (input.limit ?? 50)).map(describeProject),
          ...(hostedProblem && { hostedProblem: `The hosted projects could not be listed (${hostedProblem}). Projects you imported are still here.` }),
        };
      },
      kicad_set_library_view: (input, ctx) => {
        // A new filter sends the page back to page 1, so a page asked for in the same call is set after it.
        const filtersChanged = FILTER_FIELDS.some((field) => input[field] !== undefined);
        ctx.commit(() => {
          const current = latest.current;
          if (filtersChanged) current.setFilters(applyQuery(current.filters, input));
          if (input.sort) current.setSortField(input.sort as ProjectSortField);
          if (input.direction) current.setSortDirection(input.direction as SortDirection);
          if (input.view) current.setViewMode(input.view as ViewMode);
          if (input.pageSize) current.setPageSize((input.pageSize === "all" ? "all" : Number(input.pageSize)) as PageSize);
        });
        if (input.page || filtersChanged) ctx.commit(() => latest.current.setCurrentPage(input.page ?? 1));
        const { visible, totalFiltered } = latest.current;
        return { matched: totalFiltered, onScreen: visible.map(describeProject) };
      },
      kicad_open_project: ({ id }) => navigateAfterCall(latest.current.push, find(id).href),
      kicad_rename_project: async ({ id, name }) => {
        const item = imported(id, "renamed");
        await latest.current.library.rename(item.id, name);
        latest.current.toast.success("Project renamed");
        return { id: item.id, name: name.trim() };
      },
      kicad_pin_project: async ({ id, pinned }) => {
        const item = find(id);
        if ((item.isPinned === true) !== pinned) await latest.current.library.togglePinned(item.id);
        return { id: item.id, pinned };
      },
      kicad_delete_projects: {
        run: async ({ ids }) => {
          const items = ids.map((id) => imported(id, "deleted"));
          for (const item of items) await latest.current.library.remove(item.id);
          latest.current.toast.success(items.length === 1 ? "Project deleted" : `${items.length} projects deleted`);
          return { deleted: items.map((item) => item.id) };
        },
        // Ask only about a deletion that can happen; otherwise the call fails without a question.
        needsConfirm: ({ ids }) =>
          ids.every((id) => {
            const item = findOrNull(id);
            return item !== null && !item.isBuiltIn && !item.isLocked;
          }),
        confirmation: ({ ids }) => deleteQuestion(ids.map((id) => findOrNull(id)?.name ?? id), "projects", "removed from this browser with their files, and undo cannot bring them back."),
      },
      kicad_go_to: (input) => kicadGoToBinding(latest.current.push)(input),
    },
    { ready: !state.loading || state.error !== null },
  );
}
