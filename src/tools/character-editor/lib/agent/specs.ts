/**
 * The Character ROM Editor's agent tools.
 *
 * What can be lost is in the library: deleting a character set, which the
 * user confirms. Changing a set's details, pinning it and duplicating it are
 * as easily undone as done.
 *
 * @module tools/character-editor/lib/agent/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { PAGE_SIZE_OPTIONS } from "@/core/lib/pagination/paginationUtils";
import type { OriginFilterValue, SortField } from "@/tools/character-editor/lib/library/filters";

const ORIGINS = ["built-in", "created", "binary", "text", "font", "image", "shared", "copied"] as const satisfies readonly OriginFilterValue[];
const SORT_FIELDS = [
  "name",
  "description",
  "source",
  "updatedAt",
  "createdAt",
  "width",
  "height",
  "size",
  "characters",
  "manufacturer",
  "system",
  "chip",
  "locale",
] as const satisfies readonly SortField[];

/** A set by the id charrom_list_sets gives, or by its exact name. */
const SET_REF = s.string({ minLength: 1, maxLength: 200, description: "The set's id, or its exact name" });
const NAMES = (description: string) => s.array(s.string({ minLength: 1, maxLength: 100 }), { maxItems: 50, description });
const DIMENSIONS = (description: string) => s.array(s.integer({ minimum: 1, maximum: 64 }), { maxItems: 64, description });

export const CHARROM_PAGES = ["library", "add", "import", "import-binary", "import-image", "import-font", "import-bdf", "import-psf", "import-text", "export-all"] as const;

export const charromGoTo = defineAgentTool({
  name: "charrom_go_to",
  title: "Open a Character ROM Editor page",
  description: "Open the Character ROM Editor's library, its New page, an importer, or Export All. Returns where it is going.",
  inputSchema: s.object({ page: s.enumOf(CHARROM_PAGES) }, { required: ["page"] }),
  effect: "navigate",
});

/** What narrows and orders the library, shared by the list and the view. */
const libraryQuery = {
  search: s.string({ maxLength: 200, description: "Words in a set's name or details" }),
  widths: DIMENSIONS("Character widths to include, in pixels"),
  heights: DIMENSIONS("Character heights to include, in pixels"),
  characterCounts: s.array(s.integer({ minimum: 1 }), { maxItems: 50, description: "Numbers of characters to include" }),
  manufacturers: NAMES("Manufacturers to include"),
  systems: NAMES("Systems to include"),
  chips: NAMES("Chips to include"),
  locales: NAMES("Locales to include"),
  tags: NAMES("Tags to include"),
  sources: NAMES("Sources to include"),
  pinned: s.enumOf(["pinned", "not-pinned", "any"]),
  origin: s.array(s.enumOf(ORIGINS), { description: "Built in, or how a set came to be" }),
  sort: s.enumOf(SORT_FIELDS),
  direction: s.enumOf(["asc", "desc"]),
  clearFilters: s.boolean({ description: "Start from no filters; filters given here still apply" }),
};

export const charromListSets = defineAgentTool({
  name: "charrom_list_sets",
  title: "List the character sets",
  description: "List the library's character sets, filtered and sorted like the library page. Returns each one's id and details.",
  inputSchema: s.object({
    ...libraryQuery,
    filterValues: s.boolean({ description: "Also return the values each filter can take" }),
    offset: s.integer({ minimum: 0 }),
    limit: s.integer({ minimum: 1, maximum: 100, description: "Sets to return (default 50)" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const charromSetLibraryView = defineAgentTool({
  name: "charrom_set_library_view",
  title: "Change the library view",
  description: "Change what the library page shows: filters, sort, page, page size, grid or list. Returns the sets now on screen.",
  inputSchema: s.object({
    ...libraryQuery,
    page: s.integer({ minimum: 1 }),
    pageSize: s.enumOf(PAGE_SIZE_OPTIONS.map(String) as [string, ...string[]]),
    view: s.enumOf(["grid", "list"]),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const charromOpenSet = defineAgentTool({
  name: "charrom_open_set",
  title: "Open a character set",
  description: "Open sets in the editor, or in the ROM Export wizard, as Edit, Export and Export Selected do. Returns where it is going.",
  inputSchema: s.object(
    { ids: s.array(SET_REF, { minItems: 1, maxItems: 100, description: "One set for the editor; any number for export" }), in: s.enumOf(["editor", "export"]) },
    { required: ["ids", "in"] },
  ),
  effect: "navigate",
});

export const charromUpdateSet = defineAgentTool({
  name: "charrom_update_set",
  title: "Change a set's details",
  description: "Rename a set, pin it, or change its details, as Rename, Pin and Edit Metadata do. Built-in sets can only be pinned.",
  inputSchema: s.object(
    {
      id: SET_REF,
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

export const charromDuplicateSet = defineAgentTool({
  name: "charrom_duplicate_set",
  title: "Duplicate a set",
  description: "Copy a character set into a new one, as Duplicate does. Opens the copy in the editor unless open is false.",
  inputSchema: s.object(
    {
      id: SET_REF,
      name: s.string({ minLength: 1, maxLength: 200, description: 'The copy\'s name (default "<name> (Copy)")' }),
      open: s.boolean({ description: "Open the copy in the editor (default true)" }),
    },
    { required: ["id"] },
  ),
  effect: "edit",
});

export const charromDeleteSets = defineAgentTool({
  name: "charrom_delete_sets",
  title: "Delete character sets",
  description: "Delete character sets from the library, as Delete and Delete Selected do. Built-in sets cannot be deleted.",
  inputSchema: s.object({ ids: s.array(SET_REF, { minItems: 1, maxItems: 100 }) }, { required: ["ids"] }),
  effect: "destructive",
  confirm: ({ ids }) => ({
    title: ids.length === 1 ? "Delete this character set?" : `Delete ${ids.length} character sets?`,
    message: "They are removed from this browser, and undo cannot bring them back.",
    confirmLabel: "Delete",
  }),
});

export const LIBRARY_SPECS = [
  charromListSets,
  charromSetLibraryView,
  charromOpenSet,
  charromUpdateSet,
  charromDuplicateSet,
  charromDeleteSets,
  charromGoTo,
] as const;

export const AGENT_SURFACES = {
  "/tools/character-rom-editor": LIBRARY_SPECS,
} satisfies AgentSurfaces;
