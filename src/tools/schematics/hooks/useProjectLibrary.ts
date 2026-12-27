"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useFileSystem, useVfsSearch } from "@/core/vfs/hooks/useFileSystem";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import type { ProjectIndexFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { projectItems, type ProjectListItem } from "@/tools/schematics/lib/library/projectItems";
import { loadHostedIndex, type LoadHostedIndex } from "@/tools/schematics/lib/storage/hostedIndex";
import { PROJECT_EXTENSION, PROJECT_TYPE_ID, projectFileText, seedHostedProjects, type ProjectFileText } from "@/tools/schematics/lib/storage/projectFiles";
import { errorMessage } from "@/core/lib/errors";

export interface UseProjectLibraryOptions {
  /** The file system to use; the shared one when absent. */
  fs?: FileSystem;
  /** Loads the hosted index; the page's shared fetch when absent. */
  loadIndex?: LoadHostedIndex;
}

export interface UseProjectLibraryResult {
  items: ProjectListItem[];
  /** True until the file system is open and the hosted projects have their files. */
  loading: boolean;
  /** Why the file system could not be opened; nothing is listed without it. */
  error: string | null;
  /** Why the hosted projects could not be listed; imported ones still are. */
  hostedProblem: string | null;
  togglePinned: (id: string) => Promise<void>;
  /** Renames a project's file; `name` is without the extension. */
  rename: (id: string, name: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** Reads a project's file as its download holds it. */
  projectFile: (id: string) => Promise<ProjectFileText>;
}

const PROJECT_FILES = { typeIds: [PROJECT_TYPE_ID] };

/** The KiCad projects in the file system, with the hosted ones seeded on the first visit. */
export function useProjectLibrary({ fs: provided, loadIndex = loadHostedIndex }: UseProjectLibraryOptions = {}): UseProjectLibraryResult {
  const { fs, error } = useFileSystem(provided);
  const { nodes } = useVfsSearch(PROJECT_FILES, provided);
  const [index, setIndex] = useState<ProjectIndexFile>();
  const [hostedProblem, setHostedProblem] = useState<string | null>(null);
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    if (!fs) return;
    let cancelled = false;
    loadIndex()
      .then(async (loaded) => {
        if (cancelled) return;
        setIndex(loaded);
        await seedHostedProjects(fs, loaded);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setHostedProblem(errorMessage(caught));
      })
      .finally(() => {
        if (!cancelled) setSeeded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [fs, loadIndex]);

  const items = useMemo(() => projectItems(nodes, index), [nodes, index]);

  const find = useCallback(
    (id: string) => {
      const item = items.find((candidate) => candidate.id === id);
      if (!fs || !item) throw new Error("That project is no longer in the library.");
      return { fs, item };
    },
    [fs, items],
  );
  const togglePinned = useCallback(async (id: string) => {
    const { fs: files, item } = find(id);
    await files.setUserMeta(item.path, { isPinned: !item.isPinned });
  }, [find]);
  const rename = useCallback(async (id: string, name: string) => {
    const { fs: files, item } = find(id);
    await files.rename(item.path, `${name.trim()}.${PROJECT_EXTENSION}`);
  }, [find]);
  const remove = useCallback(async (id: string) => {
    const { fs: files, item } = find(id);
    await files.remove(item.path);
  }, [find]);

  const projectFile = useCallback(async (id: string) => {
    const { fs: files, item } = find(id);
    return projectFileText(files, item.id);
  }, [find]);

  return { items, loading: !error && (!fs || !seeded), error: error?.message ?? null, hostedProblem, togglePinned, rename, remove, projectFile };
}
