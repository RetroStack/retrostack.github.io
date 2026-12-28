/**
 * Filesystem vocabulary
 *
 * The shapes every tool, dialog and adapter speaks. Three ideas run through
 * all of them and are worth stating once:
 *
 * 1. **A node stores its parent, not its path.** Paths are derived by walking
 *    up the graph, so a folder rename is one record write and there is only
 *    ever one answer to "where does this live".
 * 2. **Facets are for finding, meta is for opening.** The small scalar fields a
 *    library page filters and sorts on live on the node and stay in memory;
 *    anything bulky (regions, bookmarks, notes, glyph config) lives in a
 *    separate store that is only read when a file is actually opened.
 * 3. **`typeId` is authoritative.** Three types claim `.rom`, and the same
 *    three `.bin`, so the extension is a hint and the stored type is the truth.
 *
 * @module core/vfs/lib/types
 */

import type { VfsErrorCode } from "@/core/vfs/lib/errors";

/** A node is either a folder or a file. Nothing else exists. */
export type VfsNodeKind = "folder" | "file";

/** How a payload is stored, and therefore what `data` is. */
export type VfsEncoding = "bytes" | "text" | "json";

/** Bundled content behaves differently from something the user made. */
export type VfsOrigin = "user" | "builtin";

/**
 * A facet value.
 *
 * Scalars only, deliberately: facets are held in memory for every node and
 * indexed for set intersection, so an array here would put a tool's bulky data
 * on the filesystem's hot path.
 */
export type VfsFacetValue = string | number;

/** The bounded, indexable fields a node can be found by. */
export type VfsFacets = Readonly<Record<string, VfsFacetValue>>;

/** How many facets one node may carry, enforced on write. */
export const MAX_FACETS = 16;

/**
 * A node as callers see it.
 *
 * `path` is present because every caller wants it, but it is computed on the
 * way out rather than stored - see the module note above.
 */
export interface VfsNode {
  id: string;
  parentId: string | null;
  kind: VfsNodeKind;
  name: string;
  path: string;
  /** Lowercase, no leading dot. Empty for folders and for extensionless names. */
  ext: string;
  /** The authoritative type. Empty string means "unknown", which is legal. */
  typeId: string;
  /** Which tool wrote it, for last-folder memory and attribution. Empty if none. */
  toolId: string;
  /** Payload size in bytes. Zero for folders. */
  size: number;
  createdAt: number;
  updatedAt: number;
  /** Bundled content: no write, rename, move or delete will ever succeed. */
  readOnly: boolean;
  /** The user's own overwrite guard. One toggle clears it. */
  locked: boolean;
  origin: VfsOrigin;
  /** Stable identity of a built-in across re-seeds. Empty for user files. */
  builtinKey: string;
  builtinVersion: number;
  isPinned: boolean;
  tags: readonly string[];
  facets: VfsFacets;
}

/** A folder, narrowed. */
export interface VfsFolderNode extends VfsNode {
  kind: "folder";
}

/** A file, narrowed. */
export interface VfsFileNode extends VfsNode {
  kind: "file";
  encoding: VfsEncoding;
}

/** The bulky half of a file's metadata, read only when a file is opened. */
export interface VfsMeta {
  /** Tool-owned structure. Refused on a read-only node. */
  meta: Record<string, unknown>;
  /** User-owned annotations. Allowed even on a read-only node. */
  notes: readonly VfsNote[];
}

/** One annotation on a file. Mirrors `EntityNote` in core/lib/types/metadata. */
export interface VfsNote {
  id: string;
  text: string;
  createdAt: number;
  updatedAt: number;
}

/** What a file actually contains. The native payload, never an envelope. */
export type VfsPayload =
  | { encoding: "bytes"; data: Uint8Array }
  | { encoding: "text"; data: string }
  | { encoding: "json"; data: unknown };

/** A file read in full: the node, its bulky metadata, and its payload. */
export interface VfsFile {
  node: VfsFileNode;
  meta: VfsMeta;
  payload: VfsPayload;
}

/** The user-owned fields that stay writable on bundled content. */
export interface VfsUserMetaPatch {
  isPinned?: boolean;
  tags?: readonly string[];
  notes?: readonly VfsNote[];
}

/** What to attach to a file as it is written. */
export interface VfsWriteOptions {
  /** Fail with EXISTS rather than replacing an existing file. */
  createOnly?: boolean;
  /** Create missing parent folders instead of failing with NOT_FOUND. */
  createParents?: boolean;
  /** The authoritative type. Tools always pass their own; never inferred here. */
  typeId?: string;
  toolId?: string;
  facets?: VfsFacets;
  meta?: Record<string, unknown>;
  locked?: boolean;
  /**
   * The id a new file takes, for a document that had one before it was a
   * file: a link, a snapshot or an unsaved session that names it still finds
   * it. Refused when a node holds the id; a file already at the path keeps
   * its own.
   */
  id?: string;
}

