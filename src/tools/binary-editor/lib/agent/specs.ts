/**
 * The Binary ROM Editor's agent tools.
 *
 * What can be lost is in the library: deleting a document, which the user
 * confirms. Changing a document's details, pinning it and duplicating it are
 * as easily undone as done.
 *
 * @module tools/binary-editor/lib/agent/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { fileArgument } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { PAGE_SIZE_OPTIONS } from "@/core/lib/pagination/paginationUtils";
import type { DateRangeFilter, FileSizeRange, SortField } from "@/tools/binary-editor/lib/library/filters";
import type { DocumentOrigin } from "@/tools/binary-editor/lib/types";

const ORIGINS = ["uploaded", "created", "character-editor", "shared"] as const satisfies readonly DocumentOrigin[];
const FILE_SIZES = ["0-1kb", "1-4kb", "4-8kb", "8-16kb", "16kb-1mb", "1mb+"] as const satisfies readonly FileSizeRange[];
const DATE_RANGES = ["today", "this-week", "this-month", "older"] as const satisfies readonly DateRangeFilter[];
const SORT_FIELDS = ["name", "fileName", "fileSize", "updatedAt", "createdAt"] as const satisfies readonly SortField[];

/** A document by the id binrom_list_documents gives, or by its exact name. */
const DOC_REF = s.string({ minLength: 1, maxLength: 200, description: "The document's id, or its exact name" });
const NAMES = (description: string) => s.array(s.string({ minLength: 1, maxLength: 100 }), { maxItems: 50, description });

export const binromGoTo = defineAgentTool({
  name: "binrom_go_to",
  title: "Open a Binary ROM Editor page",
  description: "Open the Binary ROM Editor's library, its New page, its Import page or Compare. Returns where it is going.",
  inputSchema: s.object({ page: s.enumOf(["library", "add", "import", "compare"]) }, { required: ["page"] }),
  effect: "navigate",
});

/** What narrows and orders the library, shared by the list and the view. */
const libraryQuery = {
  search: s.string({ maxLength: 200, description: "Words in a document's name or details" }),
  origin: s.array(s.enumOf(ORIGINS), { description: "How documents came to be: uploaded, created, from the Character Editor, or shared" }),
  fileSize: s.array(s.enumOf(FILE_SIZES)),
  updated: s.array(s.enumOf(DATE_RANGES)),
  tags: NAMES("Tags to include"),
  manufacturers: NAMES("Manufacturers to include"),
  systems: NAMES("Systems to include"),
  chips: NAMES("Chips to include"),
  locales: NAMES("Locales to include"),
  sources: NAMES("Sources to include"),
  pinned: s.enumOf(["pinned", "not-pinned", "any"]),
  sort: s.enumOf(SORT_FIELDS),
  direction: s.enumOf(["asc", "desc"]),
};

export const binromListDocuments = defineAgentTool({
  name: "binrom_list_documents",
  title: "List the documents",
  description:
    "List the library's binary documents and character ROMs, filtered and sorted like the library page. Returns each one's id and details.",
  inputSchema: s.object({
    ...libraryQuery,
    clearFilters: s.boolean({ description: "Ignore the filters the page has set; filters given here still apply" }),
    filterValues: s.boolean({ description: "Also return the values each filter can take" }),
    offset: s.integer({ minimum: 0 }),
    limit: s.integer({ minimum: 1, maximum: 100, description: "Documents to return (default 50)" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const binromSetLibraryView = defineAgentTool({
  name: "binrom_set_library_view",
  title: "Change the library view",
  description: "Change what the library page shows: filters, sort, page, page size, grid or list. Returns the documents now on screen.",
  inputSchema: s.object({
    ...libraryQuery,
    clearFilters: s.boolean({ description: "Start from no filters, as Clear does; filters given here then apply" }),
    page: s.integer({ minimum: 1 }),
    pageSize: s.enumOf(PAGE_SIZE_OPTIONS.map(String) as [string, ...string[]]),
    view: s.enumOf(["grid", "list"]),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const binromOpenDocument = defineAgentTool({
  name: "binrom_open_document",
  title: "Open a document",
  description: "Open a document in the editor, the Character Editor or its export, as the card's menu does.",
  inputSchema: s.object(
    {
      id: DOC_REF,
      in: s.enumOf(["editor", "character-editor", "export"], { description: "editor (default), character-editor (character ROMs only), or export" }),
    },
    { required: ["id"] },
  ),
  effect: "navigate",
});

export const binromUpdateDocument = defineAgentTool({
  name: "binrom_update_document",
  title: "Change a document's details",
  description: "Rename a document, pin it, or change its details, as Rename, Pin and Edit Metadata do. Character ROMs are changed in their own editor.",
  inputSchema: s.object(
    {
      id: DOC_REF,
      name: s.string({ minLength: 1, maxLength: 200 }),
      description: s.string({ maxLength: 2000 }),
      manufacturer: s.string({ maxLength: 100 }),
      system: s.string({ maxLength: 100 }),
      chip: s.string({ maxLength: 100 }),
      locale: s.string({ maxLength: 100 }),
      source: s.string({ maxLength: 200, description: 'Where it came from (blank means "yourself")' }),
      tags: NAMES("Replaces the tags"),
      pinned: s.boolean(),
    },
    { required: ["id"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const binromDuplicateDocument = defineAgentTool({
  name: "binrom_duplicate_document",
  title: "Duplicate a document",
  description: "Copy a document or character ROM into a new binary document, as Duplicate does. Opens it unless open is false.",
  inputSchema: s.object(
    {
      id: DOC_REF,
      name: s.string({ minLength: 1, maxLength: 200, description: 'The copy\'s name (default "<name> (Copy)")' }),
      open: s.boolean({ description: "Open the copy in the editor (default true)" }),
    },
    { required: ["id"] },
  ),
  effect: "edit",
});

export const binromDeleteDocuments = defineAgentTool({
  name: "binrom_delete_documents",
  title: "Delete documents",
  description: "Delete binary documents from the library; the user confirms first. Character ROMs are deleted in the Character Editor.",
  inputSchema: s.object({ ids: s.array(DOC_REF, { minItems: 1, maxItems: 100 }) }, { required: ["ids"] }),
  effect: "destructive",
  confirm: ({ ids }) => ({
    title: ids.length === 1 ? "Delete this document?" : `Delete ${ids.length} documents?`,
    message: "They are removed from this browser, and undo cannot bring them back.",
    confirmLabel: "Delete",
  }),
});

export const binromOpenFile = defineAgentTool({
  name: "binrom_open_file",
  title: "Open a file in the editor",
  description: "Open a ROM file in the editor without saving it to the library first, as Open File does. Returns where it is going.",
  inputSchema: s.object({ file: fileArgument("The ROM file, up to 16 MB") }, { required: ["file"] }),
  effect: "navigate",
});

export const LIBRARY_SPECS = [
  binromListDocuments,
  binromSetLibraryView,
  binromOpenDocument,
  binromUpdateDocument,
  binromDuplicateDocument,
  binromDeleteDocuments,
  binromOpenFile,
  binromGoTo,
] as const;

export const AGENT_SURFACES = {
  "/tools/binary-rom-editor": LIBRARY_SPECS,
} satisfies AgentSurfaces;
