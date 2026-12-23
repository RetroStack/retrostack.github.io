/**
 * Reads that overlap a commit.
 *
 * A write is readable from the moment it is staged: until its commit lands the
 * content is held in memory, and after that the backend has it. A read of many
 * files decides which of the two to ask per file, and then waits on the
 * backend. A commit that lands during that wait moves a file from the one to
 * the other.
 */

import { FileSystem } from "../FileSystem";
import { MemoryBackend } from "../MemoryBackend";
import type { VfsPayload } from "../types";

const bytes = (...values: number[]): VfsPayload => ({ encoding: "bytes", data: new Uint8Array(values) });

describe("reading many files while a write lands", () => {
  it("hands back the content of the file whose write landed during the read", async () => {
    const backend = new MemoryBackend();
    const fs = new FileSystem(backend);
    await fs.initialize();
    await fs.writeFile("/stored.chr", bytes(1));
    const stored = fs.stat("/stored.chr")!.id;

    // The backend answers for the stored file only once the other file's commit has landed.
    const readContentMany = backend.readContentMany.bind(backend);
    let landed: Promise<void> = Promise.resolve();
    jest.spyOn(backend, "readContentMany").mockImplementation(async (ids) => {
      await landed;
      return readContentMany(ids);
    });

    const pending = fs.writeFileSync("/pending.chr", bytes(7, 7));
    landed = fs.flush();
    const files = await fs.readFilesMany([stored, pending.id]);

    expect([...(files.get(stored)!.payload.data as Uint8Array)]).toEqual([1]);
    expect([...(files.get(pending.id)!.payload.data as Uint8Array)]).toEqual([7, 7]);
  });
});
