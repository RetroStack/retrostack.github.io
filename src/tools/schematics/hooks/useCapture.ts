import { useEffect, useState } from "react";
import { checkCaptureFile, type CaptureFile } from "@/tools/schematics/lib/scope/captureTypes";
import type { AnnotationsReader } from "@/tools/schematics/lib/viewer/loadProject";
import { errorMessage } from "@/core/lib/errors";

export type CaptureState = { status: "loading" } | { status: "ready"; capture: CaptureFile } | { status: "error"; message: string };

/** Reads a capture file from a project's annotations, through the project's reader, and checks it. */
export async function readCapture(annotations: AnnotationsReader | undefined, path: string): Promise<CaptureFile> {
  if (!annotations) throw new Error("This project keeps no captures");
  const data = await annotations.read(path);
  if (data === undefined) throw new Error(`${path} is missing`);
  return checkCaptureFile(data);
}

/** Loads a capture file from a project's annotations, through the project's reader, when it is first shown. */
export function useCapture(annotations: AnnotationsReader | undefined, path: string): CaptureState {
  const [state, setState] = useState<CaptureState>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    readCapture(annotations, path).then(
      (capture) => {
        if (!cancelled) setState({ status: "ready", capture });
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: "error", message: errorMessage(error) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [annotations, path]);
  return state;
}
