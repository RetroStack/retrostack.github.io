"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFileSystem } from "@/core/vfs/hooks/useFileSystem";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import type { VfsNode } from "@/core/vfs/lib/types";
import { importInWorker } from "@/tools/schematics/lib/import/importInWorker";
import { readProjectFiles, type ProjectCandidate } from "@/tools/schematics/lib/import/readProjectFiles";
import { saveImportedProject } from "@/tools/schematics/lib/storage/projectFiles";
import type { ImportJob, ImportResult } from "@/tools/schematics/worker/protocol";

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
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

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
export function useProjectImport({ fs: provided, runJob = importInWorker, onImported }: UseProjectImportOptions = {}) {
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
        const node = await saveImportedProject(fs, { entry: result.entry, files: new Map(Object.entries(result.files)) });
        setState({ step: "imported", node, result });
        onImported?.(node, result);
      } catch (error) {
        // A cancelled import has already gone back to the start.
        if (!controller.signal.aborted) setState({ step: "failed", message: messageOf(error) });
      }
    },
    [fs, runJob, onImported],
  );

  const importFiles = useCallback(
    async (files: readonly File[]) => {
      if (files.length === 0) return;
      // Said, not swallowed: a drop on a page whose file store had not opened did nothing at all.
      if (!fs) return setState({ step: "failed", message: storageUnavailableMessage(storageError?.message ?? null) });
      // An import still running is ended first, so two never save side by side.
      running.current?.abort();
      setState({ step: "reading", name: files.length === 1 ? files[0]!.name : "the folder" });
      try {
        const read = await readProjectFiles(files);
        if (read.kind === "document") {
          const { bundle } = read.document;
          if (bundle.location === "hosted") return setState({ step: "linked", projectId: bundle.projectId });
          const node = await saveImportedProject(fs, { entry: bundle.entry, files: new Map(Object.entries(bundle.files)) });
          setState({ step: "imported", node });
          return onImported?.(node);
        }
        source.current = { sourceName: read.sourceName, texts: Object.fromEntries(read.texts) };
        if (read.candidates.length === 1) return importCandidate(read.candidates[0]!);
        setState({ step: "choosing", sourceName: read.sourceName, candidates: read.candidates });
      } catch (error) {
        setState({ step: "failed", message: messageOf(error) });
      }
    },
    [fs, storageError, importCandidate, onImported],
  );

  const cancel = useCallback(() => {
    running.current?.abort();
    setState({ step: "idle" });
  }, []);
  const reset = useCallback(() => setState({ step: "idle" }), []);

  return { state, ready: fs !== null, storageError: storageError?.message ?? null, importFiles, importCandidate, cancel, reset };
}
