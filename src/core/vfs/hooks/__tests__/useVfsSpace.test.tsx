/**
 * The space hook.
 *
 * Two behaviours are worth pinning: the number follows writes without a poll,
 * and a slow `estimate()` cannot let a stale answer overwrite a fresh one.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { useVfsSpace } from "../useVfsSpace";
import type { VfsPayload, VfsSpaceReport } from "@/core/vfs/lib/types";

const bytes = (length: number): VfsPayload => ({
  encoding: "bytes",
  data: new Uint8Array(length),
});

async function makeFileSystem(): Promise<FileSystem> {
  const fs = new FileSystem(new MemoryBackend(), {
    journal: new VfsJournal(createMemoryStorage()),
  });
  await fs.initialize();
  return fs;
}

describe("useVfsSpace", () => {
  it("reports nothing until the first reading has been taken", async () => {
    const fs = await makeFileSystem();

    const { result } = renderHook(() => useVfsSpace(fs));

    expect(result.current.report).toBeNull();
    await waitFor(() => expect(result.current.report).not.toBeNull());
  });

  it("counts what the filesystem holds", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile("/a.chr", bytes(2048));

    const { result } = renderHook(() => useVfsSpace(fs));

    await waitFor(() => expect(result.current.report?.fileCount).toBe(1));
    expect(result.current.report?.vfsBytes).toBe(2048);
  });

  it("follows a write without being asked, since only a write moves the number", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsSpace(fs));
    await waitFor(() => expect(result.current.report?.fileCount).toBe(0));

    await act(async () => {
      await fs.writeFile("/later.chr", bytes(512));
    });

    await waitFor(() => expect(result.current.report?.fileCount).toBe(1));
    expect(result.current.report?.vfsBytes).toBe(512);
  });

  it("re-reads on demand", async () => {
    const fs = await makeFileSystem();
    const space = jest.spyOn(fs, "space");
    const { result } = renderHook(() => useVfsSpace(fs));
    await waitFor(() => expect(result.current.report).not.toBeNull());
    const before = space.mock.calls.length;

    act(() => result.current.refresh());

    await waitFor(() => expect(space.mock.calls.length).toBe(before + 1));
    space.mockRestore();
  });

  it("ignores a slow reading that resolves after a newer one", async () => {
    // estimate() is async, so two writes in quick succession can come back out
    // of order. The older answer must not win.
    const fs = await makeFileSystem();
    const resolvers: Array<(report: VfsSpaceReport) => void> = [];
    jest
      .spyOn(fs, "space")
      .mockImplementation(() => new Promise((resolve) => resolvers.push(resolve)));

    const { result } = renderHook(() => useVfsSpace(fs));
    act(() => result.current.refresh());

    await act(async () => {
      resolvers[1]({ ...emptyReport, fileCount: 9 });
      resolvers[0]({ ...emptyReport, fileCount: 1 });
    });

    expect(result.current.report?.fileCount).toBe(9);
  });

  it("stops reporting once unmounted", async () => {
    const fs = await makeFileSystem();
    const { unmount } = renderHook(() => useVfsSpace(fs));
    await act(async () => {});

    unmount();

    // The subscription is gone, so a later write reaches no listener.
    await act(async () => {
      await fs.writeFile("/after-unmount.chr", bytes(16));
    });
  });
});

const emptyReport: VfsSpaceReport = {
  vfsBytes: 0,
  fileCount: 0,
  folderCount: 0,
  usage: null,
  quota: null,
  available: null,
  persisted: false,
  estimateAvailable: false,
};
