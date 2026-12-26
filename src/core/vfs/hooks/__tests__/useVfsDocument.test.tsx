import { act, renderHook, waitFor } from "@testing-library/react";
import { useVfsDocument } from "../useVfsDocument";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { vfsLastFolderKey } from "@/core/vfs/lib/keys";
import type { VfsPayload } from "@/core/vfs/lib/types";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";

const TOOL = "chiptune";
const TYPE = "song";

const song = (bpm: number): VfsPayload => ({ encoding: "json", data: { bpm } });

async function makeFileSystem(): Promise<FileSystem> {
  const fs = await createMemoryFileSystem();
  await fs.ensureFolder("/Songs");
  await fs.writeFile("/Songs/intro.rsong.json", song(120), { typeId: TYPE });
  return fs;
}

/** Where the hook remembers the folder last saved into: a store of the test's own, never the browser's. */
let storage: ReturnType<typeof createMemoryStorage>;
function open(fs: FileSystem) {
  return renderHook(() => useVfsDocument({ toolId: TOOL, typeId: TYPE, fs, storage }));
}

beforeEach(() => {
  storage = createMemoryStorage();
  localStorage.clear();
});
// The hook is given a store, so the browser's own is never written to.
afterEach(() => expect(localStorage.length).toBe(0));

