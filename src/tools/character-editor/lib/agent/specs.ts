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
import { downloadArgument, pageArguments } from "@/core/agent/lib/files";
import { defineAgentTool } from "@/core/agent/lib/types";
import type { AnchorPoint } from "@/core/lib/grid/types";
import { PAGE_SIZE_OPTIONS } from "@/core/lib/pagination/paginationUtils";
import type { OriginFilterValue, SortField } from "@/tools/character-editor/lib/library/filters";
import {
  charromImportBdf,
  charromImportBinary,
  charromImportFont,
  charromImportImage,
  charromImportPsf,
  charromImportText,
} from "@/tools/character-editor/lib/agent/importSpecs";
import * as edit from "@/tools/character-editor/lib/agent/editSpecs";
import { MAX_NEW_CHARACTERS, MAX_NEW_DIMENSION } from "@/tools/character-editor/lib/library/newSets";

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
  untrustedOutput: false,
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
  untrustedOutput: false,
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
  untrustedOutput: false,
});

export const charromDeleteSets = defineAgentTool({
  name: "charrom_delete_sets",
  title: "Delete character sets",
  description: "Delete character sets from the library, as Delete and Delete Selected do. Built-in sets cannot be deleted.",
  inputSchema: s.object({ ids: s.array(SET_REF, { minItems: 1, maxItems: 100 }) }, { required: ["ids"] }),
  effect: "destructive",
  untrustedOutput: false,
  confirm: ({ ids }) => ({
    title: ids.length === 1 ? "Delete this character set?" : `Delete ${ids.length} character sets?`,
    message: "They are removed from this browser, and undo cannot bring them back.",
    confirmLabel: "Delete",
  }),
});

const ANCHORS = ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"] as const satisfies readonly AnchorPoint[];
const DETAILS = {
  description: s.string({ maxLength: 2000 }),
  manufacturer: s.string({ maxLength: 100 }),
  system: s.string({ maxLength: 100 }),
  chip: s.string({ maxLength: 100 }),
  locale: s.string({ maxLength: 100 }),
  source: s.string({ maxLength: 200, description: 'Where it came from (blank means "yourself")' }),
  tags: NAMES("Tags"),
};

