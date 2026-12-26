/**
 * The Files page's agent tools.
 *
 * Files holds what every tool has saved, so deleting is the one change
 * that cannot be taken back: it always asks the user, as the page does.
 * Renaming, locking and pinning are as easily undone as done.
 *
 * @module tools/files/lib/agent/specs
 */

import { deleteNodeQuestion } from "@/tools/files/lib/deleteQuestion";
import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument, pageArguments } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { VFS_FILE_TYPES } from "@/core/vfs/lib/fileTypes";
import { basenameOf } from "@/core/vfs/lib/path";

const TYPE_IDS = VFS_FILE_TYPES.map((type) => type.id) as [string, ...string[]];
const TYPES = `${VFS_FILE_TYPES.map((type) => `${type.id} (${type.label})`).join(", ")}`;

const path = (description: string) => s.string({ minLength: 1, maxLength: 1024, description });

/** How many items one listing returns at most. */
export const MAX_LISTED = 200;

const listing = {
  offset: s.integer({ minimum: 0, description: "The first item to return (default 0)" }),
  limit: s.integer({ minimum: 1, maximum: MAX_LISTED, description: `How many to return (default and most ${MAX_LISTED})` }),
};

export const filesListFolder = defineAgentTool({
  name: "files_list_folder",
  title: "List a folder",
  description: "List a folder's contents, folders first, as the browser shows them. Each item's name, kind, type, size, date and flags.",
  inputSchema: s.object({ path: path("The folder, such as / or /Character ROMs"), ...listing }, { required: ["path"] }),
  effect: "read",
  untrustedOutput: true,
});

export const filesSearchFiles = defineAgentTool({
  name: "files_search_files",
  title: "Search every folder",
  description: "Search every folder by name and type, newest first, as the search bar does. Returns each match with its path.",
  inputSchema: s.object({
    name: s.string({ maxLength: 255, description: "Part of the name, in any case" }),
    type: s.enumOf(TYPE_IDS, { description: `Only files of this type: ${TYPES}` }),
    ...listing,
  }),
  effect: "read",
  untrustedOutput: true,
});

export const filesGetItem = defineAgentTool({
  name: "files_get_item",
  title: "Read an item's details",
  description: "Read a file's or folder's details, as the side panel shows them. Kind, size, date, built in, locked, pinned, the tool that opens it, and whether that tool loads the file (loadsFile).",
  inputSchema: s.object({ path: path("The file or folder") }, { required: ["path"] }),
  effect: "read",
  untrustedOutput: true,
});

