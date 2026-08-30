/**
 * The stored node record
 *
 * What actually goes into IndexedDB, and how it becomes the `VfsNode` callers
 * see. Two differences are deliberate:
 *
 * - `parentId` is `""` for the root rather than `null`. `null` is not a valid
 *   IndexedDB key, and a record whose index key evaluates to null is silently
 *   *omitted from that index* - root children would vanish from `by-parent` and
 *   their name uniqueness would go unenforced. The public shape uses `null`,
 *   because that is what reads naturally outside storage.
 * - There is no `path`. It is derived by walking `parentId` upward, which is
 *   what makes a folder rename one record write instead of a subtree rewrite.
 *
 * @module core/vfs/lib/records
 */

import { foldKey } from "@/core/vfs/lib/path";
import {
  MAX_FACETS,
  type VfsEncoding,
  type VfsFacetValue,
  type VfsFacets,
  type VfsNode,
  type VfsNodeKind,
  type VfsOrigin,
} from "@/core/vfs/lib/types";
import { VfsError } from "@/core/vfs/lib/errors";

/** The id of the root node. Fixed, so the tree always has a known anchor. */
export const ROOT_ID = "root";

/** The parentId a root-level node carries. Never null - see the module note. */
export const NO_PARENT = "";

/** One row of `vfs-nodes`. */
export interface VfsNodeRecord {
  id: string;
  parentId: string;
  kind: VfsNodeKind;
  name: string;
  /** `foldKey(name)`. Half of the unique [parentId, nameKey] index. */
  nameKey: string;
  ext: string;
  typeId: string;
  toolId: string;
  encoding: VfsEncoding;
  size: number;
  createdAt: number;
  updatedAt: number;
  readOnly: boolean;
  locked: boolean;
  origin: VfsOrigin;
  builtinKey: string;
  builtinVersion: number;
  isPinned: boolean;
  tags: string[];
  facets: Record<string, VfsFacetValue>;
}

/** One row of `vfs-content`. */
export interface VfsContentRecord {
  id: string;
  encoding: VfsEncoding;
  data: Uint8Array | string | unknown;
}

/** One row of `vfs-meta`, the bulky half a file only loads when opened. */
export interface VfsMetaRecord {
  id: string;
  meta: Record<string, unknown>;
  notes: Array<{ id: string; text: string; createdAt: number; updatedAt: number }>;
}

/** The record for a fresh root, created once when the filesystem is empty. */
export function createRootRecord(now: number): VfsNodeRecord {
  return {
    id: ROOT_ID,
    parentId: NO_PARENT,
    kind: "folder",
    name: "",
    nameKey: "",
    ext: "",
    typeId: "",
    toolId: "",
    encoding: "bytes",
    size: 0,
    createdAt: now,
    updatedAt: now,
    readOnly: false,
    locked: false,
    origin: "user",
    builtinKey: "",
    builtinVersion: 0,
    isPinned: false,
    tags: [],
    facets: {},
  };
}

/** Turn a stored record plus its derived path into what callers see. */
export function toNode(record: VfsNodeRecord, path: string): VfsNode {
  return {
    id: record.id,
    parentId: record.parentId === NO_PARENT ? null : record.parentId,
    kind: record.kind,
    name: record.name,
    path,
    ext: record.ext,
    typeId: record.typeId,
    toolId: record.toolId,
    size: record.size,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    readOnly: record.readOnly,
    locked: record.locked,
    origin: record.origin,
    builtinKey: record.builtinKey,
    builtinVersion: record.builtinVersion,
    isPinned: record.isPinned,
    tags: record.tags,
    facets: record.facets,
  };
}

/**
 * The composite index key for a facet, used by the in-memory facet index.
 *
 * A NUL separator rather than a printable one, so a value containing the
 * separator cannot forge a different key.
 */
export function facetIndexKey(key: string, value: VfsFacetValue): string {
  return `${key}${String.fromCharCode(0)}${String(value)}`;
}

/**
 * Reject facets that would put a tool's bulky data on the filesystem's hot
 * path.
 *
 * Facets are held in memory for every node, so an array or object here would
 * be paid for on every listing. The bound is checked on write rather than
 * trusted, because a tool adding one array is all it takes to slow the whole
 * filesystem down.
 */
export function assertValidFacets(facets: VfsFacets, target?: string): VfsFacets {
  const keys = Object.keys(facets);
  if (keys.length > MAX_FACETS) {
    throw new VfsError(
      "INVALID_NAME",
      `A file may carry at most ${MAX_FACETS} facets; got ${keys.length}.`,
      target,
    );
  }
  for (const key of keys) {
    const value = facets[key];
    if (typeof value !== "string" && typeof value !== "number") {
      throw new VfsError(
        "INVALID_NAME",
        `Facet "${key}" must be a string or number; bulky metadata belongs in meta.`,
        target,
      );
    }
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new VfsError("INVALID_NAME", `Facet "${key}" must be a finite number.`, target);
    }
  }
  return facets;
}

/** Keep `nameKey` in step with `name`, so the two can never disagree. */
export function withName(record: VfsNodeRecord, name: string, ext: string): VfsNodeRecord {
  return { ...record, name, nameKey: foldKey(name), ext };
}
