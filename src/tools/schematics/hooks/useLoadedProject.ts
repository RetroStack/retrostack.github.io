import { useCallback, useEffect, useState } from "react";
import { loadProject, type LoadedProject, type ProjectReader } from "@/tools/schematics/lib/viewer/loadProject";
import { errorMessage } from "@/core/lib/errors";

export type ProjectLoadState = { status: "loading" } | { status: "ready"; project: LoadedProject } | { status: "error"; message: string };

/**
 * Loads a project bundle once per reader; keep the reader stable (memoised) across renders.
 * Without a reader, as while the file that names the project is still being read, it waits.
 * `retry` makes a load that failed again, from the same reader.
 */
export function useLoadedProject(reader: ProjectReader | undefined): ProjectLoadState & { retry: () => void } {
  const [state, setState] = useState<ProjectLoadState>({ status: "loading" });
  /** Counts the tries: a load that failed is made again from the same reader. */
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((made) => made + 1);
  }, []);
  useEffect(() => {
    if (!reader) return;
    let cancelled = false;
    loadProject(reader).then(
      (project) => {
        if (!cancelled) setState({ status: "ready", project });
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: "error", message: errorMessage(error) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [reader, attempt]);
  return { ...state, retry };
}