export const filesSetView = defineAgentTool({
  name: "files_set_view",
  title: "Change what the page shows",
  description: "Show a folder, select an item, or search, as the browser, the list and the search bar do. An empty query and no type end the search.",
  inputSchema: s.object({
    folder: path("The folder to show"),
    select: path("The item to select and show in the side panel"),
    query: s.string({ maxLength: 255, description: "The search bar's text" }),
    type: s.enumOf([...TYPE_IDS, "any"], { description: "The search bar's type, or any" }),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const filesCreateFolder = defineAgentTool({
  name: "files_create_folder",
  title: "Create a folder",
  description: "Create a folder, as New folder does. Fails if something already has that name.",
  inputSchema: s.object({ path: path("The new folder's path, such as /Character ROMs/Fonts") }, { required: ["path"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const filesRenameItem = defineAgentTool({
  name: "files_rename_item",
  title: "Rename an item",
  description: "Rename a file or folder in its folder, as Rename does. Built-in items cannot be renamed, and a name in use is refused.",
  inputSchema: s.object({ path: path("The file or folder"), name: s.string({ minLength: 1, maxLength: 255, description: "The new name" }) }, { required: ["path", "name"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const filesDeleteItem = defineAgentTool({
  name: "files_delete_item",
  title: "Delete an item",
  description: "Delete a file, or a folder with everything in it, as Delete does; the user confirms first. Built-in and locked items are refused.",
  inputSchema: s.object({ path: path("The file or folder") }, { required: ["path"] }),
  effect: "destructive",
  untrustedOutput: true,
  // The page's binding asks of a file or of a folder, whichever the path names; this is for a path not looked at.
  confirm: ({ path: target }) => deleteNodeQuestion({ name: basenameOf(target), path: target }),
});

export const filesSetFlags = defineAgentTool({
  name: "files_set_flags",
  title: "Lock or pin an item",
  description: "Lock a file against changes, or pin a file or folder, as the side panel's Lock and Pin do. Built-in files cannot be locked.",
  inputSchema: s.object({ path: path("The file or folder"), locked: s.boolean(), pinned: s.boolean() }, { required: ["path"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const filesMoveItem = defineAgentTool({
  name: "files_move_item",
  title: "Move a file or folder",
  description: "Move a file or folder into another folder, as Move does. A folder goes with what it holds. Nothing there is replaced: an item of the same name in that folder refuses the move. Built-in and locked files stay where they are.",
  inputSchema: s.object({ path: path("The file or folder to move"), to: path("The folder to move it into") }, { required: ["path", "to"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const filesDuplicateItem = defineAgentTool({
  name: "files_duplicate_item",
  title: "Duplicate a file or folder",
  description: "Copy a file or folder beside itself, as Duplicate does. A folder is copied with everything in it. The copy is named \"<name> (Copy)\" unless name says otherwise, and is the user's own, unlocked, whatever the original was.",
  inputSchema: s.object(
    { path: path("The file or folder to copy"), name: s.string({ minLength: 1, maxLength: 255, description: "The copy's name (default: \"<name> (Copy)\"); refused when taken" }) },
    { required: ["path"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const filesUploadFile = defineAgentTool({
  name: "files_upload_file",
  title: "Upload a file",
  description: `Store a new file in a folder, as Upload does. It never replaces a file that is there. The type is proposed from the name and the folder; an extension several types use (.bin, .rom, .json) needs type. A text or JSON type takes only a file that is one. Types: ${TYPES}`,
  inputSchema: s.object(
    {
      folder: path("The folder to store it in"),
      file: fileArgument("The file"),
      name: s.string({ minLength: 1, maxLength: 255, description: "The name to store it under (default: the file's own)" }),
      type: s.enumOf([...TYPE_IDS, "none"], { description: "What the file is (default: proposed from its name and folder); none for no type" }),
      width: s.integer({ minimum: 1, maximum: 64, description: "character-rom: a character's width in pixels (default 8)" }),
      height: s.integer({ minimum: 1, maximum: 64, description: "character-rom: a character's height in pixels (default 8)" }),
    },
    { required: ["folder", "file"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const filesSetType = defineAgentTool({
  name: "files_set_type",
  title: "Change a file's type",
  description: `Say what a file is, as Change Type does; the type decides which tool opens it. Only a type that holds the same kind of data fits: bytes, text or JSON. Built-in and locked files keep theirs. Types: ${TYPES}`,
  inputSchema: s.object(
    { path: path("The file"), type: s.enumOf([...TYPE_IDS, "none"], { description: "The type to give it; none for no type, which no tool opens" }) },
    { required: ["path", "type"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const filesOpenItem = defineAgentTool({
  name: "files_open_item",
  title: "Open a file in its tool",
  description: "Open a file in the tool that edits it, as Open does. Returns where it is going; that tool's page and tools replace these. loadsFile false means the tool does not read Files yet: the call only goes to the tool, and note says so.",
  inputSchema: s.object({ path: path("The file") }, { required: ["path"] }),
  effect: "navigate",
  untrustedOutput: true,
});

export const filesDownloadFile = defineAgentTool({
  name: "files_download_file",
  title: "Read or download a file",
  description:
    "Read a file's contents, as Download saves them: text a page at a time, bytes inline up to 64 KB. download: true saves the file, as the button does.",
  inputSchema: s.object({ path: path("The file"), download: downloadArgument, ...pageArguments }, { required: ["path"] }),
  effect: "export",
  untrustedOutput: true,
});

export const filesDownloadAll = defineAgentTool({
  name: "files_download_all",
  title: "Download everything as one archive",
  description:
    "Get every file in Files as one .zip that keeps the folders, as Download Everything does. With folder, that folder's files only, as a folder's Download does. Each file is written as its own download writes it. Returned inline up to 64 KB; larger, or to save it, pass download.",
  inputSchema: s.object({ folder: path("Only this folder, as an archive named for it"), download: downloadArgument }),
  effect: "export",
  untrustedOutput: true,
});

export const filesGetSpace = defineAgentTool({
  name: "files_get_space",
  title: "Read the storage used",
  description: "Read the space the saved files take, and the browser's storage use and quota, as the meter shows.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: false,
});

export const FILES_SPECS = [
  filesListFolder,
  filesSearchFiles,
  filesGetItem,
  filesSetView,
  filesCreateFolder,
  filesRenameItem,
  filesDeleteItem,
  filesSetFlags,
  filesMoveItem,
  filesDuplicateItem,
  filesUploadFile,
  filesSetType,
  filesOpenItem,
  filesDownloadFile,
  filesDownloadAll,
  filesGetSpace,
] as const;

export const AGENT_SURFACES = { "/tools/files": FILES_SPECS } satisfies AgentSurfaces;
