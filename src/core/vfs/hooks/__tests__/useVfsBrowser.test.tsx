import { act, renderHook } from "@testing-library/react";
import { useVfsBrowser } from "../useVfsBrowser";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";

async function makeFileSystem(): Promise<FileSystem> {
  const fs = new FileSystem(new MemoryBackend(), {
    journal: new VfsJournal(createMemoryStorage()),
  });
  await fs.initialize();
  await fs.ensureFolder("/Songs/Demos");
  await fs.ensureFolder("/Character ROMs");
  await fs.writeFile("/Songs/intro.rsong.json", { encoding: "json", data: {} }, { typeId: "song" });
  await fs.writeFile(
    "/Songs/notes.chr",
    { encoding: "bytes", data: new Uint8Array(4) },
    {
      typeId: "character-rom",
    },
  );
  return fs;
}

describe("useVfsBrowser", () => {
  it("opens at the root by default", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsBrowser({ fs }));

    expect(result.current.path).toBe("/");
    expect(result.current.nodes.map((node) => node.name)).toEqual(["Character ROMs", "Songs"]);
  });

  it("opens where it was told to, with the tree already open to it", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsBrowser({ fs, initialPath: "/Songs/Demos" }));

    expect(result.current.path).toBe("/Songs/Demos");
    expect([...result.current.expanded]).toEqual(["/Songs", "/Songs/Demos"]);
  });

  it("lists folders before files, the way a file browser always has", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsBrowser({ fs, initialPath: "/Songs" }));

    expect(result.current.nodes.map((node) => node.kind)).toEqual(["folder", "file", "file"]);
  });

  it("opens the tree to wherever it is navigated", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsBrowser({ fs }));

    act(() => result.current.navigate("/Songs/Demos"));

    expect(result.current.path).toBe("/Songs/Demos");
    expect(result.current.expanded.has("/Songs")).toBe(true);
  });

  it("drops the selection on navigation, since it belonged to the other folder", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsBrowser({ fs, initialPath: "/Songs" }));

    act(() => result.current.select(result.current.nodes[1]));
    expect(result.current.selected?.name).toBe("intro.rsong.json");

    act(() => result.current.navigate("/"));
    expect(result.current.selected).toBeNull();
  });

  /*
   * The selection was the node as it was when it was picked. After a lock, a pin
   * or a rename it still said unlocked, unpinned and the old path, and whatever
   * acted on it next acted on a file that was no longer like that, or no longer there.
   */
  describe("the selection, after the file changes", () => {
    async function withIntroSelected() {
      const fs = await makeFileSystem();
      const hook = renderHook(() => useVfsBrowser({ fs, initialPath: "/Songs" }));
      act(() => hook.result.current.select(hook.result.current.nodes[1]));
      expect(hook.result.current.selected?.path).toBe("/Songs/intro.rsong.json");
      return { fs, ...hook };
    }

    it("shows the lock and the pin it was given", async () => {
      const { fs, result } = await withIntroSelected();
      expect(result.current.selected).toMatchObject({ locked: false, isPinned: false });

      await act(async () => {
        await fs.setLocked("/Songs/intro.rsong.json", true);
        await fs.setUserMeta("/Songs/intro.rsong.json", { isPinned: true });
      });

      expect(result.current.selected).toMatchObject({ locked: true, isPinned: true });
    });

    it("follows a rename to the new name and path", async () => {
      const { fs, result } = await withIntroSelected();
      const id = result.current.selected?.id;

      await act(async () => {
        await fs.rename("/Songs/intro.rsong.json", "opening.rsong.json");
      });

      expect(result.current.selected).toMatchObject({ id, name: "opening.rsong.json", path: "/Songs/opening.rsong.json" });
    });

    it("is empty once the file has been deleted", async () => {
      const { fs, result } = await withIntroSelected();

      await act(async () => {
        await fs.remove("/Songs/intro.rsong.json");
      });

      expect(result.current.selected).toBeNull();
    });
  });

  it("toggles a branch open and closed", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsBrowser({ fs }));

    act(() => result.current.toggleExpanded("/Songs"));
    expect(result.current.expanded.has("/Songs")).toBe(true);

    act(() => result.current.toggleExpanded("/Songs"));
    expect(result.current.expanded.has("/Songs")).toBe(false);
  });

  describe("narrowed to a tool's types", () => {
    it("hides files of every other type", async () => {
      const fs = await makeFileSystem();
      const { result } = renderHook(() =>
        useVfsBrowser({ fs, initialPath: "/Songs", typeIds: ["song"] }),
      );

      expect(result.current.nodes.map((node) => node.name)).toEqual(["Demos", "intro.rsong.json"]);
    });

    it("keeps every folder, since hiding one would strand the file inside it", async () => {
      const fs = await makeFileSystem();
      const { result } = renderHook(() => useVfsBrowser({ fs, typeIds: ["song"] }));

      expect(result.current.nodes.map((node) => node.name)).toEqual(["Character ROMs", "Songs"]);
    });

    it("does not re-filter on every render, given a fresh array each time", async () => {
      const fs = await makeFileSystem();
      const { result, rerender } = renderHook(() =>
        useVfsBrowser({ fs, initialPath: "/Songs", typeIds: ["song"] }),
      );
      const before = result.current.nodes;

      rerender();

      expect(result.current.nodes).toBe(before);
    });
  });

  it("follows a file written elsewhere into the folder being browsed", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsBrowser({ fs, initialPath: "/Songs" }));
    expect(result.current.nodes).toHaveLength(3);

    await act(async () => {
      await fs.writeFile("/Songs/later.rsong.json", { encoding: "json", data: {} });
    });

    expect(result.current.nodes).toHaveLength(4);
  });

  it("renders an empty listing rather than throwing when the folder has gone", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useVfsBrowser({ fs, initialPath: "/Songs/Demos" }));

    await act(async () => {
      await fs.remove("/Songs/Demos");
    });

    expect(result.current.nodes).toHaveLength(0);
  });
});
