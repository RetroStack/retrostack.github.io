/**
 * The in-memory graph index
 *
 * Built once when the filesystem opens, from a single metadata-only read of
 * `vfs-nodes`, and kept in step by every mutation afterwards. It is the read
 * path: listing, searching, path resolution and duplicate-name checks are all
 * answered here, so none of them costs a database round trip.
 *
 * The design target is browsing *and* scanning staying fast at thousands of
 * files:
 *
 * - **Browse** - `childrenOf` gives a folder's contents as one map lookup.
 * - **Scan** - `byType` answers "every character generator, wherever it lives"
 *   as a set lookup rather than a walk.
 * - **Filter** - `byFacet` turns a multi-field filter into a set intersection.
 * - **Paths** - derived by walking `parentId` upward, never stored, so a folder
 *   rename is one record write and cannot leave a half-renamed subtree behind.
 *
 * Sorting is lazy. Maintaining a globally sorted list on every write would be
 * O(n) per save; instead a sort is computed when a view asks for one and cached
 * until the underlying set changes.
 *
 * @module core/vfs/lib/VfsIndex
 */

import { ROOT_PATH, foldKey } from "@/core/vfs/lib/path";
import {
  NO_PARENT,
  ROOT_ID,
  type VfsNodeRecord,
  facetIndexKey,
  toNode,
} from "@/core/vfs/lib/records";
import type {
  VfsListOptions,
  VfsNode,
  VfsSearchQuery,
  VfsSearchResult,
  VfsSort,
} from "@/core/vfs/lib/types";

const DEFAULT_SORT: VfsSort = { field: "name", direction: "asc" };

/** Compare two records under one sort, pinned first so pins stay visible. */
function compare(a: VfsNodeRecord, b: VfsNodeRecord, sort: VfsSort): number {
  if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;

  // Folders ahead of files, so a browser listing reads like a file manager.
  if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;

  let result: number;
  switch (sort.field) {
    case "name":
      result = a.nameKey.localeCompare(b.nameKey);
      break;
    case "size":
      result = a.size - b.size;
      break;
    case "createdAt":
      result = a.createdAt - b.createdAt;
      break;
    case "updatedAt":
    default:
      result = a.updatedAt - b.updatedAt;
      break;
  }
  if (result === 0) result = a.nameKey.localeCompare(b.nameKey);
  return sort.direction === "desc" ? -result : result;
}

function sortKeyOf(sort: VfsSort): string {
  return `${sort.field}:${sort.direction}`;
}

export class VfsIndex {
  private byId = new Map<string, VfsNodeRecord>();
  private childrenOf = new Map<string, Set<string>>();
  /** `${parentId}\0${nameKey}` -> id. The O(1) duplicate-name check. */
  private nameToChild = new Map<string, string>();
  private byExt = new Map<string, Set<string>>();
  private byType = new Map<string, Set<string>>();
  private byFacet = new Map<string, Set<string>>();

  /** Derived paths, cleared wholesale on any structural change. */
  private pathCache = new Map<string, string>();
  /** `${parentId}\0${sortKey}` -> sorted ids, invalidated per folder. */
  private sortCache = new Map<string, string[]>();

  // ---------------------------------------------------------------------------
  // Building
  // ---------------------------------------------------------------------------

  /** Replace the whole index. Called once per open, and on reconnect. */
  rebuild(records: Iterable<VfsNodeRecord>): void {
    this.clear();
    for (const record of records) this.link(record);
  }

  clear(): void {
    this.byId.clear();
    this.childrenOf.clear();
    this.nameToChild.clear();
    this.byExt.clear();
    this.byType.clear();
    this.byFacet.clear();
    this.pathCache.clear();
    this.sortCache.clear();
  }

  /** How many nodes the index holds, root included. */
  get size(): number {
    return this.byId.size;
  }

