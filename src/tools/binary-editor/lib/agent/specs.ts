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
import { downloadArgument, fileArgument, pageArguments } from "@/core/agent/lib/files";
import { deleteConfirm, directionArgument, entityDetailsArguments, libraryViewArguments, listPageArguments, namesArgument, pinnedArgument } from "@/core/agent/lib/libraryArguments";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import type { AssemblyNumberFormat, AssemblySyntax, CArrayDataType, ExportFormat, SRecordFormat } from "@/tools/binary-editor/lib/export/formats";
import type { ImportFormat } from "@/tools/binary-editor/lib/import/formats";
import type { DateRangeFilter, FileSizeRange } from "@/tools/binary-editor/lib/library/filters";
import { SORT_FIELDS } from "@/tools/binary-editor/lib/library/filters";
import { FILL_PATTERNS, MAX_NEW_FILE_SIZE } from "@/tools/binary-editor/lib/library/newDocuments";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";
import { formatFileSize } from "@/core/lib/utils/formatting";
import type { DocumentOrigin } from "@/tools/binary-editor/lib/types";

const ORIGINS = ["uploaded", "created", "character-editor", "shared"] as const satisfies readonly DocumentOrigin[];
const FILE_SIZES = ["0-1kb", "1-4kb", "4-8kb", "8-16kb", "16kb-1mb", "1mb+"] as const satisfies readonly FileSizeRange[];
const DATE_RANGES = ["today", "this-week", "this-month", "older"] as const satisfies readonly DateRangeFilter[];
export const AGENT_EXPORT_FORMATS = ["binary", "intel-hex", "s-record", "c-array", "assembly"] as const satisfies readonly ExportFormat[];
const C_DATA_TYPES = ["uint8_t", "unsigned char", "char", "uint16_t", "uint32_t"] as const satisfies readonly CArrayDataType[];
const ASM_SYNTAXES = ["generic", "intel", "motorola", "6502", "z80"] as const satisfies readonly AssemblySyntax[];
const ASM_NUMBER_FORMATS = ["hex", "decimal", "binary"] as const satisfies readonly AssemblyNumberFormat[];
const SRECORD_FORMATS = ["S19", "S28", "S37"] as const satisfies readonly SRecordFormat[];
export const AGENT_IMPORT_FORMATS = ["auto", "binary", "intel-hex", "s-record", "c-array", "assembly", "hex-dump"] as const satisfies readonly ImportFormat[];

/** A document by the id binrom_list_documents gives, or by its exact name. */
const DOC_REF = s.string({ minLength: 1, maxLength: 200, description: "The document's id, or its exact name" });

/** A document's details, as Edit Metadata and the New page's first step take them. */
const DETAILS = entityDetailsArguments;

/** The pages `binrom_go_to` opens. */
export const BINROM_PAGES = ["library", "add", "import", "compare", "export-all"] as const;

export const binromGoTo = defineAgentTool({
  name: "binrom_go_to",
  title: "Open a Binary ROM Editor page",
  description: "Open the Binary ROM Editor's library, its New page, its Import page, Compare or Export All. Returns where it is going.",
  inputSchema: s.object({ page: s.enumOf(BINROM_PAGES) }, { required: ["page"] }),
  effect: "navigate",
  untrustedOutput: false,
});

