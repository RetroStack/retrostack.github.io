/**
 * File type registry
 *
 * Static data, deliberately. Core must not import from `src/tools/`, so a
 * descriptor carries no tool code - only labels, extensions, a default folder
 * and the *route string* that opens a file of this type. Core already knows
 * every tool route through `src/core/lib/constants.ts`, so naming one here adds
 * no coupling that did not exist.
 *
 * Runtime registration was rejected on correctness grounds rather than style:
 * under a static export each route is its own bundle, so opening /tools/files
 * cold would load no tool code and no descriptor would ever have registered.
 *
 * Three types claim `.rom` and two claim `.json`. An extension is therefore a
 * *hint*: the node's stored `typeId` is authoritative, and `proposeTypeId` only
 * ever pre-fills a control the user can change.
 *
 * @module core/vfs/lib/fileTypes
 */

import {
  basenameOf,
  extensionOf,
  foldKey,
  matchExtension,
  normalizePath,
  parentOf,
} from "@/core/vfs/lib/path";
import type { VfsEncoding } from "@/core/vfs/lib/types";

/** Which icon the browser draws for a type. Resolved to a component in the UI. */
export type VfsFileTypeIcon =
  | "character-rom"
  | "binary-rom"
  | "machine-rom"
  | "song"
  | "assembly"
  | "gal"
  | "schematic"
  | "pcb"
  | "unknown";

/** One kind of file the app knows how to open. */
export interface VfsFileType {
  /** The authoritative identity, stored on every node of this type. */
  id: string;
  label: string;
  pluralLabel: string;
  /** One line, shown under the option in the type selector. */
  description: string;
  /** What Save appends. No two types may share this. */
  primaryExtension: string;
  /** Every extension this type accepts, primary first. */
  extensions: readonly string[];
  encoding: VfsEncoding;
  /** Where the Save dialog points by default, before last-folder memory. */
  defaultFolder: string;
  /** The route that opens one, or null when no tool edits this type. */
  openRoute: string | null;
  /** The query parameter carrying the node id. */
  openParam: string;
  /**
   * Whether the tool at `openRoute` loads the file a link names. False while
   * the tool keeps its documents in a store of its own and does not read the
   * filesystem: a link can then only go to the tool, and Files says so
   * instead of offering "Open". Set it when the tool is wired to the filesystem.
   */
  opensFiles: boolean;
  /** The tool, as the navigation names it and where the navigation finds it. */
  toolLabel: string;
  toolHref: string;
  icon: VfsFileTypeIcon;
}

/** The type id meaning "we could not classify this". A legal, storable state. */
export const UNKNOWN_TYPE_ID = "";
/** What a file of no known type is called, wherever its kind is shown. */
export const UNKNOWN_TYPE_LABEL = "Unrecognized";

