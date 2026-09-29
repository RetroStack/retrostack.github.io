import { useEffect, useState } from "react";
import { loadProject, type LoadedProject, type ProjectReader } from "@/tools/schematics/lib/viewer/loadProject";

export type ProjectLoadState = { status: "loading" } | { status: "ready"; project: LoadedProject } | { status: "error"; message: string };

/**
 * Loads a project bundle once per reader; keep the reader stable (memoised) across renders.
 * Without a reader, as while the file that names the project is still being read, it waits.
 */
export function useLoadedProject(reader: ProjectReader | undefined): ProjectLoadState {
  const [state, setState] = useState<ProjectLoadState>({ status: "loading" });
  useEffect(() => {
    if (!reader) return;
    let cancelled = false;
    loadProject(reader).then(
      (project) => {
        if (!cancelled) setState({ status: "ready", project });
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: "error", message: error instanceof Error ? error.message : String(error) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [reader]);
  return state;
}