/** What narrows and orders the library, shared by the list and the view. */
const libraryQuery = {
  search: s.string({ maxLength: 200, description: "Words in a document's name or details" }),
  origin: s.array(s.enumOf(ORIGINS), { description: "How documents came to be: uploaded, created, from the Character ROM Editor, or shared" }),
  fileSize: s.array(s.enumOf(FILE_SIZES)),
  updated: s.array(s.enumOf(DATE_RANGES)),
  tags: namesArgument("Tags to include"),
  manufacturers: namesArgument("Manufacturers to include"),
  systems: namesArgument("Systems to include"),
  chips: namesArgument("Chips to include"),
  locales: namesArgument("Locales to include"),
  sources: namesArgument("Sources to include"),
  pinned: pinnedArgument,
  sort: s.enumOf(SORT_FIELDS),
  direction: directionArgument,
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
    recent: s.boolean({ description: "Only the documents opened lately, most recent first, as the library's Recently opened strip; filters and sort do not apply" }),
    ...listPageArguments("Documents"),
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
    ...libraryViewArguments,
    clearRecent: s.boolean({ description: "Forget the documents opened lately, as the Recently opened strip's Clear does" }),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const binromOpenDocument = defineAgentTool({
  name: "binrom_open_document",
  title: "Open a document",
  description: "Open a document in the editor, the Character ROM Editor or its export, as the card's menu does.",
  inputSchema: s.object(
    {
      id: DOC_REF,
      in: s.enumOf(["editor", "character-editor", "export"], { description: "editor (default), character-editor (character ROMs only), or export" }),
    },
    { required: ["id"] },
  ),
  effect: "navigate",
  untrustedOutput: true,
});

export const binromUpdateDocument = defineAgentTool({
  name: "binrom_update_document",
  title: "Change a document's details",
  description: "Rename a document, pin it, or change its details, as Rename, Pin and Edit Metadata do. Character ROMs are changed in their own editor.",
  inputSchema: s.object(
    {
      id: DOC_REF,
      name: s.string({ minLength: 1, maxLength: 200 }),
      ...DETAILS,
      tags: namesArgument("Replaces the tags"),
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
  untrustedOutput: true,
});

export const binromDeleteDocuments = defineAgentTool({
  name: "binrom_delete_documents",
  title: "Delete documents",
  description: "Delete binary documents from the library; the user confirms first. Character ROMs are deleted in the Character ROM Editor.",
  inputSchema: s.object({ ids: s.array(DOC_REF, { minItems: 1, maxItems: 100 }) }, { required: ["ids"] }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: deleteConfirm("document", "documents"),
});

export const binromOpenFile = defineAgentTool({
  name: "binrom_open_file",
  title: "Open a file in the editor",
  description:
    "Open a ROM file in the editor, as Open File does. Returns where it is going. A file of up to 3 MB opens without being saved to the library; a larger one is saved first and opens from there (`id`). An Intel HEX or S-record file opens as the bytes it describes (`decodedFrom`).",
  inputSchema: s.object({ file: fileArgument(`The ROM file, up to ${formatFileSize(MAX_FILE_SIZE)}`) }, { required: ["file"] }),
  effect: "navigate",
  untrustedOutput: true,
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

export const binromCreateDocument = defineAgentTool({
  name: "binrom_create_document",
  title: "Create a document",
  description:
    "Create a binary document, empty or copied from another, as the New page does. Opens it in the editor; fill and size apply to an empty one.",
  inputSchema: s.object(
    {
      name: s.string({ minLength: 1, maxLength: 200 }),
      ...DETAILS,
      tags: namesArgument("Tags"),
      size: s.integer({ minimum: 1, maximum: MAX_NEW_FILE_SIZE, description: `Bytes, up to ${formatFileSize(MAX_NEW_FILE_SIZE)} (default 4096)` }),
      fill: s.enumOf(FILL_PATTERNS, { description: "zero (0x00), ff, aa, 55 or random (default zero)" }),
      copyFrom: s.string({ minLength: 1, maxLength: 200, description: "A document's id or exact name, from binrom_list_copy_sources, to copy instead" }),
    },
    { required: ["name"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const binromListCopySources = defineAgentTool({
  name: "binrom_list_copy_sources",
  title: "List documents to copy",
  description: "List the documents a new one can copy, searched by name or description as the New page does.",
  inputSchema: s.object({
    search: s.string({ maxLength: 200 }),
    ...listPageArguments("Documents"),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const binromImportFile = defineAgentTool({
  name: "binrom_import_file",
  title: "Import a file",
  description:
    "Parse a ROM file and save it to the library, as Import to Library does. Takes raw, Intel HEX, S-record, C array, assembly or a hex dump (xxd, or ADDR: bytes); returns its id and warnings.",
  inputSchema: s.object(
    {
      file: fileArgument(`The file to import, up to ${formatFileSize(MAX_FILE_SIZE)}`),
      format: s.enumOf(AGENT_IMPORT_FORMATS, { description: "The file's format (default auto: by extension and content)" }),
      name: s.string({ maxLength: 200, description: "The document's name (default: the file's name)" }),
    },
    { required: ["file"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const binromGetShared = defineAgentTool({
  name: "binrom_get_shared",
  title: "Read the shared binary",
  description: "Read the binary a share link carries: name, description, size, checksum and the page's hex preview.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const binromSaveShared = defineAgentTool({
  name: "binrom_save_shared",
  title: "Save the shared binary",
  description: "Save the shared binary to the library and open it in the editor, as Save to Library does.",
  inputSchema: s.object({}),
  effect: "edit",
  untrustedOutput: true,
});

export const binromExportShared = defineAgentTool({
  name: "binrom_export_shared",
  title: "Download the shared binary",
  description: "Return the shared binary's bytes, as Download does. Inline up to 64 KB; saved as a file with download.",
  inputSchema: s.object({ download: downloadArgument }),
  effect: "export",
  untrustedOutput: true,
});

export const binromCompareFiles = defineAgentTool({
  name: "binrom_compare_files",
  title: "Compare two files",
  description: "Load, swap or clear the two files the Compare page compares, as its drop zones and buttons do. Returns the summary.",
  inputSchema: s.object({
    original: fileArgument(`The original file, up to ${formatFileSize(MAX_FILE_SIZE)}`),
    modified: fileArgument(`The modified file, up to ${formatFileSize(MAX_FILE_SIZE)}`),
    swap: s.boolean({ description: "Swap the two files, after loading any given" }),
    clear: s.boolean({ description: "Remove both files; nothing else may be given" }),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const binromGetDifferences = defineAgentTool({
  name: "binrom_get_differences",
  title: "List the differences",
  description: "List the regions where the two compared files differ, with each side's bytes.",
  inputSchema: s.object({
    offset: s.integer({ minimum: 0, description: "Regions to skip" }),
    limit: s.integer({ minimum: 1, maximum: 200, description: "Regions to return (default 50)" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const binromSetCompareView = defineAgentTool({
  name: "binrom_set_compare_view",
  title: "Move through the differences",
  description: "Show a difference or a byte in the Compare page's panes, as its navigation, F7 and a click do.",
  inputSchema: s.object({
    step: s.enumOf(["first", "previous", "next", "last"]),
    region: s.integer({ minimum: 0, description: "A region's index, from binrom_get_differences" }),
    offset: s.integer({ minimum: 0, description: "A byte's offset" }),
  }),
  effect: "view",
  untrustedOutput: false,
});

const BYTES_PER_LINE = s.integer({ minimum: 1, maximum: 32 });
const START_ADDRESS = s.integer({ minimum: 0, maximum: 0xffffffff, description: "The address of the first byte" });

export const binromGetExport = defineAgentTool({
  name: "binrom_get_export",
  title: "Read the export",
  description:
    "Read what the Export page will build: document, format, file name, the format's options and preview. `problem` is there in place of a preview when the settings build no file, and says why.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const binromSetExportOptions = defineAgentTool({
  name: "binrom_set_export_options",
  title: "Set the export options",
  description:
    "Choose the export format, the file name and the format's options, as the Export page's controls do. Choosing a format swaps the file's extension.",
  inputSchema: s.object({
    format: s.enumOf(AGENT_EXPORT_FORMATS),
    filename: s.string({ minLength: 1, maxLength: 200 }),
    cArray: s.object({
      arrayName: s.string({ minLength: 1, maxLength: 100 }),
      dataType: s.enumOf(C_DATA_TYPES),
      endian: s.enumOf(["little", "big"], { description: "Byte order of uint16_t and uint32_t elements" }),
      bytesPerLine: BYTES_PER_LINE,
      uppercase: s.boolean(),
      includeSize: s.boolean(),
      usePragmaOnce: s.boolean(),
      addConst: s.boolean(),
    }),
    assembly: s.object({
      label: s.string({ minLength: 1, maxLength: 100 }),
      syntax: s.enumOf(ASM_SYNTAXES),
      numberFormat: s.enumOf(ASM_NUMBER_FORMATS),
      bytesPerLine: BYTES_PER_LINE,
      startAddress: START_ADDRESS,
      uppercase: s.boolean(),
      includeSize: s.boolean(),
      includeComments: s.boolean(),
    }),
    intelHex: s.object({ startAddress: START_ADDRESS, bytesPerLine: BYTES_PER_LINE }),
    sRecord: s.object({
      format: s.enumOf(SRECORD_FORMATS, { description: "Until one is chosen, the smallest whose addresses reach the data's last byte" }),
      startAddress: START_ADDRESS,
      bytesPerLine: BYTES_PER_LINE,
    }),
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const binromExportDocument = defineAgentTool({
  name: "binrom_export_document",
  title: "Export the document",
  description:
    "Build the export file, as Export File does. Text formats come back as paged text (what Copy copies); binary inline up to 64 KB, or saved with download. `invalid-input` when the chosen S-Record format's addresses stop short of the data.",
  inputSchema: s.object({ download: downloadArgument, ...pageArguments }),
  effect: "export",
  untrustedOutput: true,
});

export const binromOpenEditor = defineAgentTool({
  name: "binrom_open_editor",
  title: "Back to the editor",
  description: "Open the exported document in the editor, as Back to Editor does.",
  inputSchema: s.object({}),
  effect: "navigate",
  untrustedOutput: true,
});

export const binromExportDocuments = defineAgentTool({
  name: "binrom_export_documents",
  title: "Export documents",
  description: "Build Export All's JSON file of documents, as stored. Comes back as paged text, or saved with download.",
  inputSchema: s.object({
    ids: s.array(DOC_REF, { minItems: 1, maxItems: 1000, description: "The documents to export" }),
    all: s.boolean({ description: "Export every document the page's filters show, as Select All does" }),
    download: downloadArgument,
    ...pageArguments,
  }),
  effect: "export",
  untrustedOutput: true,
});

export const ADD_SPECS = [binromCreateDocument, binromListCopySources, binromGoTo] as const;
export const IMPORT_SPECS = [binromImportFile, binromGoTo] as const;
export const SHARED_SPECS = [binromGetShared, binromSaveShared, binromExportShared, binromGoTo] as const;
export const EXPORT_SPECS = [binromGetExport, binromSetExportOptions, binromExportDocument, binromOpenEditor, binromGoTo] as const;
export const COMPARE_SPECS = [binromCompareFiles, binromGetDifferences, binromSetCompareView, binromGoTo] as const;
export const EXPORT_ALL_SPECS = [binromListDocuments, binromExportDocuments, binromGoTo] as const;

export const AGENT_SURFACES = {
  "/tools/binary-rom-editor": LIBRARY_SPECS,
  "/tools/binary-rom-editor/add": ADD_SPECS,
  "/tools/binary-rom-editor/import": IMPORT_SPECS,
  "/tools/binary-rom-editor/shared": SHARED_SPECS,
  "/tools/binary-rom-editor/compare": COMPARE_SPECS,
  "/tools/binary-rom-editor/export": EXPORT_SPECS,
  "/tools/binary-rom-editor/export-all": EXPORT_ALL_SPECS,
} satisfies AgentSurfaces;