  /** Insert or replace one record, keeping every derived structure in step. */
  upsert(record: VfsNodeRecord): void {
    const previous = this.byId.get(record.id);
    if (previous) this.unlink(previous);
    this.link(record);

    // A rename or move changes descendants' paths, and there is no cheap way to
    // know which - so the whole memo goes. Paths are a few map hits to rebuild
    // and only the visible page ever asks for one.
    if (!previous || previous.parentId !== record.parentId || previous.name !== record.name) {
      this.pathCache.clear();
    }
  }

  /** Remove one node. Callers remove a subtree by walking `descendantsOf`. */
  remove(id: string): void {
    const record = this.byId.get(id);
    if (!record) return;
    this.unlink(record);
    this.pathCache.clear();
  }

  private link(record: VfsNodeRecord): void {
    this.byId.set(record.id, record);

    addTo(this.childrenOf, record.parentId, record.id);
    this.nameToChild.set(childKey(record.parentId, record.nameKey), record.id);
    this.invalidateSort(record.parentId);

    if (record.kind === "file") {
      if (record.ext) addTo(this.byExt, record.ext, record.id);
      if (record.typeId) addTo(this.byType, record.typeId, record.id);
      for (const [key, value] of Object.entries(record.facets)) {
        addTo(this.byFacet, facetIndexKey(key, value), record.id);
      }
    }
  }

  private unlink(record: VfsNodeRecord): void {
    this.byId.delete(record.id);

    removeFrom(this.childrenOf, record.parentId, record.id);
    const key = childKey(record.parentId, record.nameKey);
    if (this.nameToChild.get(key) === record.id) this.nameToChild.delete(key);
    this.invalidateSort(record.parentId);

    if (record.kind === "file") {
      if (record.ext) removeFrom(this.byExt, record.ext, record.id);
      if (record.typeId) removeFrom(this.byType, record.typeId, record.id);
      for (const [facet, value] of Object.entries(record.facets)) {
        removeFrom(this.byFacet, facetIndexKey(facet, value), record.id);
      }
    }
  }

  private invalidateSort(parentId: string): void {
    for (const key of this.sortCache.keys()) {
      if (key.startsWith(`${parentId}${String.fromCharCode(0)}`)) this.sortCache.delete(key);
    }
  }

  // ---------------------------------------------------------------------------
  // Reading
  // ---------------------------------------------------------------------------

  getRecord(id: string): VfsNodeRecord | undefined {
    return this.byId.get(id);
  }

  getNode(id: string): VfsNode | null {
    const record = this.byId.get(id);
    if (!record) return null;
    const path = this.pathOf(id);
    return path === null ? null : toNode(record, path);
  }

  /**
   * The path of `id`, walked up the graph and memoised.
   *
   * Returns null when the chain is broken - a record whose parent is missing is
   * unreachable, and reporting it as absent is safer than inventing a path.
   */
  pathOf(id: string): string | null {
    const cached = this.pathCache.get(id);
    if (cached !== undefined) return cached;

    const segments: string[] = [];
    let current = this.byId.get(id);
    const guard = new Set<string>();

    while (current && current.id !== ROOT_ID) {
      if (guard.has(current.id)) return null;
      guard.add(current.id);
      segments.push(current.name);
      current = current.parentId === NO_PARENT ? undefined : this.byId.get(current.parentId);
    }
    if (!current) return null;

    const path = segments.length === 0 ? ROOT_PATH : `/${segments.reverse().join("/")}`;
    this.pathCache.set(id, path);
    return path;
  }

  /** The record at `path`, resolved segment by segment through `nameToChild`. */
  recordAt(path: string): VfsNodeRecord | undefined {
    const segments = path === ROOT_PATH ? [] : path.slice(1).split("/");
    let currentId = ROOT_ID;
    for (const segment of segments) {
      const next = this.nameToChild.get(childKey(currentId, foldKey(segment)));
      if (next === undefined) return undefined;
      currentId = next;
    }
    return this.byId.get(currentId);
  }

