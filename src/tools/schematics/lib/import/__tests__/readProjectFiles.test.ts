import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { projectCandidates, readProjectFiles } from "@/tools/schematics/lib/import/readProjectFiles";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { prepareBundleInput, type ProjectFolder } from "@/tools/schematics/lib/kicad/bundle/prepareBundleInput";
import { hostedProjectDocument } from "@/tools/schematics/lib/storage/projectDocument";

const MINI = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");
const miniFiles = () => readdirSync(MINI).filter((name) => /\.kicad_(pro|sch)$/.test(name));

/** A zip of `entries` (path to text, or bytes), as a File named `name`. */
function zipFile(name: string, entries: Record<string, string | Uint8Array>): File {
  const data = zipSync(Object.fromEntries(Object.entries(entries).map(([entry, content]) => [entry, typeof content === "string" ? strToU8(content) : content])));
  return new File([data], name, { type: "application/zip" });
}

/** A file as a folder picker hands it over, with its path inside the chosen folder. */
function folderFile(relativePath: string, content: string | Uint8Array): File {
  const file = new File([typeof content === "string" ? content : new Uint8Array(content)], path.basename(relativePath));
  Object.defineProperty(file, "webkitRelativePath", { value: relativePath });
  return file;
}

/** The mini fixture folder as the Node importer reads it from disk. */
const diskFolder: ProjectFolder = {
  names: readdirSync(MINI),
  read: (file) => {
    try {
      return readFileSync(path.join(MINI, file), "utf8");
    } catch {
      return undefined;
    }
  },
};

describe("reading a zip", () => {
  it("finds a project nested the way GitHub's Download ZIP nests a repository", async () => {
    const entries = Object.fromEntries(miniFiles().map((name) => [`board-main/KiCAD/${name}`, readFileSync(path.join(MINI, name))]));
    const read = await readProjectFiles([zipFile("board-main.zip", { ...entries, "board-main/README.md": "# Board", "board-main/KiCAD/gerbers/board.gbr": "G04*" })]);
    if (read.kind !== "projects") throw new Error("expected projects");
    expect(read.sourceName).toBe("board-main.zip");
    expect(read.candidates).toHaveLength(1);
    const [mini] = read.candidates as [ReturnType<typeof projectCandidates>[number]];
    expect(mini).toMatchObject({ path: "board-main/KiCAD/mini.kicad_pro", name: "mini", dir: "board-main/KiCAD" });
    expect([...read.texts.keys()].sort()).toEqual(miniFiles().map((name) => `board-main/KiCAD/${name}`).sort());
    // Only KiCad's own files are kept; the gerber and the README were never decompressed.
    expect([...mini.folder.names].sort()).toEqual(miniFiles().sort());
    expect(mini.folder.read("sub.kicad_sch")).toBe(readFileSync(path.join(MINI, "sub.kicad_sch"), "utf8"));
    expect(mini.folder.read("gerbers/board.gbr")).toBeUndefined();
  });

  it("imports exactly as the Node importer does, through the shared preparation", async () => {
    const zip = zipFile("mini.zip", Object.fromEntries(miniFiles().map((name) => [`mini/${name}`, readFileSync(path.join(MINI, name))])));
    const read = await readProjectFiles([zip]);
    if (read.kind !== "projects") throw new Error("expected projects");
    const source = { kind: "directory", name: "mini" } as const;
    const inBrowser = await buildBundle(prepareBundleInput(read.candidates[0]!.folder, { source }));
    const fromDisk = await buildBundle(prepareBundleInput(diskFolder, { source }));
    expect(Object.fromEntries(inBrowser.files)).toEqual(Object.fromEntries(fromDisk.files));
  });

  it("offers every project when a zip holds several, in path order", async () => {
    const pro = readFileSync(path.join(MINI, "mini.kicad_pro"), "utf8");
    const read = await readProjectFiles([zipFile("boards.zip", { "b/Second.kicad_pro": pro, "a/First.kicad_pro": pro, "a/First.kicad_sch": "(kicad_sch)" })]);
    if (read.kind !== "projects") throw new Error("expected projects");
    expect(read.candidates.map((candidate) => [candidate.dir, candidate.name])).toEqual([["a", "First"], ["b", "Second"]]);
    expect(read.candidates[1]!.folder.names).toEqual(["Second.kicad_pro"]);
  });

  it("leaves out the resource forks macOS adds", async () => {
    const pro = readFileSync(path.join(MINI, "mini.kicad_pro"), "utf8");
    const read = await readProjectFiles([zipFile("mac.zip", { "p/mini.kicad_pro": pro, "__MACOSX/p/._mini.kicad_pro": "junk", "p/._mini.kicad_sch": "junk" })]);
    if (read.kind !== "projects") throw new Error("expected projects");
    expect(read.candidates.map((candidate) => candidate.folder.names)).toEqual([["mini.kicad_pro"]]);
  });

  it("says so when the archive holds more than an import takes, and not that it cannot be read", async () => {
    // 65 MB of schematic in 63 KB of zip. It was inflated whole on the page's thread.
    const bomb = zipFile("big.zip", { "demo.kicad_pro": "{}", "demo.kicad_sch": new Uint8Array(65 * 1024 * 1024) });

    await expect(readProjectFiles([bomb])).rejects.toThrow("big.zip is too large to import: demo.kicad_sch unpacks to more than 64 MB.");
  }, 30_000);

  it("does not unpack what it would not read, however large", async () => {
    // Larger than one entry may be: counted, it would be refused.
    const zip = zipFile("repo.zip", { "repo/demo.kicad_pro": "{}", "repo/demo.kicad_sch": "(kicad_sch)", "repo/3d/model.step": new Uint8Array(70 * 1024 * 1024) });

    const read = await readProjectFiles([zip]);

    expect(read.kind === "projects" && [...read.texts.keys()].sort()).toEqual(["repo/demo.kicad_pro", "repo/demo.kicad_sch"]);
  }, 30_000);

  it("says when there is no project in it, or when it is not a zip", async () => {
    await expect(readProjectFiles([zipFile("docs.zip", { "README.md": "none" })])).rejects.toThrow("No KiCad project (.kicad_pro) in docs.zip.");
    await expect(readProjectFiles([new File(["not a zip"], "broken.zip")])).rejects.toThrow("broken.zip could not be read as a zip archive.");
  });
});

