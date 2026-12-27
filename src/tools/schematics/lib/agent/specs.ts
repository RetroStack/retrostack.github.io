/**
 * The KiCad Viewer's agent tools.
 *
 * The viewer is read-only: nothing it shows can be changed, so its tools
 * read and change the view alone. What can be lost is in the library:
 * deleting an imported project, which the user confirms. Renaming and
 * pinning are as easily undone as done, and an import adds a file without
 * replacing one.
 *
 * @module tools/schematics/lib/agent/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument, pageArguments } from "@/core/agent/lib/files";
import { deleteConfirm, directionArgument, libraryViewArguments, listFilterArguments, listPageArguments, pinnedArgument } from "@/core/agent/lib/libraryArguments";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { BOARD_OPTIONS, ORIGIN_OPTIONS, PROJECT_SORT_OPTIONS } from "@/tools/schematics/lib/library/filters";
import { MARK_STATES } from "@/tools/schematics/lib/viewer/partMarks";

const values = <T extends string>(options: readonly { value: T }[]) => options.map((option) => option.value) as [T, ...T[]];

export const kicadGoTo = defineAgentTool({
  name: "kicad_go_to",
  title: "Open a KiCad Viewer page",
  description: "Open the KiCad Viewer's project library or its import page. Returns where it is going; that page's tools replace these.",
  inputSchema: s.object({ page: s.enumOf(["library", "import"]) }, { required: ["page"] }),
  effect: "navigate",
  untrustedOutput: false,
});

/** What narrows and orders the library, shared by the list and the view. */
const libraryQuery = {
  search: s.string({ maxLength: 200, description: "Words in the project's name, title, revision or source" }),
  origin: s.array(s.enumOf(values(ORIGIN_OPTIONS)), { description: "built-in, imported, or both" }),
  board: s.array(s.enumOf(values(BOARD_OPTIONS)), { description: "with-pcb, schematic-only, or both" }),
  pinned: pinnedArgument,
  sort: s.enumOf(values(PROJECT_SORT_OPTIONS)),
  direction: directionArgument,
};

export const kicadListProjects = defineAgentTool({
  name: "kicad_list_projects",
  title: "List the projects",
  description:
    "List the KiCad projects in the library, filtered and sorted like the library page. Returns each one's id, title, revision, origin, board and counts, and the licence a hosted design's repository gives it under.",
  inputSchema: s.object({
    ...libraryQuery,
    ...listFilterArguments,
    ...listPageArguments("Projects"),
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
    ...libraryViewArguments,
  }),
  effect: "view",
  untrustedOutput: true,
});

/** A project, by the id kicad_list_projects gives, or by its exact name. */
const PROJECT_ID = s.string({ minLength: 1, description: "The project's id, or its exact name" });

export const kicadOpenProject = defineAgentTool({
  name: "kicad_open_project",
  title: "Open a project",
  description: "Open a project in the viewer, as Open does: a hosted board at its address, an import by its file. Returns where it is going.",
  inputSchema: s.object({ id: PROJECT_ID }, { required: ["id"] }),
  effect: "navigate",
  untrustedOutput: true,
});

