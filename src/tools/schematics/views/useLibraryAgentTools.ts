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

import { couldNotItem, ITEM_MESSAGES } from "@/core/library/lib/messages";
import { lockedItemReason } from "@/core/library/lib/lockedItems";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { textOutput } from "@/core/agent/lib/files";
import { PROJECT_FILE_MEDIA_TYPE, type ProjectFileText } from "@/tools/schematics/lib/storage/projectFiles";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { deleteQuestion } from "@/core/agent/lib/confirmText";
import type { SortDirection, ViewMode } from "@/core/lib/filters/types";
import type { PageSize } from "@/core/lib/pagination/paginationUtils";
import { kicadGoToBinding } from "@/tools/schematics/lib/agent/navigation";
import { LIBRARY_SPECS } from "@/tools/schematics/lib/agent/specs";
import {
  BOARD_OPTIONS,
  createEmptyProjectFilters,
  filterAndSortProjects,
  ORIGIN_OPTIONS,
  type ProjectBoardFilter,
  type ProjectFilterState,
  type ProjectOriginFilter,
  type ProjectSortField,
} from "@/tools/schematics/lib/library/filters";
import { hostedProblemText, type ProjectListItem } from "@/tools/schematics/lib/library/projectItems";
import { orNull, resolveByIdOrName } from "@/core/agent/lib/lookup";
import { filtersTouched, listPage, pinnedFiltersFrom, setLibraryView } from "@/core/agent/lib/library";
import { useLatest } from "@/core/hooks/useLatest";
import { sourceLink } from "@/tools/schematics/lib/sourceLink";

export interface KicadLibraryAgentState {
  items: ProjectListItem[];
  loading: boolean;
  /** Why this browser's files could not be opened, as the page shows it. */
  error: string | null;
  /** Why the hosted projects could not be listed, as the page's notice says. */
  hostedProblem: string | null;
  library: { togglePinned(id: string): Promise<void>; rename(id: string, name: string): Promise<void>; remove(id: string): Promise<void>; projectFile(id: string): Promise<ProjectFileText> };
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
  toast: { success(message: string): void; error(message: string): void };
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
    isPinnedFilters: pinnedFiltersFrom(query.pinned, filters.isPinnedFilters),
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
    // The licence a hosted design's repository gives it under, as its card says.
    license: (item.source && sourceLink(item.source).license) ?? null,
  };
}

export function useLibraryAgentTools(state: KicadLibraryAgentState): void {
  const latest = useLatest(state);

  /** The library's projects, or why the page could not read them. */
  const projects = () => {
    const { items, error } = latest.current;
    if (error) throw new AgentToolError("unavailable", `The library could not be read: ${error}`);
    return items;
  };

  /** A project by its id, or by its exact name when exactly one project has it. */
  const find = (ref: string) =>
    resolveByIdOrName(projects(), ref, { id: (item) => item.id, name: (item) => item.name, one: "project", many: "projects", listTool: "kicad_list_projects" });
  const findOrNull = (ref: string) => orNull(() => find(ref));

  /** Run a change, and say on the page why it could not be made, as the card's own action does; the call still fails. */
  const orToast = async (action: string, change: () => Promise<unknown>) => {
    try {
      await change();
    } catch (error) {
      latest.current.toast.error(couldNotItem(action, error));
      throw error;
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
        const { items: page, ...counts } = listPage(items, matched, input, describeProject);
        return {
          ...counts,
          projects: page,
          ...(hostedProblem && { hostedProblem: hostedProblemText(hostedProblem) }),
          // The two filters are fixed lists, the same for every library.
          ...(input.filterValues && {
            filterValues: { origin: ORIGIN_OPTIONS.map((option) => option.value), board: BOARD_OPTIONS.map((option) => option.value) },
          }),
        };
      },
      kicad_set_library_view: (input, ctx) => {
        // A new filter sends the page back to page 1, so a page asked for in the same call is set after it.
        setLibraryView(input, ctx, {
          filtersChanged: filtersTouched(input, FILTER_FIELDS),
          resetsPage: true,
          page: () => {
            const current = latest.current;
            return {
              applyFilters: () => current.setFilters(applyQuery(current.filters, input)),
              setSortField: (field) => current.setSortField(field as ProjectSortField),
              setSortDirection: current.setSortDirection,
              setViewMode: (view) => current.setViewMode(view as ViewMode),
              setPageSize: current.setPageSize,
              setCurrentPage: current.setCurrentPage,
            };
          },
        });
        const { visible, totalFiltered } = latest.current;
        return { matched: totalFiltered, onScreen: visible.map(describeProject) };
      },
      kicad_open_project: ({ id }) => navigateAfterCall(latest.current.push, find(id).href),
      kicad_download_project: async ({ id, download, offset, limit }) => {
        if (id === undefined) throw new AgentToolError("invalid-input", "Say which project: its id from kicad_list_projects, or its exact name.");
        const item = find(id);
        // The card offers no download on a built-in.
        if (item.isBuiltIn) throw new AgentToolError("conflict", `"${item.name}" is built in: its file is a link to the board the site hosts, and there is no project file to download.`);
        let file: ProjectFileText | undefined;
        await orToast(`download "${item.name}"`, async () => {
          file = await latest.current.library.projectFile(item.id);
        });
        return textOutput(file!.text, { name: file!.name, type: PROJECT_FILE_MEDIA_TYPE, download, offset, limit });
      },
      kicad_rename_project: async ({ id, name }) => {
        const item = imported(id, "renamed");
        await orToast(`rename "${item.name}"`, () => latest.current.library.rename(item.id, name));
        latest.current.toast.success(ITEM_MESSAGES.renamedTo(name.trim()));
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
          for (const item of items) await orToast(`delete "${item.name}"`, () => latest.current.library.remove(item.id));
          latest.current.toast.success(items.length === 1 ? ITEM_MESSAGES.deleted(items[0]!.name) : ITEM_MESSAGES.deletedMany(items.length, "project"));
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