  /** The id of `parentId`'s child called `name`, or undefined. O(1). */
  childIdByName(parentId: string, name: string): string | undefined {
    return this.nameToChild.get(childKey(parentId, foldKey(name)));
  }

  /** Every direct child id of a folder, unordered. */
  childIds(parentId: string): ReadonlySet<string> {
    return this.childrenOf.get(parentId) ?? EMPTY_SET;
  }

  /**
   * Every descendant id of `id`, depth first, excluding `id` itself.
   *
   * Used by recursive delete and by the cycle check on move.
   */
  descendantsOf(id: string): string[] {
    const out: string[] = [];
    const stack = [...this.childIds(id)];
    while (stack.length > 0) {
      const next = stack.pop() as string;
      out.push(next);
      for (const child of this.childIds(next)) stack.push(child);
    }
    return out;
  }

  /** True when `ancestorId` is `id` or sits above it. Guards move cycles. */
  isAncestorOf(ancestorId: string, id: string): boolean {
    let current: VfsNodeRecord | undefined = this.byId.get(id);
    const guard = new Set<string>();
    while (current) {
      if (current.id === ancestorId) return true;
      if (guard.has(current.id)) return false;
      guard.add(current.id);
      current = current.parentId === NO_PARENT ? undefined : this.byId.get(current.parentId);
    }
    return false;
  }

  /**
   * One folder's contents, sorted and paged inside the index.
   *
   * A folder of five thousand files hands back a page, not five thousand nodes
   * for the caller to slice.
   */
  list(parentId: string, options: VfsListOptions = {}): VfsSearchResult {
    const sort = options.sort ?? DEFAULT_SORT;
    let ids = this.sortedChildren(parentId, sort);

    if (options.kinds && options.kinds.length > 0) {
      const kinds = new Set(options.kinds);
      ids = ids.filter((id) => kinds.has(this.byId.get(id)?.kind ?? "file"));
    }

    return this.page(ids, options.offset, options.limit);
  }

  /**
   * A cross-folder query.
   *
   * Starts from the smallest index set the query names, so a type or facet
   * filter never degrades into a pass over every node. Only a bare name search
   * falls back to scanning, which at ten thousand nodes is a few milliseconds.
   */
  search(query: VfsSearchQuery): VfsSearchResult {
    let underId: string | null = null;
    if (query.under !== undefined) {
      const folder = this.recordAt(query.under);
      // A subtree that does not exist contains nothing. Answering "no matches"
      // is the honest result; falling through would have searched everywhere.
      if (!folder) return { nodes: [], total: 0 };
      underId = folder.id;
    }

    const candidates = this.candidateIds(query);
    const includeBuiltIns = query.includeBuiltIns ?? true;
    const name = query.name ? foldKey(query.name) : null;

    const matched: VfsNodeRecord[] = [];
    for (const id of candidates) {
      const record = this.byId.get(id);
      if (!record || record.kind !== "file") continue;
      if (!includeBuiltIns && record.origin === "builtin") continue;
      if (name !== null && !record.nameKey.includes(name)) continue;
      if (underId !== null && !this.isAncestorOf(underId, record.id)) continue;
      // A record with no path is no node, and is not in what is returned: the
      // total has to be the files a caller can page through to the end.
      if (this.pathOf(record.id) === null) continue;
      matched.push(record);
    }

    const sort = query.sort ?? DEFAULT_SORT;
    matched.sort((a, b) => compare(a, b, sort));
    return this.page(
      matched.map((record) => record.id),
      query.offset,
      query.limit,
    );
  }

  /**
   * The records whose folder is missing: each the top of something no path
   * leads to. What is inside a lost folder still has its folder, and comes back
   * with it.
   */
  orphans(): VfsNodeRecord[] {
    return [...this.byId.values()].filter((record) => record.id !== ROOT_ID && !this.byId.has(record.parentId));
  }