export const kicadRenameProject = defineAgentTool({
  name: "kicad_rename_project",
  title: "Rename a project",
  description: "Rename an imported project's file, as Rename does. Built-in projects cannot be renamed.",
  inputSchema: s.object({ id: PROJECT_ID, name: s.string({ minLength: 1, maxLength: 200, description: "The new name, without .kicad.json" }) }, { required: ["id", "name"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const kicadPinProject = defineAgentTool({
  name: "kicad_pin_project",
  title: "Pin a project",
  description: "Pin a project to the top of the library, or unpin it.",
  inputSchema: s.object({ id: PROJECT_ID, pinned: s.boolean() }, { required: ["id", "pinned"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const kicadDeleteProjects = defineAgentTool({
  name: "kicad_delete_projects",
  title: "Delete projects",
  description: "Delete imported projects from the library; the user confirms first. Built-in projects cannot be deleted.",
  inputSchema: s.object({ ids: s.array(PROJECT_ID, { minItems: 1, maxItems: 100 }) }, { required: ["ids"] }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: deleteConfirm("project", "projects", "Their files are removed from this browser, and undo cannot bring them back."),
});

export const kicadDownloadProject = defineAgentTool({
  name: "kicad_download_project",
  title: "Download a project file",
  description:
    "Get an imported project's .kicad.json file, as Download Project File does. Returns it a page at a time; download: true saves it. " +
    "The import page takes the file back. In the library give id; in the viewer it is the open project. Built-in boards have no file to give.",
  inputSchema: s.object({
    id: s.string({ minLength: 1, description: "In the library: the project's id, or its exact name. Leave out in the viewer." }),
    download: downloadArgument,
    ...pageArguments,
  }),
  effect: "export",
  untrustedOutput: true,
});

export const kicadImportProject = defineAgentTool({
  name: "kicad_import_project",
  title: "Import a project",
  description:
    "Import a KiCad project as the import page does: a .zip, .kicad.json, .kicad_sch or a folder's files. When the files hold several projects, call again with project to choose. " +
    "A .kicad_sch by itself is imported with KiCad's default settings; give its .kicad_pcb with it as a folder's files.",
  inputSchema: s.object({
    file: fileArgument("A .zip of the project or a repository, a .kicad_sch by itself, or a .kicad.json downloaded from the viewer"),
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
  untrustedOutput: true,
});

const SHEET = s.string({ minLength: 1, maxLength: 300, description: 'A sheet\'s path ("/ChanA/") or name, or "root"' });
const PANES = { schematic: s.boolean(), board: s.boolean() };

export const kicadGetProject = defineAgentTool({
  name: "kicad_get_project",
  title: "Read the project",
  description:
    "Read the open project: its title, source, sheets, board and notes, and what the viewer shows. Fails with the reason when the project could not be opened. " +
    "importNotes is what the import skipped or found wrong, where it had anything to say. license is the licence the design's repository gives it under, where the project records one.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const kicadFindItems = defineAgentTool({
  name: "kicad_find_items",
  title: "Find nets, parts and pins",
  description:
    "Find nets by name, parts by reference and pins as REF:PIN, as the search box does. Each result carries the token kicad_select_items takes. " +
    "What only the board has is found too: a board net the schematic has no net of its own for, and a part with boardOnly.",
  inputSchema: s.object(
    {
      query: s.string({ minLength: 1, maxLength: 200, description: 'A net name, a reference, or REF:PIN ("Z40:6", also "Z40 6")' }),
      limit: s.integer({ minimum: 1, maximum: 50, description: "Results to return (default 12)" }),
    },
    { required: ["query"] },
  ),
  effect: "read",
  untrustedOutput: true,
});

export const kicadSelectItems = defineAgentTool({
  name: "kicad_select_items",
  title: "Select nets, parts or pins",
  description:
    "Select nets, parts or pins, as clicking them does, lighting them in both views. A pin is also brought into view. Returns what is selected.",
  inputSchema: s.object({
    items: s.array(s.string({ minLength: 1, maxLength: 300 }), {
      minItems: 1,
      maxItems: 50,
      description: 'Each a net name, a reference ("U1"), a pin ("U1:5"), or a token such as "net:/D0", "pcb:GND", "ref:H1" or "pin:U1:5"',
    }),
    mode: s.enumOf(["replace", "add", "toggle"], { description: "replace (default) starts over, as a click; add, as Shift+click; toggle, as Ctrl+click" }),
    clear: s.boolean({ description: "Clear the selection first, as Esc does" }),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const kicadGetSelection = defineAgentTool({
  name: "kicad_get_selection",
  title: "Read the selection",
  description:
    "Read the inspector: each selected net's or part's summary and pins, and the notes on them. Format tsv is what Copy gives, report what Print prints.",
  inputSchema: s.object({
    format: s.enumOf(["data", "tsv", "report"], { description: "data (default): summaries and the first 50 pins of each; tsv and report: paged text of every pin" }),
    ...pageArguments,
  }),
  effect: "read",
  untrustedOutput: true,
});

export const kicadSetView = defineAgentTool({
  name: "kicad_set_view",
  title: "Change the view",
  description:
    "Change the view: sheet, panes, panels, board side, layers, cross-probing, zoom or part marks. It also brings a pin into view. Returns the view.",
  inputSchema: s.object({
    sheet: s.string({ minLength: 1, maxLength: 300, description: 'A sheet\'s path ("/ChanA/") or name, "root", or "up" for the parent sheet' }),
    locate: s.string({ minLength: 3, maxLength: 100, description: "A pin as REF:PIN to show on its sheet and board, as clicking its inspector row does" }),
    panes: s.object(PANES, { description: "Which views are open; the last open one stays open" }),
    panels: s.object({ inspector: s.boolean(), sheets: s.boolean(), layers: s.boolean() }, { description: "The inspector, the sheet tree and the layer list" }),
    follow: s.object(PANES, { description: "Per view: bring what is picked in the other view into view here" }),
    zoomToFit: s.object(PANES, { description: "Per view: zoom to fit what is followed, not only centre it" }),
    boardSide: s.enumOf(["front", "back"]),
    showLayers: s.array(s.string({ minLength: 1 }), { maxItems: 100, description: 'Board layers to show, by name ("F.Cu")' }),
    hideLayers: s.array(s.string({ minLength: 1 }), { maxItems: 100, description: "Board layers to hide, by name" }),
    zoom: s.object({ schematic: s.enumOf(["in", "out", "fit"]), board: s.enumOf(["in", "out", "fit"]) }, { description: "Zoom a view in or out a step, or fit it, as its buttons do" }),
    marks: s.array(s.object({ ref: s.string({ minLength: 1, maxLength: 40 }), state: s.enumOf(MARK_STATES) }, { required: ["ref", "state"] }), {
      maxItems: 1000,
      description: "Parts coloured by a diagnosis state, as a test harness link does; replaces every mark, [] clears them",
    }),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const kicadGetSheet = defineAgentTool({
  name: "kicad_get_sheet",
  title: "Read a sheet",
  description: "Read what a schematic sheet holds: its parts, the nets drawn on it, its sub-sheets and title block. Defaults to the sheet on screen.",
  inputSchema: s.object({ sheet: SHEET }),
  effect: "read",
  untrustedOutput: true,
});

export const kicadGetNotes = defineAgentTool({
  name: "kicad_get_notes",
  title: "Read the notes and captures",
  description:
    "Read the project's notes, pictures and scope captures, or only those on the selection. With id, one of them; a capture's samples with samples.",
  inputSchema: s.object({
    selected: s.boolean({ description: "Only those on the selected nets and parts, as the inspector shows them" }),
    id: s.string({ minLength: 1, maxLength: 100, description: "One note, picture or capture, by its id" }),
    samples: s.boolean({ description: "With the id of a capture: its samples, as the capture file's JSON text, paged" }),
    ...pageArguments,
  }),
  effect: "read",
  untrustedOutput: true,
});

export const LIBRARY_SPECS = [
  kicadListProjects,
  kicadSetLibraryView,
  kicadOpenProject,
  kicadRenameProject,
  kicadPinProject,
  kicadDeleteProjects,
  kicadDownloadProject,
  kicadGoTo,
] as const;

export const IMPORT_SPECS = [kicadImportProject, kicadGoTo] as const;

export const VIEWER_SPECS = [kicadGetProject, kicadFindItems, kicadSelectItems, kicadGetSelection, kicadSetView, kicadGetSheet, kicadGetNotes, kicadDownloadProject, kicadGoTo] as const;

export const AGENT_SURFACES = {
  "/tools/schematics": LIBRARY_SPECS,
  "/tools/schematics/import": IMPORT_SPECS,
  "/tools/schematics/[projectId]": VIEWER_SPECS,
  "/tools/schematics/view": VIEWER_SPECS,
} satisfies AgentSurfaces;
