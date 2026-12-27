import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { MAX_FACETS } from "@/core/vfs/lib/types";
import type { ProjectIndexEntry, ProjectIndexFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { buildBundle, type ProjectBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { readProjectIndex } from "@/tools/schematics/lib/readProjectIndex";
import { checkProjectDocument } from "@/tools/schematics/lib/storage/projectDocument";
import {
  entryFromFacets,
  importFacets,
  projectFileName,
  PROJECT_TYPE_ID,
  PROJECTS_FOLDER,
  projectFileText,
  readProjectFile,
  saveImportedProject,
  seedHostedProjects,
} from "@/tools/schematics/lib/storage/projectFiles";
import { payloadToBytes } from "@/core/vfs/lib/blob";
import { readProjectFiles } from "@/tools/schematics/lib/import/readProjectFiles";
import { readMini } from "@/tools/schematics/testing/miniProject";

async function makeFileSystem(backend = new MemoryBackend()): Promise<FileSystem> {
  let clock = 1_000;
  const fs = new FileSystem(backend, { journal: new VfsJournal(createMemoryStorage()), now: () => (clock += 1) });
  await fs.initialize();
  return fs;
}

const HOSTED: ProjectIndexFile = readProjectIndex();
let mini: ProjectBundle;

beforeAll(async () => {
  mini = await buildBundle({ id: "mini", name: "mini", source: { kind: "directory", name: "mini.zip" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
});

const projectFiles = (fs: FileSystem) => fs.search({ typeIds: [PROJECT_TYPE_ID] }).nodes;

describe("seeding the hosted projects", () => {
  it("gives each a read-only file named after its title, linking to it", async () => {
    const fs = await makeFileSystem();
    const result = await seedHostedProjects(fs, HOSTED);
    expect(result.seeded.sort()).toEqual(HOSTED.projects.map((project) => project.id).sort());

    const node = fs.stat(`${PROJECTS_FOLDER}/TRS-80 Model I Rev G.kicad.json`)!;
    expect(node).toMatchObject({ readOnly: true, origin: "builtin", builtinKey: "trs80-model-i-g-e1", typeId: "kicad-project", ext: "kicad.json" });
    const { document } = await readProjectFile(fs, node.id);
    expect(document.bundle).toEqual({ location: "hosted", projectId: "trs80-model-i-g-e1" });
  });

  it("writes nothing the second time", async () => {
    const fs = await makeFileSystem();
    await seedHostedProjects(fs, HOSTED);
    expect(await seedHostedProjects(fs, HOSTED)).toEqual({ seeded: [], blocked: [] });
    expect(projectFiles(fs)).toHaveLength(HOSTED.projects.length);
  });

  it("leaves a file the user saved at a project's path alone, and still seeds the rest", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile(`${PROJECTS_FOLDER}/TRS-80 Model I Rev G.kicad.json`, { encoding: "json", data: { mine: true } }, { createParents: true });
    const result = await seedHostedProjects(fs, HOSTED);
    expect(result.blocked).toEqual(["trs80-model-i-g-e1"]);
    expect(result.seeded).toHaveLength(HOSTED.projects.length - 1);
    expect((await fs.readFile(`${PROJECTS_FOLDER}/TRS-80 Model I Rev G.kicad.json`)).payload.data).toEqual({ mine: true });
  });

  it("does not seed a second copy after the folder was renamed", async () => {
    const fs = await makeFileSystem();
    await seedHostedProjects(fs, HOSTED);
    await fs.rename(PROJECTS_FOLDER, "Boards");
    await seedHostedProjects(fs, HOSTED);
    expect(projectFiles(fs)).toHaveLength(HOSTED.projects.length);
    expect(fs.exists(PROJECTS_FOLDER)).toBe(false);
  });

  it("keeps the user's pin on a built-in, which is otherwise read-only", async () => {
    const fs = await makeFileSystem();
    await seedHostedProjects(fs, HOSTED);
    const path = `${PROJECTS_FOLDER}/TRS-80 Model I Rev G.kicad.json`;
    await fs.setUserMeta(path, { isPinned: true });
    expect(fs.stat(path)?.isPinned).toBe(true);
    await expect(fs.rename(path, "Mine.kicad.json")).rejects.toThrow();
    await expect(fs.remove(path)).rejects.toThrow();
  });
});

describe("saving an imported project", () => {
  it("stores the bundle, listed by its facets", async () => {
    const fs = await makeFileSystem();
    const node = await saveImportedProject(fs, mini);
    expect(node.path).toBe(`${PROJECTS_FOLDER}/Mini fixture.kicad.json`);
    expect(node).toMatchObject({ readOnly: false, origin: "user", typeId: "kicad-project" });
    expect(entryFromFacets(node.facets)).toEqual({ ...mini.entry, stats: { sheets: mini.entry.stats.sheets, parts: mini.entry.stats.parts, nets: mini.entry.stats.nets, footprints: 0 } });
    const { document } = await readProjectFile(fs, node.id);
    expect(document.bundle.location).toBe("embedded");
  });

  it("never replaces a file, taking the next free name instead", async () => {
    const fs = await makeFileSystem();
    const first = await saveImportedProject(fs, mini);
    const second = await saveImportedProject(fs, mini);
    const third = await saveImportedProject(fs, mini);
    expect([first.name, second.name, third.name]).toEqual(["Mini fixture.kicad.json", "Mini fixture (2).kicad.json", "Mini fixture (3).kicad.json"]);
  });

  it("is stored for good by the time it resolves, even past the write journal's size", async () => {
    const backend = new MemoryBackend();
    const fs = await makeFileSystem(backend);
    // A mainboard's bundle is 5–7 MB; the journal keeps entries up to 1 MB.
    const big = { ...mini, files: new Map([...mini.files, ["sheets/padding.json", JSON.stringify("x".repeat(1_500_000))]]) };
    const node = await saveImportedProject(fs, big);

    // A fresh file system with an empty journal sees only what reached the backend.
    const reopened = await makeFileSystem(backend);
    const { document } = await readProjectFile(reopened, node.id);
    if (document.bundle.location !== "embedded") throw new Error("expected an embedded bundle");
    expect(document.bundle.files["sheets/padding.json"]).toHaveLength(1_500_002);
    expect(document.bundle.files["project.json"]).toBe(mini.files.get("project.json"));
  });
});

describe("file names and facets", () => {
  const entry = (overrides: Partial<ProjectIndexEntry>): ProjectIndexEntry => ({ id: "x", name: "X_Board", source: { kind: "directory", name: "x.zip" }, stats: {}, ...overrides });

  it("names a file after the title, else the KiCad name, never with a path separator", () => {
    expect(projectFileName(entry({ title: "TRS-80 Model I Rev G" }))).toBe("TRS-80 Model I Rev G.kicad.json");
    expect(projectFileName(entry({}))).toBe("X_Board.kicad.json");
    expect(projectFileName(entry({ title: "CPU/Memory\\Board" }))).toBe("CPU-Memory-Board.kicad.json");
    expect(projectFileName(entry({ title: "   ", name: "" }))).toBe("KiCad project.kicad.json");
  });

  it("keeps what the library shows within the file system's facet limit, and reads it back", () => {
    for (const hosted of HOSTED.projects) {
      const facets = importFacets(hosted);
      expect(Object.keys(facets).length).toBeLessThanOrEqual(MAX_FACETS);
      const back = entryFromFacets(facets);
      expect(back).toEqual({ ...hosted, stats: { sheets: hosted.stats.sheets, parts: hosted.stats.parts, nets: hosted.stats.nets, footprints: hosted.stats.footprints ?? 0 } });
    }
  });

  it("carries a repository's licence through the facets, and none where the summary has none", () => {
    const git = { kind: "git", repository: "a/b", commit: "0123abc", path: "KiCAD" } as const;
    expect(entryFromFacets(importFacets(entry({ source: { ...git, license: "CC-BY-SA-4.0" } }))).source).toEqual({ ...git, license: "CC-BY-SA-4.0" });
    expect(entryFromFacets(importFacets(entry({ source: git }))).source).toEqual(git);
    // Facets are a file's, and a file may say anything: a licence that is not one is not read back.
    expect(entryFromFacets({ ...importFacets(entry({ source: git })), license: "MIT\nand more" }).source).toEqual(git);
  });
});

describe("reading a project file", () => {
  it("refuses a file that holds something else", async () => {
    const fs = await makeFileSystem();
    const node = await fs.writeFile(`${PROJECTS_FOLDER}/fake.kicad.json`, { encoding: "json", data: { kind: "retrostack-chiptune-song" } }, { createParents: true, typeId: PROJECT_TYPE_ID });
    await expect(readProjectFile(fs, node.id)).rejects.toThrow("This is not a KiCad project file.");
    expect(() => checkProjectDocument({})).toThrow();
  });
});

/*
 * The import page takes "a .kicad.json", and nothing in the tool gave one
 * out: an imported project could not be kept, or carried to another browser.
 */
describe("a project's file, as it is downloaded", () => {
  it("is the file's name and its text, and imports again as the same project", async () => {
    const fs = await makeFileSystem();
    const node = await saveImportedProject(fs, mini);

    const { name, text } = await projectFileText(fs, node.id);

    expect(name).toBe("Mini fixture.kicad.json");
    const read = await readProjectFiles([new File([text], name)]);
    expect(read).toEqual({ kind: "document", name, document: (await readProjectFile(fs, node.id)).document });
  });

  it("is written as Files' own download writes the file, byte for byte", async () => {
    const fs = await makeFileSystem();
    const node = await saveImportedProject(fs, mini);

    const { text } = await projectFileText(fs, node.id);

    expect(new TextEncoder().encode(text)).toEqual(payloadToBytes((await fs.readFileById(node.id)).payload));
  });

  it("fails for a file that is gone, and says so", async () => {
    await expect(projectFileText(await makeFileSystem(), "gone")).rejects.toThrow();
  });
});