/** What to attach to a folder as it is created. */
export interface VfsCreateFolderOptions {
  /** Create missing ancestors instead of failing with NOT_FOUND. */
  createParents?: boolean;
  /**
   * A folder's own type, when it has one.
   *
   * An IDE project is a folder, and what makes it a project rather than a
   * loose collection is the type and facets it carries.
   */
  typeId?: string;
  facets?: VfsFacets;
  meta?: Record<string, unknown>;
}

/**
 * Bundled content being written into the filesystem.
 *
 * `builtinKey` is the stable identity across re-seeds: within its type, the
 * key is what says "this is the same built-in". The path is not - the folder a
 * built-in sits in can be renamed or moved - so a re-seed finds the stored
 * copy by its key and brings it up to date where it is.
 * `builtinVersion` is what decides whether a stored copy is stale.
 */
export interface VfsSeedOptions {
  typeId: string;
  toolId?: string;
  /** Stable across releases. Two built-ins may never share one. */
  builtinKey: string;
  /** Bumped when the bundled content changes. */
  builtinVersion: number;
  facets?: VfsFacets;
  meta?: Record<string, unknown>;
}

/** One built-in to seed. */
export interface VfsSeedEntry {
  path: string;
  payload: VfsPayload;
  options: VfsSeedOptions;
}

/** What a seeding pass did, so a tool can report or log it. */
export interface VfsSeedReport {
  written: number;
  updated: number;
  unchanged: number;
  /**
   * Paths that something of the user's already holds, so the bundled copy was
   * not written. Only `seedBuiltins` fills it; a single `seedBuiltin` throws.
   */
  blocked: string[];
}

/** How a listing is ordered. */
export interface VfsSort {
  field: "name" | "updatedAt" | "createdAt" | "size";
  direction: "asc" | "desc";
}

/**
 * Listing options.
 *
 * `offset` and `limit` are applied inside the index against its cached sorted
 * list, so a folder of five thousand files hands back a page rather than
 * everything for the caller to slice.
 */
export interface VfsListOptions {
  kinds?: readonly VfsNodeKind[];
  sort?: VfsSort;
  offset?: number;
  limit?: number;
}

/** A cross-folder query. Every field narrows; omitting all of them matches all. */
export interface VfsSearchQuery {
  /** Match any of these extensions. Given without a leading dot. */
  extensions?: readonly string[];
  /** Match any of these types. This is the one that answers "show me every X". */
  typeIds?: readonly string[];
  /** Case-insensitive substring of the name. */
  name?: string;
  /** Every entry must match one of its listed values - a set intersection. */
  facets?: Readonly<Record<string, readonly VfsFacetValue[]>>;
  /** Restrict to one subtree. Omitted means the whole filesystem. */
  under?: string;
  /** Default true. False hides bundled content. */
  includeBuiltIns?: boolean;
  sort?: VfsSort;
  offset?: number;
  limit?: number;
}

/** A search result plus the total before paging, for the pagination controls. */
export interface VfsSearchResult {
  nodes: readonly VfsNode[];
  /** How many matched before `offset`/`limit` were applied. */
  total: number;
}

/** How much room there is, and how much of it is ours. */
export interface VfsSpaceReport {
  /** Summed from node metadata. Exact, and always available. */
  vfsBytes: number;
  fileCount: number;
  folderCount: number;
  /** From navigator.storage.estimate(); null where the API is absent. */
  usage: number | null;
  quota: number | null;
  available: number | null;
  persisted: boolean;
  /** False when estimate() is unavailable, so the UI can omit the ceiling. */
  estimateAvailable: boolean;
}

/** What changed, so open views can refresh without polling. */
export type VfsChangeEvent =
  | { type: "created" | "updated" | "removed"; id: string; path: string; kind: VfsNodeKind }
  | { type: "moved"; id: string; path: string; fromPath: string; kind: VfsNodeKind }
  /**
   * A change that was announced did not reach storage. `journaled` says that
   * it was recorded in the write journal, which the next start replays; when
   * false, it lasts only as long as the tab. A recorded change can still be
   * lost before that start: the journal drops its oldest entries to stay in
   * its budget, and a full localStorage can refuse to keep it at all.
   */
  | { type: "commit-failed"; code: VfsErrorCode; path: string; journaled: boolean };

/** A listener registered through `subscribe`. */
export type VfsChangeListener = (event: VfsChangeEvent) => void;
