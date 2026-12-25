import type { ImportJob, ImportRequest, ImportResponse, ImportResult } from "@/tools/schematics/worker/protocol";
import { createImportWorker } from "@/tools/schematics/worker/importWorkerFactory";

/**
 * Imports a project in a worker of its own, which ends with the answer, or when `signal`
 * aborts, as when the user leaves the page mid-import.
 */
export function importInWorker(job: ImportJob, { signal, createWorker = createImportWorker }: { signal?: AbortSignal; createWorker?: () => Worker } = {}): Promise<ImportResult> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("The import was cancelled.", "AbortError"));
    const worker = createWorker();
    const finish = () => {
      worker.terminate();
      signal?.removeEventListener("abort", abort);
    };
    const abort = () => {
      finish();
      reject(new DOMException("The import was cancelled.", "AbortError"));
    };
    signal?.addEventListener("abort", abort);
    worker.onmessage = ({ data }: MessageEvent<ImportResponse>) => {
      finish();
      if (data.type === "done") resolve({ entry: data.entry, files: data.files, report: data.report });
      else reject(new Error(data.message));
    };
    worker.onerror = (event) => {
      finish();
      reject(new Error(event.message || "The import stopped unexpectedly."));
    };
    // An answer that cannot be read is no answer: without this the import never ends.
    worker.onmessageerror = () => {
      finish();
      reject(new Error("The import worker sent an unreadable reply."));
    };
    worker.postMessage({ type: "import", ...job } satisfies ImportRequest);
  });
}