export const charromCreateSet = defineAgentTool({
  name: "charrom_create_set",
  title: "Create a character set",
  description: "Create a character set, blank or copied from another, and open it in the editor. As the New page does; a copy is resized from the anchor.",
  inputSchema: s.object(
    {
      name: s.string({ minLength: 1, maxLength: 200 }),
      ...DETAILS,
      width: s.integer({ minimum: 1, maximum: MAX_NEW_DIMENSION, description: "Pixels (default 8, or the copy's)" }),
      height: s.integer({ minimum: 1, maximum: MAX_NEW_DIMENSION, description: "Pixels (default 8, or the copy's)" }),
      characters: s.integer({ minimum: 1, maximum: MAX_NEW_CHARACTERS, description: "How many blank characters (default 256)" }),
      copyFrom: SET_REF,
      anchor: s.enumOf(ANCHORS, { description: "Where a resized copy keeps its pixels: t/m/b and l/c/r (default tl)" }),
    },
    { required: ["name"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const charromListCopySources = defineAgentTool({
  name: "charrom_list_copy_sources",
  title: "List sets to copy",
  description: "List the character sets a new one can copy, searched by name or description as the New page does.",
  inputSchema: s.object({
    search: s.string({ maxLength: 200 }),
    offset: s.integer({ minimum: 0 }),
    limit: s.integer({ minimum: 1, maximum: 100, description: "Sets to return (default 50)" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const charromGetShared = defineAgentTool({
  name: "charrom_get_shared",
  title: "Read the shared set",
  description: "Read the character set a share link carries: its name, size and glyphs as rows of # and .",
  inputSchema: s.object({
    offset: s.integer({ minimum: 0, description: "First character to return" }),
    limit: s.integer({ minimum: 0, maximum: 256, description: "Characters to return (default 16)" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const charromSaveShared = defineAgentTool({
  name: "charrom_save_shared",
  title: "Save the shared set",
  description: "Save the shared character set to the library and open it in the editor, as Import to Library does.",
  inputSchema: s.object({ name: s.string({ maxLength: 200, description: "The name to save it under (default: the link's)" }) }),
  effect: "edit",
  untrustedOutput: true,
});

export const charromExportSets = defineAgentTool({
  name: "charrom_export_sets",
  title: "Export character sets",
  description: "Build Export All's JSON file of character sets, as stored. Comes back as paged text, or saved with download.",
  inputSchema: s.object({
    ids: s.array(SET_REF, { minItems: 1, maxItems: 1000, description: "The sets to export" }),
    all: s.boolean({ description: "Export every set the page's filters show, as Select All does" }),
    download: downloadArgument,
    ...pageArguments,
  }),
  effect: "export",
  untrustedOutput: true,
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

export const ADD_SPECS = [charromCreateSet, charromListCopySources, charromGoTo] as const;
export const IMPORT_HUB_SPECS = [charromGoTo] as const;
export const SHARED_SPECS = [charromGetShared, charromSaveShared, charromGoTo] as const;
export const EXPORT_ALL_SPECS = [charromListSets, charromExportSets, charromGoTo] as const;

export const IMPORT_BINARY_SPECS = [charromImportBinary, charromGoTo] as const;
export const IMPORT_TEXT_SPECS = [charromImportText, charromGoTo] as const;
export const IMPORT_BDF_SPECS = [charromImportBdf, charromGoTo] as const;
export const IMPORT_PSF_SPECS = [charromImportPsf, charromGoTo] as const;
export const IMPORT_FONT_SPECS = [charromImportFont, charromGoTo] as const;
export const IMPORT_IMAGE_SPECS = [charromImportImage, charromGoTo] as const;

/** The editor's tools for characters and the view. The library's list finds sets to copy from or overlay. */
export const EDIT_CHARACTER_SPECS = [
  edit.charromGetSet,
  edit.charromReadCharacters,
  edit.charromSelectCharacters,
  edit.charromSetCharacters,
  edit.charromTransformCharacters,
  edit.charromEditCharacters,
  edit.charromAddFromSet,
  edit.charromPasteBytes,
  edit.charromResizeSet,
  edit.charromSetView,
  edit.charromPreviewText,
  edit.charromFindSimilar,
  charromListSets,
  charromGoTo,
] as const;

/** The editor's tools for the open set as a document. The library's set tools act on it alone. */
export const EDIT_DOCUMENT_SPECS = [
  edit.charromSaveSet,
  edit.charromSaveSetAs,
  charromUpdateSet,
  charromDuplicateSet,
  charromDeleteSets,
  charromOpenSet,
  edit.charromResetSet,
  edit.charromGetHistory,
  edit.charromMoveHistory,
  edit.charromClearHistory,
  edit.charromListSnapshots,
  edit.charromCreateSnapshot,
  edit.charromRestoreSnapshot,
  edit.charromRenameSnapshot,
  edit.charromDeleteSnapshot,
  edit.charromListNotes,
  edit.charromSetNote,
  edit.charromDeleteNote,
  edit.charromShareSet,
  edit.charromRecoverChanges,
] as const;

export const EDIT_SPECS = [...EDIT_CHARACTER_SPECS, ...EDIT_DOCUMENT_SPECS] as const;

export const AGENT_SURFACES = {
  "/tools/character-rom-editor": LIBRARY_SPECS,
  "/tools/character-rom-editor/add": ADD_SPECS,
  "/tools/character-rom-editor/edit": EDIT_SPECS,
  "/tools/character-rom-editor/import": IMPORT_HUB_SPECS,
  "/tools/character-rom-editor/import/binary": IMPORT_BINARY_SPECS,
  "/tools/character-rom-editor/import/text": IMPORT_TEXT_SPECS,
  "/tools/character-rom-editor/import/bdf": IMPORT_BDF_SPECS,
  "/tools/character-rom-editor/import/psf": IMPORT_PSF_SPECS,
  "/tools/character-rom-editor/import/font": IMPORT_FONT_SPECS,
  "/tools/character-rom-editor/import/image": IMPORT_IMAGE_SPECS,
  "/tools/character-rom-editor/shared": SHARED_SPECS,
  "/tools/character-rom-editor/export-all": EXPORT_ALL_SPECS,
} satisfies AgentSurfaces;
