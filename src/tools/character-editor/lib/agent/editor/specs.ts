/**
 * The Character ROM Editor's editor tools: reading and drawing characters as
 * rows of `#` and `.`, the transforms and character operations, the view, and
 * the open set's saving, history, snapshots, notes and sharing.
 *
 * What undo cannot restore asks the user first: resetting, clearing the
 * history, deleting a snapshot or note, and discarding recovered changes. A
 * snapshot restore, of every character or of some, is one step of the history.
 *
 * @module tools/character-editor/lib/agent/editor/specs
 */

import { CLEAR_HISTORY_QUESTION, RESET_QUESTION } from "@/tools/character-editor/lib/messages";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import type { AnchorPoint, ScaleAlgorithm } from "@/core/lib/grid/types";
import type { BitDirection, ByteOrder, PaddingDirection } from "@/core/lib/rom/types";
import { COLOR_PRESETS } from "@/tools/character-editor/lib/data/colorPresets";
import { MAX_NEW_DIMENSION } from "@/tools/character-editor/lib/library/newSets";
import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { charromDeleteSets, charromDuplicateSet, charromGoTo, charromListSets, charromOpenSet, charromUpdateSet } from "@/tools/character-editor/lib/agent/specs";

export const MAX_READ_CHARACTERS = 256;
export const MIN_ZOOM = 8;
export const MAX_ZOOM = 100;

const ANCHORS = ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"] as const satisfies readonly AnchorPoint[];
const ALGORITHMS = ["nearest", "threshold"] as const satisfies readonly ScaleAlgorithm[];
const ANCHOR = (description: string) => s.enumOf(ANCHORS, { description: `${description}: t/m/b and l/c/r` });
const INDEX = s.integer({ minimum: 0, description: "A character's index, its code" });
const INDICES = (description: string) => s.array(INDEX, { minItems: 1, maxItems: 1024, description });
const ROWS = s.array(s.string({ minLength: 1, maxLength: 64 }), { minItems: 1, maxItems: 64, description: "Top row first; # lights a pixel, . leaves it dark" });

