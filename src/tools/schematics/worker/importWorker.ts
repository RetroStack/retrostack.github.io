/**
 * The import worker: builds a project's bundle off the main thread, as a mainboard takes
 * seconds. One job per worker; the page ends the worker when the answer arrives.
 */
import type { ImportRequest, ImportResponse } from "@/tools/schematics/worker/protocol";
import { runImport } from "@/tools/schematics/worker/runImport";

self.onmessage = async (event: MessageEvent<ImportRequest>) => {
  let response: ImportResponse;
  try {
    response = { type: "done", ...(await runImport(event.data)) };
  } catch (error) {
    response = { type: "failed", message: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(response);
};
