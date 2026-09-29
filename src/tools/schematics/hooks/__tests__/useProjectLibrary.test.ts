import { act, renderHook, waitFor } from "@testing-library/react";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { useProjectLibrary } from "@/tools/schematics/hooks/useProjectLibrary";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { readProjectIndex } from "@/tools/schematics/lib/readProjectIndex";
import { PROJECTS_FOLDER, saveImportedProject } from "@/tools/schematics/lib/storage/projectFiles";
import { readMini } from "@/tools/schematics/lib/viewer/__tests__/miniProject";

const HOSTED = readProjectIndex();

async function makeFileSystem(): Promise<FileSystem> {
  let clock = 1_000;
  const fs = new FileSystem(new MemoryBackend(), { journal: new VfsJournal(createMemoryStorage()), now: () => (clock += 1) });
  await fs.initialize();
  return fs;
}

describe("useProjectLibrary", () => {
  it("seeds the hosted projects on the first visit and lists them with their details", async () => {
    const fs = await makeFileSystem();
    const loadIndex = jest.fn(async () => HOSTED);
    const { result } = renderHook(() => useProjectLibrary({ fs, loadIndex }));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toHaveLength(HOSTED.projects.length);
    expect(result.current.items.find((item) => item.projectId === "trs80-model-i-g-e1")).toMatchObject({ title: "TRS-80 Model I Rev G", origin: "built-in", hasBoard: true });
    expect(result.current.hostedProblem).toBeNull();
  });

  it("still lists imported projects, and says why, when the hosted list cannot be fetched", async () => {
    const fs = await makeFileSystem();
    const mini = await buildBundle({ id: "mini", name: "mini", source: { kind: "directory", name: "mini" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
    await saveImportedProject(fs, mini);
    const { result } = renderHook(() => useProjectLibrary({ fs, loadIndex: async () => Promise.reject(new Error("offline")) }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.hostedProblem).toBe("offline");
    expect(result.current.items.map((item) => item.name)).toEqual(["Mini fixture"]);
  });

  it("follows the file system: pins, renames and deletes show up in the list", async () => {
    const fs = await makeFileSystem();
    const mini = await buildBundle({ id: "mini", name: "mini", source: { kind: "directory", name: "mini" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
    const { result } = renderHook(() => useProjectLibrary({ fs, loadIndex: async () => HOSTED }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    // An import made elsewhere (the import page) appears without a reload.
    await act(async () => void (await saveImportedProject(fs, mini)));
    const imported = () => result.current.items.find((item) => item.origin === "imported");
    expect(imported()?.name).toBe("Mini fixture");

    await act(() => result.current.togglePinned(imported()!.id));
    expect(imported()?.isPinned).toBe(true);
    await act(() => result.current.rename(imported()!.id, "  My mini  "));
    expect(imported()?.name).toBe("My mini");
    expect(fs.exists(`${PROJECTS_FOLDER}/My mini.kicad.json`)).toBe(true);
    await act(() => result.current.remove(imported()!.id));
    expect(imported()).toBeUndefined();
    expect(result.current.items).toHaveLength(HOSTED.projects.length);
  });

  it("refuses to rename or delete a built-in, which only the site can change", async () => {
    const fs = await makeFileSystem();
    const { result } = renderHook(() => useProjectLibrary({ fs, loadIndex: async () => HOSTED }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const builtIn = result.current.items[0]!;
    await expect(result.current.rename(builtIn.id, "Mine")).rejects.toThrow();
    await expect(result.current.remove(builtIn.id)).rejects.toThrow();
    // Pinning is the user's, so it works on a built-in too.
    await act(() => result.current.togglePinned(builtIn.id));
    expect(result.current.items.find((item) => item.id === builtIn.id)?.isPinned).toBe(true);
  });
});