export const VFS_FILE_TYPES: readonly VfsFileType[] = [
  {
    id: "character-rom",
    label: "Character ROM",
    pluralLabel: "Character ROMs",
    description: "A character generator - glyph bitmaps packed as ROM bytes.",
    primaryExtension: "chr",
    extensions: ["chr", "bin", "rom"],
    encoding: "bytes",
    defaultFolder: "/Character ROMs",
    openRoute: "/tools/character-rom-editor/edit",
    openParam: "file",
    opensFiles: true,
    toolLabel: "Character ROM Editor",
    toolHref: "/tools/character-rom-editor",
    icon: "character-rom",
  },
  {
    id: "binary-rom",
    label: "Binary ROM",
    pluralLabel: "Binary ROMs",
    description: "A raw binary image, edited byte by byte.",
    primaryExtension: "bin",
    extensions: ["bin", "rom", "dat"],
    encoding: "bytes",
    defaultFolder: "/Binary ROMs",
    openRoute: "/tools/binary-rom-editor/edit",
    openParam: "file",
    opensFiles: false,
    toolLabel: "Binary ROM Editor",
    toolHref: "/tools/binary-rom-editor",
    icon: "binary-rom",
  },
  {
    id: "machine-rom",
    label: "Machine ROM",
    pluralLabel: "Machine ROMs",
    description: "Firmware a machine needs to boot in the emulator.",
    primaryExtension: "rom",
    extensions: ["rom", "bin"],
    encoding: "bytes",
    defaultFolder: "/Machine ROMs",
    openRoute: "/tools/binary-rom-editor/edit",
    openParam: "file",
    opensFiles: false,
    toolLabel: "Binary ROM Editor",
    toolHref: "/tools/binary-rom-editor",
    icon: "machine-rom",
  },
  {
    id: "song",
    label: "Song",
    pluralLabel: "Songs",
    description: "A chiptune arrangement for the AY-3-8910 and MOS 6581.",
    primaryExtension: "rsong.json",
    extensions: ["rsong.json"],
    encoding: "json",
    defaultFolder: "/Songs",
    openRoute: "/tools/chiptune-studio/edit",
    openParam: "file",
    opensFiles: false,
    toolLabel: "Chiptune Studio",
    toolHref: "/tools/chiptune-studio",
    icon: "song",
  },
  {
    id: "assembly",
    label: "Assembly source",
    pluralLabel: "Assembly sources",
    description: "Assembly source for one of the emulated CPUs.",
    primaryExtension: "asm",
    extensions: ["asm", "s", "inc"],
    encoding: "text",
    defaultFolder: "/Assembly",
    openRoute: "/tools/ide",
    openParam: "file",
    opensFiles: false,
    toolLabel: "Assembly IDE",
    toolHref: "/tools/ide",
    icon: "assembly",
  },
  {
    id: "gal-source",
    label: "GAL source",
    pluralLabel: "GAL sources",
    description: "A PLD equation file for the GAL assembler.",
    primaryExtension: "pld",
    extensions: ["pld", "gal"],
    encoding: "text",
    defaultFolder: "/GAL",
    openRoute: "/tools/gal",
    openParam: "file",
    opensFiles: false,
    toolLabel: "GAL Assembler",
    toolHref: "/tools/gal",
    icon: "gal",
  },
  {
    id: "schematic",
    label: "Schematic",
    pluralLabel: "Schematics",
    description: "A logic circuit: devices, wires and their saved state.",
    primaryExtension: "wgl.json",
    extensions: ["wgl.json", "json"],
    encoding: "json",
    defaultFolder: "/Schematics",
    openRoute: "/tools/logic",
    openParam: "file",
    opensFiles: false,
    toolLabel: "Logic Simulator",
    toolHref: "/tools/logic",
    icon: "schematic",
  },
  {
    id: "kicad-project",
    label: "KiCad Project",
    pluralLabel: "KiCad Projects",
    description: "A KiCad schematic and board, imported for the read-only KiCad Viewer.",
    primaryExtension: "kicad.json",
    extensions: ["kicad.json"],
    encoding: "json",
    defaultFolder: "/KiCad Projects",
    openRoute: "/tools/schematics/view",
    openParam: "file",
    opensFiles: true,
    toolLabel: "KiCad Viewer",
    toolHref: "/tools/schematics",
    icon: "pcb",
  },
] as const;

/** Every folder a fresh filesystem is seeded with, in display order. */
export const SEEDED_FOLDERS: readonly string[] = VFS_FILE_TYPES.map(
  (type) => type.defaultFolder,
).filter((folder, index, all) => all.indexOf(folder) === index);

const BY_ID = new Map(VFS_FILE_TYPES.map((type) => [type.id, type]));

/**
 * Extensions that more than one type claims.
 *
 * The upload flow reads this to decide whether to *force* the user to confirm
 * a type rather than silently accepting the proposal.
 */
export const AMBIGUOUS_EXTENSIONS: ReadonlySet<string> = (() => {
  const seen = new Map<string, number>();
  for (const type of VFS_FILE_TYPES) {
    for (const ext of type.extensions) {
      seen.set(foldKey(ext), (seen.get(foldKey(ext)) ?? 0) + 1);
    }
  }
  return new Set([...seen].filter(([, count]) => count > 1).map(([ext]) => ext));
})();

/** The type with this id, or null. `UNKNOWN_TYPE_ID` is never a match. */
export function getFileType(typeId: string): VfsFileType | null {
  return BY_ID.get(typeId) ?? null;
}

/** Every type that accepts `extension`, in registry order. */
export function fileTypesForExtension(extension: string): VfsFileType[] {
  const folded = foldKey(extension);
  return VFS_FILE_TYPES.filter((type) => type.extensions.some((ext) => foldKey(ext) === folded));
}

/** True when `name`'s extension is claimed by more than one type. */
export function isAmbiguousName(name: string): boolean {
  const ext = matchExtension(name, allExtensions());
  return ext.length > 0 && AMBIGUOUS_EXTENSIONS.has(ext);
}

