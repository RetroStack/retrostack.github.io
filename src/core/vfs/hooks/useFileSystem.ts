/**
 * Opening the filesystem from React
 *
 * One hook opens it; the rest read through it. Because reads are synchronous,
 * a listing hook has no loading state of its own once the filesystem is open -
 * it renders the answer and re-renders when a change event says the answer has
 * moved.
 *
 * Every hook takes an optional filesystem, per the repo's injection rule, so a
 * test passes a `MemoryBackend`-backed instance instead of touching the shared
 * one.
 *
 * @module core/vfs/hooks/useFileSystem
 */

"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileSystem, getOpenFileSystem } from "@/core/vfs/lib/instance";
import { VfsError, isVfsError } from "@/core/vfs/lib/errors";
import type {
  VfsListOptions,
  VfsNode,
  VfsSearchQuery,
  VfsSearchResult,
} from "@/core/vfs/lib/types";

export interface UseFileSystemResult {
  /** Null until the filesystem is open. */
  fs: FileSystem | null;
  ready: boolean;
  /** Set when the filesystem could not be opened at all. */
  error: VfsError | null;
  /** True when this browser has no usable storage, which the UI explains. */
  unavailable: boolean;
  retry: () => void;
}

/**
 * Open the filesystem, or report why it could not be.
 *
 * `provided` short-circuits the whole thing, which is how tests and stories
 * supply their own.
 */
export function useFileSystem(provided?: FileSystem): UseFileSystemResult {
  const [opened, setOpened] = useState<FileSystem | null>(getOpenFileSystem());
  const [error, setError] = useState<VfsError | null>(null);
  const [attempt, setAttempt] = useState(0);

  // An injected filesystem is used directly rather than mirrored into state:
  // copying a prop into state is a second source of truth that has to be kept
  // in step, and there is nothing to open.
  const fs = provided ?? opened;

  useEffect(() => {
    if (provided) return;

    let cancelled = false;
    getFileSystem()
      .then((instance) => {
        if (cancelled) return;
        setOpened(instance);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setOpened(null);
        setError(
          isVfsError(caught)
            ? caught
            : new VfsError("IO", "The file store could not be opened.", undefined, caught),
        );
      });

    return () => {
      cancelled = true;
    };
  }, [provided, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return {
    fs,
    ready: fs !== null,
    error,
    unavailable: error?.code === "UNAVAILABLE",
    retry,
  };
}

/**
 * Re-render whenever the filesystem changes.
 *
 * A bare counter through useSyncExternalStore rather than a snapshot: the index
 * is mutable and returns fresh arrays, so a snapshot comparison would either
 * always differ or need a deep equality check on every event.
 */
function useVfsVersion(fs: FileSystem | null): number {
  const version = useRef(0);

  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!fs) return () => {};
      return fs.subscribe(() => {
        version.current += 1;
        onChange();
      });
    },
    [fs],
  );

  return useSyncExternalStore(
    subscribe,
    () => version.current,
    () => version.current,
  );
}

/**
 * One folder's contents, kept current.
 *
 * Returns an empty result rather than throwing while the filesystem is opening
 * or when the path has gone - a browser whose folder was deleted in another
 * view should render empty, not crash.
 */
export function useVfsListing(
  path: string,
  options: VfsListOptions = {},
  provided?: FileSystem,
): VfsSearchResult & { ready: boolean } {
  const { fs, ready } = useFileSystem(provided);
  const version = useVfsVersion(fs);
  const key = JSON.stringify(options);

  const result = useMemo(() => {
    if (!fs) return { nodes: [] as VfsNode[], total: 0 };
    try {
      return fs.list(path, options);
    } catch {
      return { nodes: [] as VfsNode[], total: 0 };
    }
    // `key` stands in for `options`, which is a fresh object on every render;
    // `version` is what brings a change event back into the component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fs, path, key, version]);

  return { ...result, ready };
}

/** A cross-folder query, kept current. */
export function useVfsSearch(
  query: VfsSearchQuery,
  provided?: FileSystem,
): VfsSearchResult & { ready: boolean } {
  const { fs, ready } = useFileSystem(provided);
  const version = useVfsVersion(fs);
  const key = JSON.stringify(query);

  const result = useMemo(() => {
    if (!fs) return { nodes: [] as VfsNode[], total: 0 };
    return fs.search(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fs, key, version]);

  return { ...result, ready };
}

/** One node, kept current. Null while opening, or when it does not exist. */
export function useVfsNode(
  pathOrNull: string | null,
  provided?: FileSystem,
): { node: VfsNode | null; ready: boolean } {
  const { fs, ready } = useFileSystem(provided);
  const version = useVfsVersion(fs);

  const node = useMemo(() => {
    if (!fs || pathOrNull === null) return null;
    try {
      return fs.stat(pathOrNull);
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fs, pathOrNull, version]);

  return { node, ready };
}