describe("what counts as a project", () => {
  it("is a .kicad_pro in lowercase: one in capitals is not offered, since nothing could read it", () => {
    // The importer finds a project's files by their lowercase extensions, as
    // KiCad writes them. A .KICAD_PRO was offered as a choice that then failed.
    const texts = new Map([
      ["a/board.kicad_pro", "{}"],
      ["b/OLD.KICAD_PRO", "{}"],
      ["c/Mixed.Kicad_Pro", "{}"],
    ]);

    expect(projectCandidates(texts).map((candidate) => candidate.path)).toEqual(["a/board.kicad_pro"]);
  });
});

describe("reading a folder", () => {
  it("reads the KiCad files the folder picker hands over, named after the folder", async () => {
    const files = [...miniFiles().map((name) => folderFile(`mini/${name}`, readFileSync(path.join(MINI, name)))), folderFile("mini/notes.txt", "x")];
    const read = await readProjectFiles(files);
    if (read.kind !== "projects") throw new Error("expected projects");
    expect(read.sourceName).toBe("mini");
    expect(read.candidates.map((candidate) => candidate.name)).toEqual(["mini"]);
    expect(read.candidates[0]!.folder.names).not.toContain("notes.txt");
  });
});

describe("text", () => {
  it("keeps a byte-order mark, as Node's reader does, so the file's hash matches", async () => {
    const bom = new Uint8Array([0xef, 0xbb, 0xbf, ...strToU8("(kicad_sch)")]);
    const read = await readProjectFiles([zipFile("bom.zip", { "p/x.kicad_pro": "{}", "p/x.kicad_sch": bom })]);
    if (read.kind !== "projects") throw new Error("expected projects");
    expect(read.candidates[0]!.folder.read("x.kicad_sch")).toBe("﻿(kicad_sch)");
  });
});

describe("paths between sheets", () => {
  it("follows a sheet up and across folders, but never out of the top", () => {
    const [candidate] = projectCandidates(new Map([["repo/boards/main/main.kicad_pro", "{}"], ["repo/boards/shared/io.kicad_sch", "io"], ["top.kicad_sch", "top"]]));
    expect(candidate!.folder.read("../shared/io.kicad_sch")).toBe("io");
    expect(candidate!.folder.read("./../shared/./io.kicad_sch")).toBe("io");
    expect(candidate!.folder.read("../../../top.kicad_sch")).toBe("top");
    expect(candidate!.folder.read("../../../../top.kicad_sch")).toBeUndefined();
  });
});

describe("reading a project file", () => {
  it("checks a .kicad.json and hands it over as it is", async () => {
    const document = hostedProjectDocument("trs80-model-i-g-e1");
    const read = await readProjectFiles([new File([JSON.stringify(document)], "Rev G.kicad.json")]);
    expect(read).toEqual({ kind: "document", name: "Rev G.kicad.json", document });
  });

  it("says when it is not JSON, or not a project file", async () => {
    await expect(readProjectFiles([new File(["{"], "x.kicad.json")])).rejects.toThrow("x.kicad.json is not valid JSON.");
    await expect(readProjectFiles([new File(["{}"], "x.kicad.json")])).rejects.toThrow("This is not a KiCad project file.");
  });
});

describe("what can be picked", () => {
  it("refuses nothing at all, several loose files, and other kinds of file", async () => {
    await expect(readProjectFiles([])).rejects.toThrow("No files were chosen.");
    await expect(readProjectFiles([new File(["a"], "a.zip"), new File(["b"], "b.zip")])).rejects.toThrow("Choose one .zip or .kicad.json file, or a folder.");
    await expect(readProjectFiles([new File(["x"], "board.kicad_pcb")])).rejects.toThrow("board.kicad_pcb is not a .zip, a .kicad.json or a folder.");
  });
});
