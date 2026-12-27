"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFileSystem } from "@/core/vfs/hooks/useFileSystem";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import type { VfsNode } from "@/core/vfs/lib/types";
import { importInWorker } from "@/tools/schematics/lib/import/importInWorker";
import { readDroppedFolders, readProjectFiles, type ProjectSourceFiles } from "@/tools/schematics/lib/import/readProjectFiles";
import type { ProjectCandidate } from "@/tools/schematics/lib/kicad/bundle/projectCandidates";
import { loadHostedIndex as loadSiteIndex, type LoadHostedIndex } from "@/tools/schematics/lib/storage/hostedIndex";
import { saveImportedProject } from "@/tools/schematics/lib/storage/projectFiles";
import type { ImportJob, ImportResult } from "@/tools/schematics/worker/protocol";
import { errorMessage } from "@/core/lib/errors";

export type ImportState =
  | { step: "idle" }
  | { step: "reading"; name: string }
  | { step: "choosing"; sourceName: string; candidates: ProjectCandidate[] }
  | { step: "importing"; name: string }
  /** Saved; `result` is absent for a project file that was saved as it was. */
  | { step: "imported"; node: VfsNode; result?: ImportResult }
  /** A project file that only links to a hosted project, which the library already has. */
  | { step: "linked"; projectId: string }
  | { step: "failed"; message: string };

export interface UseProjectImportOptions {
  fs?: FileSystem;
  /** Runs one import; in a worker, unless a test runs it in place. */
  runJob?: (job: ImportJob, options: { signal: AbortSignal }) => Promise<ImportResult>;
  /** Told once, as a project is saved; `result` is absent for a project file saved as it was. */
  onImported?: (node: VfsNode, result?: ImportResult) => void;
  /** Loads the list of the projects the site hosts, to check a file that only links to one. */
  loadHostedIndex?: LoadHostedIndex;
}

/**
 * Why nothing can be imported while this browser's file store is not open:
 * one sentence for the page and for the agent's tool. `storageError` is why
 * the store could not be opened, or null while it is still being opened.
 */
export function storageUnavailableMessage(storageError: string | null): string {
  return storageError
    ? `This browser's files could not be opened, so nothing can be imported: ${storageError}`
    : "This browser's files are still being opened. Try again in a moment.";
}

/** Reads what the user picked, imports the project in it, and saves it to the projects folder. */
export function useProjectImport({ fs: provided, runJob = importInWorker, onImported, loadHostedIndex = loadSiteIndex }: UseProjectImportOptions = {}) {
  const { fs, error: storageError } = useFileSystem(provided);
  const [state, setState] = useState<ImportState>({ step: "idle" });
  const source = useRef<{ sourceName: string; texts: Record<string, string> } | null>(null);
  const running = useRef<AbortController | null>(null);

  // Leaving the page ends an import still running.
  useEffect(() => () => running.current?.abort(), []);

  const importCandidate = useCallback(
    async (candidate: ProjectCandidate) => {
      if (!fs || !source.current) return;
      const controller = new AbortController();
      running.current = controller;
      setState({ step: "importing", name: candidate.name });
      try {
        const result = await runJob({ ...source.current, project: candidate.path }, { signal: controller.signal });
        // Cancel, or leaving the page, can cross with the job's answer: an answer that comes after it is not saved.
        if (controller.signal.aborted) return;
        const node = await saveImportedProject(fs, { entry: result.entry, files: new Map(Object.entries(result.files)) });
        // Nor is a project announced or opened once the page has been put back to the start, or left, while it was being saved.
        if (controller.signal.aborted) return;
        setState({ step: "imported", node, result });
        onImported?.(node, result);
      } catch (error) {
        // A cancelled import has already gone back to the start.
        if (!controller.signal.aborted) setState({ step: "failed", message: errorMessage(error) });
      }
    },
    [fs, runJob, onImported],
  );

  /** Reads what was picked or dropped, by the name it goes by while it is read, and imports the project in it. */
  const importFrom = useCallback(
    async (name: string, readSource: () => Promise<ProjectSourceFiles>) => {
      // Said, not swallowed: a drop on a page whose file store had not opened did nothing at all.
      if (!fs) return setState({ step: "failed", message: storageUnavailableMessage(storageError?.message ?? null) });
      // An import still running is ended first, so two never save side by side.
      running.current?.abort();
      setState({ step: "reading", name });
      try {
        const read = await readSource();
        if (read.kind === "document") {
          const { bundle } = read.document;
          if (bundle.location === "hosted") {
            // A link to a project the site has since dropped is said to be one. It was reported as a
            // project the library lists, with a link to a page that is not there. When the list
            // cannot be loaded (offline, say) the project cannot be said to be gone, and is linked.
            const hosted = await loadHostedIndex().then(
              (index) => index.projects.some((project) => project.id === bundle.projectId),
              () => true,
            );
            if (!hosted) throw new Error("This file links to a hosted project the site no longer has.");
            return setState({ step: "linked", projectId: bundle.projectId });
          }
          const node = await saveImportedProject(fs, { entry: bundle.entry, files: new Map(Object.entries(bundle.files)) });
          setState({ step: "imported", node });
          return onImported?.(node);
        }
        source.current = { sourceName: read.sourceName, texts: Object.fromEntries(read.texts) };
        if (read.candidates.length === 1) return importCandidate(read.candidates[0]!);
        setState({ step: "choosing", sourceName: read.sourceName, candidates: read.candidates });
      } catch (error) {
        setState({ step: "failed", message: errorMessage(error) });
      }
    },
    [fs, storageError, importCandidate, onImported, loadHostedIndex],
  );

  const importFiles = useCallback(
    async (files: readonly File[]) => {
      if (files.length === 0) return;
      return importFrom(files.length === 1 ? files[0]!.name : "the folder", () => readProjectFiles(files));
    },
    [importFrom],
  );

  /** Folders dropped on the page, as the drop hands them over: read as the folder picker's choice is. */
  const importFolders = useCallback(
    async (folders: readonly FileSystemDirectoryEntry[]) => {
      if (folders.length === 0) return;
      return importFrom(folders.length === 1 ? folders[0]!.name : "the folders", () => readDroppedFolders(folders));
    },
    [importFrom],
  );

  const cancel = useCallback(() => {
    running.current?.abort();
    setState({ step: "idle" });
  }, []);
  const reset = useCallback(() => setState({ step: "idle" }), []);

  return { state, ready: fs !== null, storageError: storageError?.message ?? null, importFiles, importFolders, importCandidate, cancel, reset };
}
