/**
 * The KiCad Viewer's agent tools.
 *
 * The viewer is read-only: nothing it shows can be changed. What can be
 * lost is in the library: deleting an imported project, which the user
 * confirms. Renaming and pinning are as easily undone as done, and an
 * import adds a file without replacing one.
 *
 * @module tools/schematics/lib/agent/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { fileArgument } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { PAGE_SIZE_OPTIONS } from "@/core/lib/pagination/paginationUtils";
import { BOARD_OPTIONS, ORIGIN_OPTIONS, PROJECT_SORT_OPTIONS } from "@/tools/schematics/lib/library/filters";

const values = <T extends string>(options: readonly { value: T }[]) => options.map((option) => option.value) as [T, ...T[]];

export const kicadGoTo = defineAgentTool({
  name: "kicad_go_to",
  title: "Open a KiCad Viewer page",
  description: "Open the KiCad Viewer's project library or its import page. Returns where it is going; that page's tools replace these.",
  inputSchema: s.object({ page: s.enumOf(["library", "import"]) }, { required: ["page"] }),
  effect: "navigate",
});

/** What narrows and orders the library, shared by the list and the view. */
const libraryQuery = {
  search: s.string({ maxLength: 200, description: "Words in the project's name, title, revision or source" }),
  origin: s.array(s.enumOf(values(ORIGIN_OPTIONS)), { description: "built-in, imported, or both" }),
  board: s.array(s.enumOf(values(BOARD_OPTIONS)), { description: "with-pcb, schematic-only, or both" }),
  pinned: s.enumOf(["pinned", "not-pinned", "any"]),
  sort: s.enumOf(values(PROJECT_SORT_OPTIONS)),
  direction: s.enumOf(["asc", "desc"]),
};

export const kicadListProjects = defineAgentTool({
  name: "kicad_list_projects",
  title: "List the projects",
  description:
    "List the KiCad projects in the library, filtered and sorted like the library page. Returns each one's id, title, revision, origin, board and counts.",
  inputSchema: s.object({
    ...libraryQuery,
    offset: s.integer({ minimum: 0 }),
    limit: s.integer({ minimum: 1, maximum: 100, description: "Projects to return (default 50)" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const kicadSetLibraryView = defineAgentTool({
  name: "kicad_set_library_view",
  title: "Change the library view",
  description: "Change what the library page shows: filters, sort, page, page size, grid or list. Returns the projects now on screen.",
  inputSchema: s.object({
    ...libraryQuery,
    clearFilters: s.boolean({ description: "Start from no filters, as Clear does; filters given here then apply" }),
    page: s.integer({ minimum: 1 }),
    pageSize: s.enumOf(PAGE_SIZE_OPTIONS.map(String) as [string, ...string[]]),
    view: s.enumOf(["grid", "list"]),
  }),
  effect: "view",
});

/** A project, by the id kicad_list_projects gives, or by its exact name. */
const PROJECT_ID = s.string({ minLength: 1, description: "The project's id, or its exact name" });

export const kicadOpenProject = defineAgentTool({
  name: "kicad_open_project",
  title: "Open a project",
  description: "Open a project in the viewer, as Open does: a hosted board at its address, an import by its file. Returns where it is going.",
  inputSchema: s.object({ id: PROJECT_ID }, { required: ["id"] }),
  effect: "navigate",
});

export const kicadRenameProject = defineAgentTool({
  name: "kicad_rename_project",
  title: "Rename a project",
  description: "Rename an imported project's file, as Rename does. Built-in projects cannot be renamed.",
  inputSchema: s.object({ id: PROJECT_ID, name: s.string({ minLength: 1, maxLength: 200, description: "The new name, without .kicad.json" }) }, { required: ["id", "name"] }),
  effect: "edit",
});

export const kicadPinProject = defineAgentTool({
  name: "kicad_pin_project",
  title: "Pin a project",
  description: "Pin a project to the top of the library, or unpin it.",
  inputSchema: s.object({ id: PROJECT_ID, pinned: s.boolean() }, { required: ["id", "pinned"] }),
  effect: "edit",
});

export const kicadDeleteProjects = defineAgentTool({
  name: "kicad_delete_projects",
  title: "Delete projects",
  description: "Delete imported projects from the library; the user confirms first. Built-in projects cannot be deleted.",
  inputSchema: s.object({ ids: s.array(PROJECT_ID, { minItems: 1, maxItems: 100 }) }, { required: ["ids"] }),
  effect: "destructive",
  confirm: ({ ids }) => ({
    title: ids.length === 1 ? "Delete this project?" : `Delete ${ids.length} projects?`,
    message: "Their files are removed from this browser, and undo cannot bring them back.",
    confirmLabel: "Delete",
  }),
});

export const kicadImportProject = defineAgentTool({
  name: "kicad_import_project",
  title: "Import a project",
  description:
    "Import a KiCad project, as the import page does: a .zip, a .kicad.json, or a folder's files. When the files hold several projects, call again with project to choose.",
  inputSchema: s.object({
    file: fileArgument("A .zip of the project or a repository, or a .kicad.json saved from the viewer"),
    files: s.array(
      s.object(
        {
          relativePath: s.string({ minLength: 1, maxLength: 1024, description: "The file's path in the folder, such as board/board.kicad_sch" }),
          text: s.string({ description: "The file's contents" }),
        },
        { required: ["relativePath", "text"] },
      ),
      { minItems: 1, maxItems: 2000, description: "A folder's KiCad files, as Choose a folder reads them" },
    ),
    project: s.string({ minLength: 1, description: "Which project to import, by name or .kicad_pro path, when the files hold several" }),
  }),
  effect: "edit",
});

export const LIBRARY_SPECS = [
  kicadListProjects,
  kicadSetLibraryView,
  kicadOpenProject,
  kicadRenameProject,
  kicadPinProject,
  kicadDeleteProjects,
  kicadGoTo,
] as const;

export const IMPORT_SPECS = [kicadImportProject, kicadGoTo] as const;

export const AGENT_SURFACES = {
  "/tools/schematics": LIBRARY_SPECS,
  "/tools/schematics/import": IMPORT_SPECS,
} satisfies AgentSurfaces;
