import { importInWorker } from "@/tools/schematics/lib/import/importInWorker";
import type { ImportJob, ImportResponse, ImportResult } from "@/tools/schematics/worker/protocol";

// The real factory holds `import.meta.url`, which ts-jest's CommonJS output cannot compile.
jest.mock("@/tools/schematics/worker/importWorkerFactory", () => ({
  createImportWorker: () => {
    throw new Error("tests pass a worker of their own");
  },
}));

/** A worker that records what it is sent and answers when told to. */
class FakeWorker {
  onmessage: ((event: MessageEvent<ImportResponse>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  posted: unknown[] = [];
  terminated = false;
  postMessage(message: unknown) {
    this.posted.push(message);
  }
  terminate() {
    this.terminated = true;
  }
  answer(data: ImportResponse) {
    this.onmessage?.({ data } as MessageEvent<ImportResponse>);
  }
}

const JOB: ImportJob = { texts: { "p/x.kicad_pro": "{}" }, project: "p/x.kicad_pro", sourceName: "p.zip" };
const RESULT: ImportResult = {
  entry: { id: "x", name: "x", source: { kind: "directory", name: "p.zip" }, stats: {} },
  files: { "project.json": "{}" },
  report: { formatVersion: 1, kind: "import-report", warnings: [], skipped: {}, hierarchy: [], crossref: [] },
};

function start(signal?: AbortSignal) {
  const worker = new FakeWorker();
  const result = importInWorker(JOB, { signal, createWorker: () => worker as unknown as Worker });
  return { worker, result };
}

describe("importInWorker", () => {
  it("sends the job and resolves with the bundle, ending the worker", async () => {
    const { worker, result } = start();
    expect(worker.posted).toEqual([{ type: "import", ...JOB }]);
    worker.answer({ type: "done", ...RESULT });
    await expect(result).resolves.toEqual(RESULT);
    expect(worker.terminated).toBe(true);
  });

  it("rejects with the worker's reason when the import fails", async () => {
    const { worker, result } = start();
    worker.answer({ type: "failed", message: "Expected one .kicad_pro in p.zip, found 0" });
    await expect(result).rejects.toThrow("Expected one .kicad_pro in p.zip, found 0");
    expect(worker.terminated).toBe(true);
  });

  it("rejects when the worker itself fails", async () => {
    const { worker, result } = start();
    worker.onerror?.({ message: "" } as ErrorEvent);
    await expect(result).rejects.toThrow("The import stopped unexpectedly.");
    expect(worker.terminated).toBe(true);
  });

  // A reply that cannot be read settled nothing: the import page waited for an answer that had already come and gone.
  it("rejects, and ends the worker, when its reply cannot be read", async () => {
    const { worker, result } = start();
    worker.onmessageerror?.({} as MessageEvent);
    await expect(result).rejects.toThrow("The import worker sent an unreadable reply.");
    expect(worker.terminated).toBe(true);
  });

  it("ends the worker when the import is abandoned", async () => {
    const controller = new AbortController();
    const { worker, result } = start(controller.signal);
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    expect(worker.terminated).toBe(true);
  });

  it("starts no worker for an import abandoned before it began", async () => {
    const controller = new AbortController();
    controller.abort();
    const createWorker = jest.fn();
    await expect(importInWorker(JOB, { signal: controller.signal, createWorker })).rejects.toMatchObject({ name: "AbortError" });
    expect(createWorker).not.toHaveBeenCalled();
  });
});
