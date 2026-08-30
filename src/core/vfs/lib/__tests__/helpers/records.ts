/**
 * Record builders for the index and filesystem tests.
 *
 * Kept out of the suites themselves so a test reads as the behaviour it pins
 * rather than as twenty lines of record construction.
 */

import { foldKey } from "@/core/vfs/lib/path";
import { NO_PARENT, ROOT_ID, createRootRecord, type VfsNodeRecord } from "@/core/vfs/lib/records";
import type { VfsFacetValue } from "@/core/vfs/lib/types";

let counter = 0;

/** Deterministic ids, so a failure names the same node on every run. */
export function testId(prefix = "n"): string {
  counter += 1;
  return `${prefix}-${counter}`;
}

export function resetTestIds(): void {
  counter = 0;
}

export interface RecordOverrides {
  id?: string;
  parentId?: string;
  name?: string;
  ext?: string;
  typeId?: string;
  toolId?: string;
  size?: number;
  createdAt?: number;
  updatedAt?: number;
  readOnly?: boolean;
  locked?: boolean;
  origin?: "user" | "builtin";
  builtinKey?: string;
  isPinned?: boolean;
  tags?: string[];
  facets?: Record<string, VfsFacetValue>;
}

export function fileRecord(overrides: RecordOverrides = {}): VfsNodeRecord {
  const name = overrides.name ?? `${testId("file")}.chr`;
  return {
    id: overrides.id ?? testId(),
    parentId: overrides.parentId ?? ROOT_ID,
    kind: "file",
    name,
    nameKey: foldKey(name),
    ext: overrides.ext ?? "chr",
    typeId: overrides.typeId ?? "character-rom",
    toolId: overrides.toolId ?? "character-editor",
    encoding: "bytes",
    size: overrides.size ?? 1024,
    createdAt: overrides.createdAt ?? 1_000,
    updatedAt: overrides.updatedAt ?? 1_000,
    readOnly: overrides.readOnly ?? false,
    locked: overrides.locked ?? false,
    origin: overrides.origin ?? "user",
    builtinKey: overrides.builtinKey ?? "",
    builtinVersion: 0,
    isPinned: overrides.isPinned ?? false,
    tags: overrides.tags ?? [],
    facets: overrides.facets ?? {},
  };
}

export function folderRecord(overrides: RecordOverrides = {}): VfsNodeRecord {
  const name = overrides.name ?? testId("folder");
  return {
    ...fileRecord({ ...overrides, name }),
    kind: "folder",
    ext: "",
    typeId: "",
    toolId: "",
    size: 0,
  };
}

export function rootRecord(): VfsNodeRecord {
  return createRootRecord(0);
}

/** The parentId a root-level node carries, re-exported for readability. */
export { NO_PARENT, ROOT_ID };