  /** Every distinct extension currently present, for the browser's filter. */
  extensionsInUse(): string[] {
    return [...this.byExt.entries()].filter(([, ids]) => ids.size > 0).map(([ext]) => ext).sort();
  }

  /** Every distinct type id currently present, for the browser's filter. */
  typeIdsInUse(): string[] {
    return [...this.byType.entries()].filter(([, ids]) => ids.size > 0).map(([id]) => id).sort();
  }

  /** Total payload bytes and node counts, for the space meter. */
  totals(): { bytes: number; files: number; folders: number } {
    let bytes = 0;
    let files = 0;
    let folders = 0;
    for (const record of this.byId.values()) {
      if (record.id === ROOT_ID) continue;
      // Out of reach is out of the count: nobody could free those bytes.
      if (this.pathOf(record.id) === null) continue;
      if (record.kind === "folder") {
        folders += 1;
      } else {
        files += 1;
        bytes += record.size;
      }
    }
    return { bytes, files, folders };
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  /**
   * The narrowest set of ids the query's indexed fields allow.
   *
   * Intersecting the smallest set first keeps the work proportional to the
   * answer rather than to the filesystem.
   */
  private candidateIds(query: VfsSearchQuery): Iterable<string> {
    const sets: Array<Set<string>> = [];

    if (query.typeIds && query.typeIds.length > 0) {
      sets.push(unionOf(this.byType, query.typeIds));
    }
    if (query.extensions && query.extensions.length > 0) {
      sets.push(unionOf(this.byExt, query.extensions.map(foldKey)));
    }
    if (query.facets) {
      for (const [key, values] of Object.entries(query.facets)) {
        sets.push(unionOf(this.byFacet, values.map((value) => facetIndexKey(key, value))));
      }
    }

    if (sets.length === 0) return this.byId.keys();

    sets.sort((a, b) => a.size - b.size);
    let result = sets[0];
    for (let i = 1; i < sets.length; i += 1) {
      const next = sets[i];
      result = new Set([...result].filter((id) => next.has(id)));
      if (result.size === 0) break;
    }
    return result;
  }

  private sortedChildren(parentId: string, sort: VfsSort): string[] {
    const key = `${parentId}${String.fromCharCode(0)}${sortKeyOf(sort)}`;
    const cached = this.sortCache.get(key);
    if (cached) return cached;

    const records: VfsNodeRecord[] = [];
    for (const id of this.childIds(parentId)) {
      const record = this.byId.get(id);
      if (record) records.push(record);
    }
    records.sort((a, b) => compare(a, b, sort));

    const ids = records.map((record) => record.id);
    this.sortCache.set(key, ids);
    return ids;
  }

  private page(ids: string[], offset = 0, limit?: number): VfsSearchResult {
    const total = ids.length;
    const start = Math.max(0, offset);
    const end = limit === undefined ? total : start + Math.max(0, limit);
    const nodes: VfsNode[] = [];
    for (const id of ids.slice(start, end)) {
      const node = this.getNode(id);
      if (node) nodes.push(node);
    }
    return { nodes, total };
  }
}

const EMPTY_SET: ReadonlySet<string> = new Set();

function childKey(parentId: string, nameKey: string): string {
  return `${parentId}${String.fromCharCode(0)}${nameKey}`;
}

function addTo(map: Map<string, Set<string>>, key: string, id: string): void {
  const existing = map.get(key);
  if (existing) {
    existing.add(id);
    return;
  }
  map.set(key, new Set([id]));
}

function removeFrom(map: Map<string, Set<string>>, key: string, id: string): void {
  const existing = map.get(key);
  if (!existing) return;
  existing.delete(id);
  if (existing.size === 0) map.delete(key);
}

function unionOf(map: Map<string, Set<string>>, keys: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const key of keys) {
    const ids = map.get(key);
    if (!ids) continue;
    for (const id of ids) out.add(id);
  }
  return out;
}
