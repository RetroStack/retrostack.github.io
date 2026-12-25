/*
 * The cause behind a failure nobody expected. Each of these turned it into
 * the hook's `error`, a fixed sentence, and kept it from the console: "The
 * file store could not be opened." with no word of the TypeError behind it.
 * A refusal of the file system's own (no such file, a name in use) is the
 * user's to act on, not a fault, and is still not logged.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { VfsError } from "@/core/vfs/lib/errors";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { useFileSystem } from "../useFileSystem";
import { useVfsDocument } from "../useVfsDocument";

const shared = jest.fn();
jest.mock("@/core/vfs/lib/instance", () => ({
  createMemoryFileSystem: jest.requireActual("@/core/vfs/lib/instance").createMemoryFileSystem,
  getFileSystem: () => shared(),
  getOpenFileSystem: () => null,
}));
const { createMemoryFileSystem } = jest.requireActual<typeof import("@/core/vfs/lib/instance")>("@/core/vfs/lib/instance");

let logged: jest.SpyInstance;
beforeEach(() => {
  shared.mockReset();
  logged = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => logged.mockRestore());

describe("useFileSystem, when the shared file store will not open", () => {
  it("logs a cause that is not the file system's own, once, and still reports the store as not opened", async () => {
    const cause = new TypeError("indexedDB.open is not a function");
    shared.mockRejectedValue(cause);

    const { result } = renderHook(() => useFileSystem());

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error).toMatchObject({ code: "IO", message: "The file store could not be opened." });
    expect(logged.mock.calls).toEqual([["[vfs] the file store could not be opened:", cause]]);
  });

  it("does not log a refusal the store gave a reason for", async () => {
    shared.mockRejectedValue(new VfsError("UNAVAILABLE", "This browser has no usable storage."));

    const { result } = renderHook(() => useFileSystem());

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(logged).not.toHaveBeenCalled();
  });
});

describe("useVfsDocument, when a read or a write fails", () => {
  const storage = createMemoryStorage();
  async function documentOn(fs: FileSystem) {
    return renderHook(() => useVfsDocument({ toolId: "chiptune", typeId: "song", fs, storage }));
  }

  it("logs the cause behind a file that could not be opened, with the file asked for", async () => {
    const fs = await createMemoryFileSystem();
    const cause = new TypeError("Cannot read properties of undefined (reading 'payload')");
    jest.spyOn(fs, "readFile").mockRejectedValue(cause);
    const { result } = await documentOn(fs);

    await act(async () => {
      expect(await result.current.open("/Songs/intro.rsong.json")).toBeNull();
    });

    expect(result.current.error).toMatchObject({ code: "IO", message: "That file could not be opened." });
    expect(logged.mock.calls).toEqual([['[vfs] could not open "/Songs/intro.rsong.json":', cause]]);
  });

  it("does not log a file that is simply not there", async () => {
    const fs = await createMemoryFileSystem();
    const { result } = await documentOn(fs);

    await act(async () => {
      expect(await result.current.open("/Songs/gone.rsong.json")).toBeNull();
    });

    expect(result.current.error).toMatchObject({ code: "NOT_FOUND" });
    expect(logged).not.toHaveBeenCalled();
  });

  it("logs the cause behind a file that could not be saved, with where it was going", async () => {
    const fs = await createMemoryFileSystem();
    await fs.ensureFolder("/Songs");
    const cause = new Error("structured clone failed");
    jest.spyOn(fs, "writeFile").mockRejectedValue(cause);
    const { result } = await documentOn(fs);

    await act(async () => {
      expect(await result.current.saveAs({ path: "/Songs/new.rsong.json" }, { encoding: "json", data: { bpm: 120 } })).toBeNull();
    });

    expect(result.current.error).toMatchObject({ code: "IO", message: "That file could not be saved." });
    expect(logged.mock.calls).toEqual([['[vfs] could not save "/Songs/new.rsong.json":', cause]]);
  });

  it("logs a fault in the write made as the page is left, which has nobody to report to", async () => {
    const fs = await createMemoryFileSystem();
    await fs.ensureFolder("/Songs");
    await fs.writeFile("/Songs/intro.rsong.json", { encoding: "json", data: { bpm: 120 } }, { typeId: "song" });
    const cause = new Error("the journal is full");
    jest.spyOn(fs, "writeFileSync").mockImplementation(() => {
      throw cause;
    });
    const { result } = await documentOn(fs);
    await act(async () => {
      await result.current.open("/Songs/intro.rsong.json");
    });

    let saved = true;
    act(() => {
      saved = result.current.saveNow({ encoding: "json", data: { bpm: 90 } });
    });

    expect(saved).toBe(false);
    expect(logged.mock.calls).toEqual([['[vfs] could not save "/Songs/intro.rsong.json" on leaving:', cause]]);
  });
});