export const charromGetSet = defineAgentTool({
  name: "charrom_get_set",
  title: "Read the open set",
  description: "Read the open character set: details, size, selection, view and unsaved changes.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const charromReadCharacters = defineAgentTool({
  name: "charrom_read_characters",
  title: "Read characters",
  description: "Read characters as rows of # and . for lit and dark pixels. From the selection unless told where.",
  inputSchema: s.object({
    start: s.integer({ minimum: 0, description: "First character (default: the focused one)" }),
    count: s.integer({ minimum: 1, maximum: MAX_READ_CHARACTERS, description: "Characters from start (default 16)" }),
    indices: s.array(INDEX, { minItems: 1, maxItems: MAX_READ_CHARACTERS, description: "These characters instead of a run" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const charromSelectCharacters = defineAgentTool({
  name: "charrom_select_characters",
  title: "Select characters",
  description: "Choose the characters the editor shows and acts on. As clicking, the arrow keys, Go To and Select All do.",
  inputSchema: s.object({
    indices: INDICES("Select these; the first is shown in the editor"),
    all: s.boolean({ description: "Select every character, keeping the shown one" }),
    move: s.enumOf(["next", "previous", "page-up", "page-down", "first", "last"], { description: "Move the shown character; page is 16" }),
  }),
  effect: "view",
  untrustedOutput: false,
});

export const charromSetCharacters = defineAgentTool({
  name: "charrom_set_characters",
  title: "Draw characters",
  description: "Draw characters by giving their rows of # and . in full. One undo step for the whole call.",
  inputSchema: s.object(
    { characters: s.array(s.object({ index: INDEX, rows: ROWS }, { required: ["index", "rows"] }), { minItems: 1, maxItems: MAX_READ_CHARACTERS }) },
    { required: ["characters"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const TRANSFORMS = [
  "rotate-left",
  "rotate-right",
  "flip-horizontal",
  "flip-vertical",
  "shift-up",
  "shift-down",
  "shift-left",
  "shift-right",
  "invert",
  "clear",
  "fill",
  "center",
  "scale",
] as const;

export const charromTransformCharacters = defineAgentTool({
  name: "charrom_transform_characters",
  title: "Transform characters",
  description: "Rotate, flip, shift, invert, clear, fill, center or scale characters. As the Transform bar does.",
  inputSchema: s.object(
    {
      op: s.enumOf(TRANSFORMS),
      indices: INDICES("The characters to change (default: the selection), which become the selection"),
      wrap: s.boolean({ description: "shift: carry pixels round to the other side (default true)" }),
      scale: s.number({ minimum: 0.1, maximum: 10, description: "scale: the factor (default 2)" }),
      anchor: ANCHOR("scale: where the result keeps its place (default mc)"),
      algorithm: s.enumOf(ALGORITHMS, { description: "scale: nearest keeps edges sharp, threshold weighs coverage (default nearest)" }),
    },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const charromEditCharacters = defineAgentTool({
  name: "charrom_edit_characters",
  title: "Add, delete or move characters",
  description: "Add, insert, duplicate, delete, copy or reorder characters. As the sidebar, Transform bar and Reorder do.",
  inputSchema: s.object(
    {
      op: s.enumOf(["add", "insert", "duplicate", "delete", "copy", "reorder"], {
        description: "add: a blank one at the end; insert: one after the shown one; copy: from into the selection",
      }),
      indices: INDICES("duplicate, delete, copy: the characters to act on (default: the selection)"),
      from: s.integer({ minimum: 0, description: "copy: the character to copy" }),
      order: s.array(INDEX, { minItems: 1, maxItems: 4096, description: "reorder: every index once, in the new order" }),
    },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const charromAddFromSet = defineAgentTool({
  name: "charrom_add_from_set",
  title: "Add characters from a set",
  description: "Add characters from another set in the library at the end. As Import Characters does, resizing them to fit.",
  inputSchema: s.object(
    {
      set: s.string({ minLength: 1, maxLength: 200, description: "The other set's id, or its exact name (see charrom_list_sets)" }),
      indices: INDICES("Its characters to add (default: all)"),
      anchor: ANCHOR("Where a resized character keeps its pixels (default tl)"),
    },
    { required: ["set"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const charromPasteBytes = defineAgentTool({
  name: "charrom_paste_bytes",
  title: "Add characters from bytes",
  description: "Add characters at the end from pasted byte values: 0x18, $18, 24 or 0b00011000. As Paste Hex does.",
  inputSchema: s.object(
    {
      text: s.string({ minLength: 1, maxLength: 1_000_000 }),
      width: s.integer({ minimum: 1, maximum: MAX_NEW_DIMENSION, description: "Default: the set's" }),
      height: s.integer({ minimum: 1, maximum: MAX_NEW_DIMENSION, description: "Default: the set's" }),
      padding: s.enumOf(["left", "right"] as const satisfies readonly PaddingDirection[], { description: "Default: the set's" }),
      bitDirection: s.enumOf(["msb", "lsb"] as const satisfies readonly BitDirection[], { description: "Default: the set's" }),
      byteOrder: s.enumOf(["big", "little"] as const satisfies readonly ByteOrder[], { description: "Default: the set's" }),
    },
    { required: ["text"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const charromResizeSet = defineAgentTool({
  name: "charrom_resize_set",
  title: "Resize the characters",
  description: "Change every character's width and height. As Resize Set does, keeping pixels from the anchor.",
  inputSchema: s.object(
    {
      width: s.integer({ minimum: 1, maximum: MAX_NEW_DIMENSION }),
      height: s.integer({ minimum: 1, maximum: MAX_NEW_DIMENSION }),
      anchor: ANCHOR("Where the pixels keep their place (default tl)"),
    },
    { required: ["width", "height"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const charromSetView = defineAgentTool({
  name: "charrom_set_view",
  title: "Change the editor's view",
  description: "Zoom, choose colors, or lay another set over the characters to trace. As the header and Overlay do.",
  inputSchema: s.object({
    zoom: s.integer({ minimum: MIN_ZOOM, maximum: MAX_ZOOM, description: "Screen pixels per character pixel" }),
    fit: s.boolean({ description: "Zoom to fit the editing area" }),
    colors: s.enumOf(
      COLOR_PRESETS.filter((preset) => preset.id !== "custom").map((preset) => preset.id) as [string, ...string[]],
      { description: COLOR_PRESETS.filter((preset) => preset.id !== "custom").map((preset) => `${preset.id}: ${preset.name}`).join("; ") },
    ),
    customColors: s.object(
      {
        foreground: s.string({ pattern: "#[0-9a-fA-F]{6}" }),
        background: s.string({ pattern: "#[0-9a-fA-F]{6}" }),
        grid: s.string({ pattern: "#[0-9a-fA-F]{6}" }),
      },
      { required: ["foreground", "background", "grid"], description: "Colors of your own, as #rrggbb" },
    ),
    overlay: s.string({ maxLength: 200, description: "A set to lay over the characters, by id or exact name; empty removes it" }),
    overlayMode: s.enumOf(["pixel", "stretch", "side-by-side"], { description: "pixel: 1:1; stretch: scaled to fit; side-by-side" }),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const charromPreviewText = defineAgentTool({
  name: "charrom_preview_text",
  title: "Preview text in the font",
  description: "Set text in the font and return it as rows of # and . as Text Preview shows it.",
  inputSchema: s.object({ text: s.string({ minLength: 1, maxLength: 400, description: "Each character drawn by its code; new lines start new rows" }) }, { required: ["text"] }),
  effect: "read",
  untrustedOutput: true,
});

export const charromFindSimilar = defineAgentTool({
  name: "charrom_find_similar",
  title: "Find similar sets",
  description: "Rank the library's other sets by how closely their characters match this one. As Similar does.",
  inputSchema: s.object({ limit: s.integer({ minimum: 1, maximum: 50, description: "Sets to return (default 10)" }) }),
  effect: "read",
  untrustedOutput: true,
});

export const charromSaveSet = defineAgentTool({
  name: "charrom_save_set",
  title: "Save the set",
  description:
    "Save the set's changes to the library. As Save does; built-in sets save only as a copy. So does a set whose file was locked or deleted in Files while it was open: it is refused, and charrom_save_set_as keeps the changes.",
  inputSchema: s.object({}),
  effect: "edit",
  untrustedOutput: true,
});

export const charromSaveSetAs = defineAgentTool({
  name: "charrom_save_set_as",
  title: "Save as a new set",
  description:
    "Save the characters as a new set and open it. As Save As does, with the changes. The copy is a new file and never replaces a set: a name taken in its folder is refused.",
  inputSchema: s.object(
    {
      name: s.string({ minLength: 1, maxLength: 200 }),
      folder: s.string({ minLength: 1, maxLength: 1000, description: "The folder in Files to save into, as a path: /Character ROMs/Projects (default: beside the open set)" }),
    },
    { required: ["name"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const charromResetSet = defineAgentTool({
  name: "charrom_reset_set",
  title: "Discard the changes",
  description: "Go back to the set as last saved. As Reset does; undo cannot bring the changes back.",
  inputSchema: s.object({}),
  effect: "destructive",
  untrustedOutput: false,
  confirm: () => RESET_QUESTION,
});

export const charromGetHistory = defineAgentTool({
  name: "charrom_get_history",
  title: "Read the history",
  description: "List the editor's history and the current step. Oldest first, as the history slider shows.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const charromMoveHistory = defineAgentTool({
  name: "charrom_move_history",
  title: "Undo, redo or jump",
  description: "Undo, redo, or jump to a history step. As the toolbar, shortcuts and history slider do.",
  inputSchema: s.object(
    { action: s.enumOf(["undo", "redo", "jump"]), index: s.integer({ minimum: 0, description: "The step to jump to, from charrom_get_history" }) },
    { required: ["action"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const charromClearHistory = defineAgentTool({
  name: "charrom_clear_history",
  title: "Clear the history",
  description: "Clear the undo and redo history. As Clear History does; the characters stay as they are.",
  inputSchema: s.object({}),
  effect: "destructive",
  untrustedOutput: false,
  confirm: () => CLEAR_HISTORY_QUESTION,
});

const SNAPSHOT = s.string({ minLength: 1, maxLength: 200, description: "A snapshot's id, or its exact name" });

export const charromListSnapshots = defineAgentTool({
  name: "charrom_list_snapshots",
  title: "List the snapshots",
  description: "List the set's snapshots. Newest first, as the Snapshots dialog does.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const charromCreateSnapshot = defineAgentTool({
  name: "charrom_create_snapshot",
  title: "Save a snapshot",
  description: "Save the characters as a named snapshot. As the Snapshots dialog does.",
  inputSchema: s.object({ name: s.string({ minLength: 1, maxLength: 100 }) }, { required: ["name"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const charromRestoreSnapshot = defineAgentTool({
  name: "charrom_restore_snapshot",
  title: "Restore a snapshot",
  description:
    "Put a snapshot's characters back, all or some, as one undo step. All of them brings back the size the set had then; some are resized to the size it has now. The set is unsaved afterwards.",
  inputSchema: s.object({ id: SNAPSHOT, indices: INDICES("Only these characters (default: all)") }, { required: ["id"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const charromRenameSnapshot = defineAgentTool({
  name: "charrom_rename_snapshot",
  title: "Rename a snapshot",
  description: "Rename a snapshot. As the Snapshots dialog does.",
  inputSchema: s.object({ id: SNAPSHOT, name: s.string({ minLength: 1, maxLength: 100 }) }, { required: ["id", "name"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const charromDeleteSnapshot = defineAgentTool({
  name: "charrom_delete_snapshot",
  title: "Delete a snapshot",
  description: "Delete a snapshot. As the Snapshots dialog does; undo cannot bring it back.",
  inputSchema: s.object({ id: SNAPSHOT }, { required: ["id"] }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: () => ({ title: "Delete this snapshot?", message: "Undo cannot bring it back.", confirmLabel: "Delete" }),
});

export const charromListNotes = defineAgentTool({
  name: "charrom_list_notes",
  title: "List the notes",
  description: "List the notes kept with the set. As the Notes dialog does.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const charromSetNote = defineAgentTool({
  name: "charrom_set_note",
  title: "Write a note",
  description: "Add a note to the set, or change one. As the Notes dialog does.",
  inputSchema: s.object({ id: s.string({ minLength: 1, maxLength: 100, description: "The note to change; leave out to add one" }), text: s.string({ minLength: 1, maxLength: 10_000 }) }, { required: ["text"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const charromDeleteNote = defineAgentTool({
  name: "charrom_delete_note",
  title: "Delete a note",
  description: "Delete one of the set's notes. As the Notes dialog does; undo cannot bring it back.",
  inputSchema: s.object({ id: s.string({ minLength: 1, maxLength: 100 }) }, { required: ["id"] }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: () => ({ title: "Delete this note?", message: "Undo cannot bring it back.", confirmLabel: "Delete" }),
});

export const charromShareSet = defineAgentTool({
  name: "charrom_share_set",
  title: "Make a share link",
  description: "Make a link that carries the characters. As Share does, or says why it would be too long.",
  inputSchema: s.object({}),
  effect: "export",
  untrustedOutput: true,
});

export const charromRecoverChanges = defineAgentTool({
  name: "charrom_recover_changes",
  title: "Recover or discard changes",
  description: "Recover the unsaved changes kept from an earlier visit, or discard them. As the recovery question does.",
  inputSchema: s.object({ action: s.enumOf(["recover", "discard"]) }, { required: ["action"] }),
  effect: "destructive",
  untrustedOutput: false,
  confirm: ({ action }) =>
    action === "discard"
      ? { title: "Discard the recovered changes?", message: "The changes kept from an earlier visit are deleted, and undo cannot bring them back.", confirmLabel: "Discard" }
      : { title: "Recover over your changes?", message: "The changes made since the set opened are replaced, and undo cannot bring them back.", confirmLabel: "Recover" },
});

/** The editor's tools for characters and the view. The library's list finds sets to copy from or overlay. */
export const EDIT_CHARACTER_SPECS = [
  charromGetSet,
  charromReadCharacters,
  charromSelectCharacters,
  charromSetCharacters,
  charromTransformCharacters,
  charromEditCharacters,
  charromAddFromSet,
  charromPasteBytes,
  charromResizeSet,
  charromSetView,
  charromPreviewText,
  charromFindSimilar,
  charromListSets,
  charromGoTo,
] as const;

/** The editor's tools for the open set as a document. The library's set tools act on it alone. */
export const EDIT_DOCUMENT_SPECS = [
  charromSaveSet,
  charromSaveSetAs,
  charromUpdateSet,
  charromDuplicateSet,
  charromDeleteSets,
  charromOpenSet,
  charromResetSet,
  charromGetHistory,
  charromMoveHistory,
  charromClearHistory,
  charromListSnapshots,
  charromCreateSnapshot,
  charromRestoreSnapshot,
  charromRenameSnapshot,
  charromDeleteSnapshot,
  charromListNotes,
  charromSetNote,
  charromDeleteNote,
  charromShareSet,
  charromRecoverChanges,
] as const;

export const EDIT_SPECS = [...EDIT_CHARACTER_SPECS, ...EDIT_DOCUMENT_SPECS] as const;

export const AGENT_SURFACES = { "/tools/character-rom-editor/edit": EDIT_SPECS } satisfies AgentSurfaces;