/** Every extension any type accepts, deduplicated. */
export function allExtensions(): string[] {
  const out = new Set<string>();
  for (const type of VFS_FILE_TYPES) {
    for (const ext of type.extensions) out.add(foldKey(ext));
  }
  return [...out];
}

/**
 * The extension to record for a file called `name`.
 *
 * A plain "text after the last dot" reading gets the two-part forms wrong:
 * `intro.rsong.json` would be stored as `json`, so a search for `rsong.json`
 * would miss it and the browser's extension filter would offer a meaningless
 * "json". Known extensions match longest-first; anything unrecognised falls
 * back to the last segment, so an unknown file still gets a usable one.
 */
export function resolveExtension(name: string): string {
  return matchExtension(name, allExtensions()) || extensionOf(name);
}

/**
 * Guess a type for a file arriving from disk.
 *
 * This is a *proposal*, never a decision: the upload flow shows it in a
 * selector the user can change, and an ambiguous extension forces that
 * confirmation. A tool saving its own document sets `typeId` directly and never
 * comes through here.
 *
 * Order: the parent folder's own default type wins - a `.rom` dropped into
 * /Character ROMs is far more likely a character generator - then the longest
 * matching extension, so `song.rsong.json` beats a bare `.json`.
 */
export function proposeTypeId(name: string, parentPath: string): string {
  const extension = matchExtension(name, allExtensions());
  if (extension.length === 0) return UNKNOWN_TYPE_ID;

  const candidates = fileTypesForExtension(extension);
  if (candidates.length === 0) return UNKNOWN_TYPE_ID;

  const folder = normalizePath(parentPath);
  const byFolder = candidates.find((type) => normalizePath(type.defaultFolder) === folder);
  if (byFolder) return byFolder.id;

  // A longer extension is a stronger signal than registry order, so prefer the
  // candidate whose own longest accepted extension matched.
  const byLongest = [...candidates].sort(
    (a, b) => longestAccepted(b, extension) - longestAccepted(a, extension),
  );
  return byLongest[0].id;
}

function longestAccepted(type: VfsFileType, extension: string): number {
  return type.extensions.some((ext) => foldKey(ext) === extension) ? extension.length : 0;
}

/**
 * The href that opens `node` in its tool, or null when nothing can.
 *
 * A string, built here, rather than an import - which is what keeps the
 * registry pure data and the layering rule intact.
 */
export function openHrefFor(node: { id: string; typeId: string }): string | null {
  const type = getFileType(node.typeId);
  if (!type || type.openRoute === null) return null;
  return `${type.openRoute}/?${type.openParam}=${encodeURIComponent(node.id)}`;
}

/** What Files offers to do with a file in its tool. */
export interface OpenAction {
  href: string;
  /** "Open", or "Go to <tool>" for a tool that does not load the file. */
  label: string;
  /** Why the file will not be loaded, or null when it will. */
  note: string | null;
}

/**
 * What Files offers for a file: open it in its tool, or, for a tool that does
 * not read the filesystem yet, only go to that tool. Null when no tool claims
 * the type.
 */
export function openActionFor(node: { id: string; typeId: string }): OpenAction | null {
  const type = getFileType(node.typeId);
  const href = openHrefFor(node);
  if (!type || href === null) return null;
  if (type.opensFiles) return { href, label: "Open", note: null };
  return {
    // The tool's own page: its editor route has no document to show.
    href: `${type.toolHref}/`,
    label: `Go to ${type.toolLabel}`,
    note: `${type.toolLabel} does not open files from Files yet. This goes to the tool; the file is not loaded.`,
  };
}

/** The default folder for a type, falling back to the root. */
export function defaultFolderFor(typeId: string): string {
  return getFileType(typeId)?.defaultFolder ?? "/";
}

/** The type whose default folder is `path`, or null. Used by `proposeTypeId`. */
export function typeForFolder(path: string): VfsFileType | null {
  const folder = normalizePath(path);
  return VFS_FILE_TYPES.find((type) => normalizePath(type.defaultFolder) === folder) ?? null;
}

/** The type a file at `path` would be proposed as, from its name and folder. */
export function proposeTypeIdForPath(path: string): string {
  return proposeTypeId(basenameOf(path), parentOf(path) ?? "/");
}
