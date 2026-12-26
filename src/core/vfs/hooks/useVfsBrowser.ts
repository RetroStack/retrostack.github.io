/**
 * Navigating the filesystem
 *
 * The state a browsing view has that the filesystem itself does not: where you
 * are, which branches are open, and what is selected. Both dialogs and the
 * Files browser need exactly this, and getting it subtly different in three
 * places is how a Save dialog ends up opening somewhere the Open dialog would
 * not.
 *
 * @module core/vfs/hooks/useVfsBrowser
 */

"use client";

import { useCallback, useMemo, useState } from "react";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { useFileSystem, useVfsListing } from "@/core/vfs/hooks/useFileSystem";
import { normalizePath, ROOT_PATH, splitPath } from "@/core/vfs/lib/path";
import type { VfsNode } from "@/core/vfs/lib/types";

export interface UseVfsBrowserOptions {
  /** Where to open. Defaults to the root. Only read on the first render. */
  initialPath?: string;
  /**
   * Show only files of these types. Folders are always shown, whatever this
   * says - hiding a folder because its contents do not match would leave the
   * user unable to navigate into the one place their file is.
   */
  typeIds?: readonly string[];
  fs?: FileSystem;
}

export interface UseVfsBrowserResult {
  path: string;
  navigate: (path: string) => void;
  /** Every open branch. Ancestors of the current folder are opened for you. */
  expanded: ReadonlySet<string>;
  toggleExpanded: (path: string) => void;
  selected: VfsNode | null;
  select: (node: VfsNode | null) => void;
  /** The current folder's contents, folders first, files narrowed by type. */
  nodes: readonly VfsNode[];
  ready: boolean;
}

/** Folders before files, then by name. The order a file browser has always had. */
const BROWSE_ORDER = {
  sort: { field: "name", direction: "asc" },
} as const;

/** Every folder on the way to a path, so navigating opens the tree to it. */
export function ancestorsOf(path: string): string[] {
  const segments = splitPath(path);
  return segments.map((_, depth) => `/${segments.slice(0, depth + 1).join("/")}`);
}

export function useVfsBrowser({
  initialPath = ROOT_PATH,
  typeIds,
  fs,
}: UseVfsBrowserOptions = {}): UseVfsBrowserResult {
  const [path, setPath] = useState(() => normalizePath(initialPath));
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(ancestorsOf(normalizePath(initialPath))),
  );
  const [picked, setPicked] = useState<VfsNode | null>(null);

  const { fs: open } = useFileSystem(fs);
  const { nodes: listed, ready } = useVfsListing(path, BROWSE_ORDER, fs);

  // The selection as the filesystem holds it now, not as it was when it was
  // picked: a lock, a pin or a rename since then is in it, and a deleted file
  // is no selection. An id outlives a rename; the listing above re-renders
  // this on every change.
  const selected = picked && open ? open.statById(picked.id) : picked;

  const navigate = useCallback((next: string) => {
    const normalized = normalizePath(next);
    setPath(normalized);
    // Opening the tree to where you navigated, rather than leaving the pane
    // showing a branch that no longer relates to the contents beside it.
    setExpanded((current) => new Set([...current, ...ancestorsOf(normalized)]));
    // A selection belongs to the folder it was made in.
    setPicked(null);
  }, []);

  const toggleExpanded = useCallback((target: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(target)) next.add(target);
      return next;
    });
  }, []);

  // `typeIds` is nearly always a fresh array literal from the caller, so the
  // filter is keyed on its contents rather than its identity.
  const typeKey = typeIds ? typeIds.join(",") : "";
  const nodes = useMemo(() => {
    if (!typeKey) return listed;
    const allowed = new Set(typeKey.split(","));
    return listed.filter((node) => node.kind === "folder" || allowed.has(node.typeId));
  }, [listed, typeKey]);

  return { path, navigate, expanded, toggleExpanded, selected, select: setPicked, nodes, ready };
}
