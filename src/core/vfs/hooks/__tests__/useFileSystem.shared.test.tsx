/**
 * Opening the *shared* filesystem, which is the path every page takes.
 *
 * The injected-instance tests live next door; these exercise the branch that
 * actually calls getFileSystem, including the failure the UI has to explain.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import { VfsError } from "@/core/vfs/lib/errors";

const getFileSystem = jest.fn();
const getOpenFileSystem = jest.fn(() => null);

jest.mock("@/core/vfs/lib/instance", () => ({
  getFileSystem: () => getFileSystem(),
  getOpenFileSystem: () => getOpenFileSystem(),
}));

// Imported after the mock is registered, so the hook picks it up.
import { useFileSystem } from "../useFileSystem";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";

async function makeFileSystem(): Promise<FileSystem> {
  const fs = new FileSystem(new MemoryBackend(), {
    journal: new VfsJournal(createMemoryStorage()),
  });
  await fs.initialize();
  return fs;
}

beforeEach(() => {
  jest.clearAllMocks();
  getOpenFileSystem.mockReturnValue(null);
});

describe("opening the shared filesystem", () => {
  it("reports not ready until the open resolves", async () => {
    const fs = await makeFileSystem();
    getFileSystem.mockReturnValue(new Promise((resolve) => setTimeout(() => resolve(fs), 0)));

    const { result } = renderHook(() => useFileSystem());
    expect(result.current.ready).toBe(false);

    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.fs).toBe(fs);
  });

  it("uses an already-open instance on the first render, with no flash of not-ready", async () => {
    const fs = await makeFileSystem();
    getOpenFileSystem.mockReturnValue(fs as never);
    getFileSystem.mockResolvedValue(fs);

    const { result } = renderHook(() => useFileSystem());

    expect(result.current.ready).toBe(true);
  });

  it("surfaces an unusable browser as its own state, so the UI can explain it", async () => {
    getFileSystem.mockRejectedValue(
      new VfsError("UNAVAILABLE", "This browser has no usable storage for files."),
    );

    const { result } = renderHook(() => useFileSystem());

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.unavailable).toBe(true);
    expect(result.current.ready).toBe(false);
  });

  it("wraps a failure that is not already a filesystem error", async () => {
    getFileSystem.mockRejectedValue(new Error("something else"));

    const { result } = renderHook(() => useFileSystem());

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error?.code).toBe("IO");
    expect(result.current.unavailable).toBe(false);
  });

  it("opens again on retry, which is what a blocked upgrade needs", async () => {
    // A blocked open resolves once the other tab closes, so the user is offered
    // a retry rather than a reload.
    const fs = await makeFileSystem();
    getFileSystem
      .mockRejectedValueOnce(new VfsError("IO", "another tab is upgrading"))
      .mockResolvedValueOnce(fs);

    const { result } = renderHook(() => useFileSystem());
    await waitFor(() => expect(result.current.error).not.toBeNull());

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.error).toBeNull();
  });

  it("does not set state after unmounting", async () => {
    const fs = await makeFileSystem();
    let resolve: (value: FileSystem) => void = () => {};
    getFileSystem.mockReturnValue(new Promise<FileSystem>((r) => (resolve = r)));
    const error = jest.spyOn(console, "error").mockImplementation(() => {});

    const { unmount } = renderHook(() => useFileSystem());
    unmount();
    resolve(fs);
    await Promise.resolve();

    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