describe("useVfsDocument", () => {
  it("starts with nothing open", async () => {
    const fs = await makeFileSystem();
    const { result } = open(fs);

    expect(result.current.node).toBeNull();
    expect(result.current.path).toBeNull();
    expect(result.current.isDirty).toBe(false);
  });

  it("requires Save As while nothing is open, since there is nowhere to write", async () => {
    const fs = await makeFileSystem();
    const { result } = open(fs);

    expect(result.current.needsSaveAs).toBe(true);
    await act(async () => {
      expect(await result.current.save(song(1))).toBe(false);
    });
  });

  describe("opening", () => {
    it("reads a file by path and adopts it", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);

      await act(async () => {
        const file = await result.current.open("/Songs/intro.rsong.json");
        expect(file?.payload.data).toEqual({ bpm: 120 });
      });

      expect(result.current.path).toBe("/Songs/intro.rsong.json");
      expect(result.current.needsSaveAs).toBe(false);
    });

    it("reads a file by id, which is what the Files browser hands over", async () => {
      const fs = await makeFileSystem();
      const id = fs.stat("/Songs/intro.rsong.json")!.id;
      const { result } = open(fs);

      await act(async () => {
        await result.current.open(id);
      });

      expect(result.current.path).toBe("/Songs/intro.rsong.json");
    });

    it("reports a file that is not there rather than throwing at the tool", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);

      await act(async () => {
        expect(await result.current.open("/Songs/gone.rsong.json")).toBeNull();
      });

      expect(result.current.error?.code).toBe("NOT_FOUND");
      expect(result.current.node).toBeNull();
    });
  });

  describe("the open file's identity", () => {
    it("survives a rename made somewhere else, because it is held by id", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);
      await act(async () => {
        await result.current.open("/Songs/intro.rsong.json");
      });

      await act(async () => {
        await fs.rename("/Songs/intro.rsong.json", "opening.rsong.json");
      });

      expect(result.current.path).toBe("/Songs/opening.rsong.json");
    });

    it("survives a folder rename above it", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);
      await act(async () => {
        await result.current.open("/Songs/intro.rsong.json");
      });

      await act(async () => {
        await fs.rename("/Songs", "Music");
      });

      expect(result.current.path).toBe("/Music/intro.rsong.json");
    });

    /*
     * A tool with a store of its own has read the file already: the character
     * editor loads a set through its library. `open` would read it a second
     * time to learn what the tool knows.
     */
    it("adopts a file the tool read itself, by id, without reading it again", async () => {
      const fs = await makeFileSystem();
      const id = fs.stat("/Songs/intro.rsong.json")!.id;
      const read = jest.spyOn(fs, "readFileById");
      const { result } = open(fs);

      act(() => result.current.adopt(id));

      expect(read).not.toHaveBeenCalled();
      expect(result.current.path).toBe("/Songs/intro.rsong.json");
      expect(result.current.needsSaveAs).toBe(false);
      expect(result.current.suggestedFolder).toBe("/Songs");
      // And it is followed as an opened file is: a lock put on it elsewhere shows here.
      await act(async () => {
        await fs.setLocked("/Songs/intro.rsong.json", true);
      });
      expect(result.current.needsSaveAs).toBe(true);
    });

    // The tool's own store may hold what the file store does not: a test's stand-in, or a set that is no file yet.
    it("adopts nothing for an id the file store does not know, and so reports nothing missing", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);

      act(() => result.current.adopt("not-a-file"));

      expect(result.current.node).toBeNull();
      expect(result.current.missing).toBe(false);
    });

    it("says the open file is missing once it has been deleted, and not before", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);
      expect(result.current.missing).toBe(false);
      act(() => result.current.adopt(fs.stat("/Songs/intro.rsong.json")!.id));
      expect(result.current.missing).toBe(false);

      await act(async () => {
        await fs.remove("/Songs/intro.rsong.json");
      });

      expect(result.current.missing).toBe(true);
      expect(result.current.needsSaveAs).toBe(true);
      // With no file of its own to save beside, Save As starts where the tool last saved, or in the type's folder.
      expect(result.current.suggestedFolder).toBe("/Songs");
    });

    it("lets go of an adopted file when handed nothing", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);
      act(() => result.current.adopt(fs.stat("/Songs/intro.rsong.json")!.id));

      act(() => result.current.adopt(null));

      expect(result.current.node).toBeNull();
    });

    it("turns into Save As when the file is locked elsewhere", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);
      await act(async () => {
        await result.current.open("/Songs/intro.rsong.json");
      });
      expect(result.current.needsSaveAs).toBe(false);

      await act(async () => {
        await fs.setLocked("/Songs/intro.rsong.json", true);
      });

      expect(result.current.needsSaveAs).toBe(true);
    });

    it("keeps the document open when the file is deleted, rather than discarding work", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);
      await act(async () => {
        await result.current.open("/Songs/intro.rsong.json");
        result.current.markDirty();
      });

      await act(async () => {
        await fs.remove("/Songs/intro.rsong.json");
      });

      expect(result.current.needsSaveAs).toBe(true);
      expect(result.current.isDirty).toBe(true);
    });
  });

  describe("saving", () => {
    it("writes to the open file and clears dirty", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);
      await act(async () => {
        await result.current.open("/Songs/intro.rsong.json");
        result.current.markDirty();
      });

      await act(async () => {
        expect(await result.current.save(song(140))).toBe(true);
      });

      const file = await fs.readFile("/Songs/intro.rsong.json");
      expect(file.payload.data).toEqual({ bpm: 140 });
      expect(result.current.isDirty).toBe(false);
    });

    /*
     * A save takes time, and the document can be edited while it runs. The
     * save cleared the dirty flag when it finished, whatever had happened since
     * it started: the edit was unsaved, the document said saved, and the leave
     * guards that read the flag stopped warning.
     */
    it("stays dirty when the document was edited while the save was under way", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);
      await act(async () => {
        await result.current.open("/Songs/intro.rsong.json");
        result.current.markDirty();
      });

      let saved: Promise<boolean> | undefined;
      act(() => {
        saved = result.current.save(song(140));
      });
      // The edit lands after the save took its payload, and before it finished.
      act(() => result.current.markDirty());
      await act(async () => {
        expect(await saved).toBe(true);
      });

      expect((await fs.readFile("/Songs/intro.rsong.json")).payload.data).toEqual({ bpm: 140 });
      expect(result.current.isDirty).toBe(true);

      // The next save, with nothing edited during it, clears the flag again.
      await act(async () => {
        expect(await result.current.save(song(150))).toBe(true);
      });
      expect(result.current.isDirty).toBe(false);
    });

    it("stays dirty through a Save As that an edit overlapped", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);

      let saved: ReturnType<typeof result.current.saveAs> | undefined;
      act(() => {
        saved = result.current.saveAs({ path: "/Songs/copy.rsong.json" }, song(100));
      });
      act(() => result.current.markDirty());
      await act(async () => {
        expect(await saved).not.toBeNull();
      });

      expect(result.current.path).toBe("/Songs/copy.rsong.json");
      expect(result.current.isDirty).toBe(true);
    });

    it("writes the facets the document should be findable by", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);
      await act(async () => {
        await result.current.open("/Songs/intro.rsong.json");
      });

      await act(async () => {
        await result.current.save(song(140), { facets: { bpm: 140, chip: "SID" } });
      });

      expect(fs.stat("/Songs/intro.rsong.json")?.facets).toEqual({ bpm: 140, chip: "SID" });
      expect(fs.search({ facets: { chip: ["SID"] } }).total).toBe(1);
    });

    it("adopts what Save As wrote, so the next Save goes there", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);

      await act(async () => {
        await result.current.saveAs({ path: "/Songs/new.rsong.json" }, song(90));
      });

      expect(result.current.path).toBe("/Songs/new.rsong.json");
      expect(result.current.needsSaveAs).toBe(false);
    });

    it("saves under the type the dialog chose, not the tool's default", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);

      await act(async () => {
        await result.current.saveAs(
          { path: "/boot.rom", typeId: "machine-rom" },
          { encoding: "bytes", data: new Uint8Array(2) },
        );
      });

      expect(fs.stat("/boot.rom")?.typeId).toBe("machine-rom");
    });

    it("reports a refused write rather than pretending it landed", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);

      await act(async () => {
        await result.current.saveAs({ path: "/nowhere/new.rsong.json" }, song(90));
      });

      expect(result.current.error?.code).toBe("NOT_FOUND");
      expect(result.current.node).toBeNull();
    });

    it("remembers where it saved, so the next Save As opens there", async () => {
      const fs = await makeFileSystem();
      await fs.ensureFolder("/Songs/Demos");
      const { result } = open(fs);

      await act(async () => {
        await result.current.saveAs({ path: "/Songs/Demos/new.rsong.json" }, song(90));
      });

      expect(storage.getItem(vfsLastFolderKey(TOOL))).toBe("/Songs/Demos");
    });
  });

  describe("suggestedFolder", () => {
    it("prefers where the open document already lives", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);

      await act(async () => {
        await result.current.open("/Songs/intro.rsong.json");
      });

      expect(result.current.suggestedFolder).toBe("/Songs");
    });

    it("falls back to where this tool last saved", async () => {
      const fs = await makeFileSystem();
      await fs.ensureFolder("/Songs/Demos");
      storage.setItem(vfsLastFolderKey(TOOL), "/Songs/Demos");

      const { result } = open(fs);

      expect(result.current.suggestedFolder).toBe("/Songs/Demos");
    });

    it("skips a remembered folder that has since been deleted", async () => {
      const fs = await makeFileSystem();
      storage.setItem(vfsLastFolderKey(TOOL), "/Songs/Gone");

      const { result } = open(fs);

      expect(result.current.suggestedFolder).not.toBe("/Songs/Gone");
    });
  });

  describe("saveNow", () => {
    it("writes without waiting, for a tab that is closing", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);
      await act(async () => {
        await result.current.open("/Songs/intro.rsong.json");
        result.current.markDirty();
      });

      act(() => {
        expect(result.current.saveNow(song(200))).toBe(true);
      });

      expect(result.current.isDirty).toBe(false);
      await waitFor(async () => {
        const file = await fs.readFile("/Songs/intro.rsong.json");
        expect(file.payload.data).toEqual({ bpm: 200 });
      });
    });

    it("declines rather than throwing when there is nowhere to write", async () => {
      const fs = await makeFileSystem();
      const { result } = open(fs);

      act(() => {
        expect(result.current.saveNow(song(200))).toBe(false);
      });
    });
  });

  it("forgets the open file on close, which is what New needs", async () => {
    const fs = await makeFileSystem();
    const { result } = open(fs);
    await act(async () => {
      await result.current.open("/Songs/intro.rsong.json");
      result.current.markDirty();
    });

    act(() => result.current.close());

    expect(result.current.node).toBeNull();
    expect(result.current.isDirty).toBe(false);
  });
});
