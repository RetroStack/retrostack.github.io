import { act, renderHook, waitFor } from "@testing-library/react";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { useFileSystem, useVfsListing, useVfsNode, useVfsSearch } from "../useFileSystem";
import type { VfsPayload } from "@/core/vfs/lib/types";

const bytes = (...values: number[]): VfsPayload => ({
  encoding: "bytes",
  data: new Uint8Array(values),
});

async function makeFileSystem(): Promise<FileSystem> {
  let clock = 1_000;
  const fs = new FileSystem(new MemoryBackend(), {
    journal: new VfsJournal(createMemoryStorage()),
    now: () => (clock += 1),
  });
  await fs.initialize();
  return fs;
}

describe("useFileSystem", () => {
  it("uses an injected filesystem without opening the shared one", async () => {
    const fs = await makeFileSystem();

    const { result } = renderHook(() => useFileSystem(fs));

    expect(result.current.fs).toBe(fs);
    expect(result.current.ready).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it("reports nothing unavailable when it opened fine", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useFileSystem(fs));
    expect(result.current.unavailable).toBe(false);
  });
});

describe("useVfsListing", () => {
  it("renders a folder's contents with no loading state, because reads are synchronous", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile("/a.chr", bytes(1));
    await fs.writeFile("/b.chr", bytes(2));

    const { result } = renderHook(() => useVfsListing("/", {}, fs));

    expect(result.current.ready).toBe(true);
    expect(result.current.total).toBe(2);
  });

  it("re-renders when a file is added elsewhere", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsListing("/", {}, fs));
    expect(result.current.total).toBe(0);

    await act(async () => {
      await fs.writeFile("/new.chr", bytes(1));
    });

    await waitFor(() => expect(result.current.total).toBe(1));
  });

  it("re-renders when a file is removed", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile("/gone.chr", bytes(1));
    const { result } = renderHook(() => useVfsListing("/", {}, fs));
    expect(result.current.total).toBe(1);

    await act(async () => {
      await fs.remove("/gone.chr");
    });

    await waitFor(() => expect(result.current.total).toBe(0));
  });

  it("pages inside the filesystem rather than handing back everything", async () => {
    const fs = await makeFileSystem();
    for (let i = 0; i < 30; i += 1) {
      await fs.writeFile(`/f${String(i).padStart(2, "0")}.chr`, bytes(i));
    }

    const { result } = renderHook(() => useVfsListing("/", { limit: 5 }, fs));

    expect(result.current.nodes).toHaveLength(5);
    expect(result.current.total).toBe(30);
  });

  it("renders empty for a folder that does not exist rather than throwing", async () => {
    // A folder deleted in another view must not crash a browser still showing it.
    const fs = await makeFileSystem();

    const { result } = renderHook(() => useVfsListing("/nowhere", {}, fs));

    expect(result.current.total).toBe(0);
    expect(result.current.ready).toBe(true);
  });
});

describe("useVfsSearch", () => {
  it("finds files of a type wherever they live", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile("/Deep/one.chr", bytes(1), {
      createParents: true,
      typeId: "character-rom",
    });
    await fs.writeFile("/two.chr", bytes(2), { typeId: "character-rom" });
    await fs.writeFile("/three.bin", bytes(3), { typeId: "binary-rom" });

    const { result } = renderHook(() => useVfsSearch({ typeIds: ["character-rom"] }, fs));

    expect(result.current.total).toBe(2);
  });

  it("re-runs when the filesystem changes", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsSearch({ typeIds: ["song"] }, fs));
    expect(result.current.total).toBe(0);

    await act(async () => {
      await fs.writeFile("/x.rsong.json", { encoding: "json", data: {} }, { typeId: "song" });
    });

    await waitFor(() => expect(result.current.total).toBe(1));
  });

  it("re-runs when the query changes", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile("/a.chr", bytes(1), { typeId: "character-rom" });
    await fs.writeFile("/b.bin", bytes(2), { typeId: "binary-rom" });

    const { result, rerender } = renderHook(
      ({ typeId }: { typeId: string }) => useVfsSearch({ typeIds: [typeId] }, fs),
      { initialProps: { typeId: "character-rom" } },
    );
    expect(result.current.nodes[0].name).toBe("a.chr");

    rerender({ typeId: "binary-rom" });

    expect(result.current.nodes[0].name).toBe("b.bin");
  });
});

describe("useVfsNode", () => {
  it("returns the node at a path", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile("/a.chr", bytes(1));

    const { result } = renderHook(() => useVfsNode("/a.chr", fs));

    expect(result.current.node?.name).toBe("a.chr");
  });

  it("returns null for a path with nothing at it", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsNode("/missing.chr", fs));
    expect(result.current.node).toBeNull();
  });

  it("returns null when asked for nothing", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsNode(null, fs));
    expect(result.current.node).toBeNull();
  });

  it("follows a rename", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile("/a.chr", bytes(1));
    const { result } = renderHook(() => useVfsNode("/b.chr", fs));
    expect(result.current.node).toBeNull();

    await act(async () => {
      await fs.rename("/a.chr", "b.chr");
    });

    await waitFor(() => expect(result.current.node?.name).toBe("b.chr"));
  });
});
