/** @jest-environment jsdom */

/**
 * The branches every VFS hook takes before the filesystem is open, and the
 * ones it takes when a call fails.
 *
 * Hooks branch coverage was the module's weakest number, and what was missing
 * was uniformly the same shape: what each hook returns while `fs` is still
 * null, which is every render of every page until the store opens. A hook that
 * throws there takes the page down before anything can be shown.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { useFileSystem, useVfsListing, useVfsNode, useVfsSearch } from "../useFileSystem";
import { useVfsBrowser } from "../useVfsBrowser";
import { useVfsDocument } from "../useVfsDocument";
import { useVfsSpace } from "../useVfsSpace";
import type { VfsPayload } from "@/core/vfs/lib/types";

/** The filesystem never opens, so every hook stays in its not-ready branch. */
const pending = new Promise<FileSystem>(() => {});
jest.mock("@/core/vfs/lib/instance", () => ({
  getFileSystem: () => pending,
  getOpenFileSystem: () => null,
}));

const bytes = (...values: number[]): VfsPayload => ({
  encoding: "bytes",
  data: new Uint8Array(values),
});

async function makeFileSystem(): Promise<FileSystem> {
  const fs = new FileSystem(new MemoryBackend(), { journal: new VfsJournal(createMemoryStorage()) });
  await fs.initialize();
  return fs;
}

describe("before the filesystem is open", () => {
  it("useFileSystem reports not ready, with nothing to show for it", () => {
    const { result } = renderHook(() => useFileSystem());

    expect(result.current).toMatchObject({ fs: null, ready: false, error: null, unavailable: false });
  });

  it("useVfsListing answers with an empty page rather than throwing", () => {
    const { result } = renderHook(() => useVfsListing("/"));

    // Reads are synchronous by design, so no list surface has a loading state;
    // the empty answer is what stands in until the store opens.
    expect(result.current).toMatchObject({ nodes: [], total: 0, ready: false });
  });

  it("useVfsSearch answers with no matches", () => {
    const { result } = renderHook(() => useVfsSearch({ name: "anything" }));

    expect(result.current).toMatchObject({ nodes: [], total: 0, ready: false });
  });

  it("useVfsNode answers with no node", () => {
    const { result } = renderHook(() => useVfsNode("/a.chr"));

    expect(result.current).toMatchObject({ node: null, ready: false });
  });

  it("useVfsSpace has no reading to report, and refreshing is a no-op", () => {
    const { result } = renderHook(() => useVfsSpace());

    expect(result.current.report).toBeNull();
    act(() => result.current.refresh());
    expect(result.current.report).toBeNull();
  });

  it("useVfsBrowser holds its initial path with nothing in it", () => {
    const { result } = renderHook(() => useVfsBrowser({ initialPath: "/Songs" }));

    expect(result.current.path).toBe("/Songs");
    expect(result.current.nodes).toEqual([]);
  });

  it("useVfsDocument has nothing open and cannot save", () => {
    const { result } = renderHook(() => useVfsDocument({ typeId: "song", toolId: "chiptune" }));

    expect(result.current.node).toBeNull();
    expect(result.current.path).toBeNull();
    // `saveNow` is called from a pagehide handler, where a throw is invisible
    // and there is no time to retry.
    expect(result.current.saveNow(bytes(1))).toBe(false);
  });
});

describe("asking for something that is not there", () => {
  it("useVfsNode returns null for a path the filesystem refuses", async () => {
    const fs = await makeFileSystem();

    const { result } = renderHook(() => useVfsNode("not a path at all", fs));

    // A malformed path is a null node, not a thrown render.
    expect(result.current.node).toBeNull();
  });

  it("useVfsNode returns null when asked for nothing", async () => {
    const fs = await makeFileSystem();

    const { result } = renderHook(() => useVfsNode(null, fs));

    expect(result.current.node).toBeNull();
    expect(result.current.ready).toBe(true);
  });

  it("useVfsSpace refreshes on demand once there is a filesystem", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsSpace(fs));
    await waitFor(() => expect(result.current.report).not.toBeNull());

    await act(async () => {
      await fs.writeFile("/a.chr", bytes(1, 2, 3));
    });

    await waitFor(() => expect(result.current.report?.fileCount).toBe(1));
  });
});

describe("saving a document that cannot be written", () => {
  it("declines rather than throwing when the write is refused", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile("/Songs/one.rsong.json", { encoding: "json", data: {} }, { createParents: true });
    await fs.setLocked("/Songs/one.rsong.json", true);

    const { result } = renderHook(() => useVfsDocument({ typeId: "song", toolId: "chiptune", fs }));
    await act(async () => {
      await result.current.open("/Songs/one.rsong.json");
    });

    // The lock refuses the write; from a pagehide handler the only honest
    // answer is false, and the journal already holds what it can.
    expect(result.current.saveNow({ encoding: "json", data: { bpm: 90 } })).toBe(false);
  });
});
