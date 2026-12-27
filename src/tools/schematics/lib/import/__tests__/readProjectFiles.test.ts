import { readdirSync } from "node:fs";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { readProjectFiles } from "@/tools/schematics/lib/import/readProjectFiles";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { prepareBundleInput, type ProjectFolder } from "@/tools/schematics/lib/kicad/bundle/prepareBundleInput";
import type { ProjectCandidate } from "@/tools/schematics/lib/kicad/bundle/projectCandidates";
import { hostedProjectDocument } from "@/tools/schematics/lib/storage/projectDocument";
import { MINI_DIR, miniKicadFiles, miniZipEntries, readMini } from "@/tools/schematics/testing/miniProject";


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
  names: readdirSync(MINI_DIR),
  read: readMini,
};

describe("reading a zip", () => {
  it("finds a project nested the way GitHub's Download ZIP nests a repository", async () => {
    const entries = miniZipEntries("board-main/KiCAD");
    const read = await readProjectFiles([zipFile("board-main.zip", { ...entries, "board-main/README.md": "# Board", "board-main/KiCAD/gerbers/board.gbr": "G04*" })]);
    if (read.kind !== "projects") throw new Error("expected projects");
    expect(read.sourceName).toBe("board-main.zip");
    expect(read.candidates).toHaveLength(1);
    const [mini] = read.candidates as [ProjectCandidate];
    expect(mini).toMatchObject({ path: "board-main/KiCAD/mini.kicad_pro", name: "mini", dir: "board-main/KiCAD" });
    expect([...read.texts.keys()].sort()).toEqual(miniKicadFiles().map((name) => `board-main/KiCAD/${name}`).sort());
    // Only KiCad's own files are kept; the gerber and the README were never decompressed.
    expect([...mini.folder.names].sort()).toEqual(miniKicadFiles().sort());
    expect(mini.folder.read("sub.kicad_sch")).toBe(readMini("sub.kicad_sch"));
    expect(mini.folder.read("gerbers/board.gbr")).toBeUndefined();
  });

  it("imports exactly as the Node importer does, through the shared preparation", async () => {
    const zip = zipFile("mini.zip", miniZipEntries("mini"));
    const read = await readProjectFiles([zip]);
    if (read.kind !== "projects") throw new Error("expected projects");
    const source = { kind: "directory", name: "mini" } as const;
    const inBrowser = await buildBundle(prepareBundleInput(read.candidates[0]!.folder, { source }));
    const fromDisk = await buildBundle(prepareBundleInput(diskFolder, { source }));
    expect(Object.fromEntries(inBrowser.files)).toEqual(Object.fromEntries(fromDisk.files));
  });

  it("offers every project when a zip holds several, in path order", async () => {
    const pro = readMini("mini.kicad_pro")!;
    const read = await readProjectFiles([zipFile("boards.zip", { "b/Second.kicad_pro": pro, "a/First.kicad_pro": pro, "a/First.kicad_sch": "(kicad_sch)" })]);
    if (read.kind !== "projects") throw new Error("expected projects");
    expect(read.candidates.map((candidate) => [candidate.dir, candidate.name])).toEqual([["a", "First"], ["b", "Second"]]);
    expect(read.candidates[1]!.folder.names).toEqual(["Second.kicad_pro"]);
  });

  it("leaves out the resource forks macOS adds", async () => {
    const pro = readMini("mini.kicad_pro")!;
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

describe("reading a folder", () => {
  it("reads the KiCad files the folder picker hands over, named after the folder", async () => {
    const files = [...Object.entries(miniZipEntries("mini")).map(([relativePath, bytes]) => folderFile(relativePath, bytes)), folderFile("mini/notes.txt", "x")];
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
    await expect(readProjectFiles([new File(["a"], "a.zip"), new File(["b"], "b.zip")])).rejects.toThrow("Choose one .zip, one .kicad.json, a .kicad_sch");
    await expect(readProjectFiles([new File(["x"], "board.kicad_pcb")])).rejects.toThrow("board.kicad_pcb is a board alone. Choose its schematic (.kicad_sch) with it.");
  });
});

/*
 * A KiCad 5 project has a .pro and .sch files, which this importer does not
 * read. It was told there was "No KiCad project (.kicad_pro)", which is true
 * and says nothing of what to do.
 */
describe("a KiCad 5 project", () => {
  const said = "is a KiCad 5 project (amp.pro). Open and save it in KiCad 6 or later, then import it.";

  it("is named for what it is, from a zip and from a folder, with what to do about it", async () => {
    await expect(readProjectFiles([zipFile("old.zip", { "old/amp.pro": "update=...", "old/amp.sch": "EESchema Schematic File Version 4", "old/amp-cache.lib": "EESchema-LIBRARY" })])).rejects.toThrow(`old.zip ${said}`);
    await expect(readProjectFiles([folderFile("old/amp.pro", "update=..."), folderFile("old/amp.sch", "EESchema Schematic File Version 4")])).rejects.toThrow(`old ${said}`);
  });

  it("is not looked for where a project of today is found: old files beside it are leftovers", async () => {
    const read = await readProjectFiles([zipFile("mini.zip", { ...miniZipEntries("mini"), "mini/backup/mini.pro": "update=...", "mini/backup/mini.sch": "EESchema" })]);

    expect(read.kind === "projects" && read.candidates.map((candidate) => candidate.name)).toEqual(["mini"]);
  });

  it("is not claimed of files that hold no project of either kind", async () => {
    await expect(readProjectFiles([zipFile("docs.zip", { "README.md": "none" })])).rejects.toThrow("No KiCad project (.kicad_pro) in docs.zip.");
  });
});

/*
 * A schematic by itself is all some people have: one sheet saved from KiCad,
 * with no project around it. It was refused as "not a .zip".
 */
describe("a schematic file by itself", () => {
  const sheet = readMini("sub.kicad_sch")!;
  const named = (name: string, text = sheet) => new File([text], name);

  it("is a project of its own name, with a project file made up of no settings", async () => {
    const read = await readProjectFiles([named("amp.kicad_sch")]);
    if (read.kind !== "projects") throw new Error("expected projects");

    expect(read.sourceName).toBe("amp.kicad_sch");
    expect(read.candidates).toHaveLength(1);
    expect(read.candidates[0]).toMatchObject({ path: "amp.kicad_pro", name: "amp", dir: "" });
    expect(Object.fromEntries(read.texts)).toEqual({ "amp.kicad_sch": sheet, "amp.kicad_pro": "{}" });
  });

  it("imports, and the report says its settings are KiCad's defaults", async () => {
    const read = await readProjectFiles([named("amp.kicad_sch")]);
    if (read.kind !== "projects") throw new Error("expected projects");

    const bundle = await buildBundle(prepareBundleInput(read.candidates[0]!.folder, { source: { kind: "directory", name: read.sourceName } }));

    expect(bundle.entry).toMatchObject({ id: "amp", name: "amp" });
    expect(bundle.report.warnings).toContain("No project settings: amp.kicad_pro is empty, or the schematic was imported by itself. KiCad's defaults are used.");
  });

  it("takes the board of the same name with it, in either order", async () => {
    const board = `(kicad_pcb (version 20240108) (generator "pcbnew") (net 0 "") (net 1 "GND"))`;
    for (const files of [[named("amp.kicad_sch"), named("amp.kicad_pcb", board)], [named("amp.kicad_pcb", board), named("amp.kicad_sch")]]) {
      const read = await readProjectFiles(files);
      if (read.kind !== "projects") throw new Error("expected projects");

      expect([...read.candidates[0]!.folder.names].sort()).toEqual(["amp.kicad_pcb", "amp.kicad_pro", "amp.kicad_sch"]);
      expect(read.candidates[0]!.folder.read("amp.kicad_pcb")).toBe(board);
    }
  });

  it("refuses a board of another name, a board alone, and two schematics, and says what it takes", async () => {
    const takes = "Choose one .zip, one .kicad.json, a .kicad_sch (with the .kicad_pcb of the same name, if it has one), or a folder.";

    await expect(readProjectFiles([named("amp.kicad_sch"), named("other.kicad_pcb")])).rejects.toThrow("other.kicad_pcb is not amp.kicad_sch's board: a board goes with the schematic of the same name.");
    await expect(readProjectFiles([named("amp.kicad_pcb")])).rejects.toThrow("amp.kicad_pcb is a board alone. Choose its schematic (.kicad_sch) with it.");
    await expect(readProjectFiles([named("a.kicad_sch"), named("b.kicad_sch")])).rejects.toThrow(takes);
    await expect(readProjectFiles([new File(["a"], "a.zip"), new File(["b"], "b.zip")])).rejects.toThrow(takes);
    await expect(readProjectFiles([named("notes.txt")])).rejects.toThrow("notes.txt is not a .zip, a .kicad.json, a .kicad_sch or a folder.");
  });

  it("does not make a project up for a real project file with no settings", async () => {
    const read = await readProjectFiles([zipFile("bare.zip", { "bare.kicad_pro": "{}", "bare.kicad_sch": sheet })]);
    if (read.kind !== "projects") throw new Error("expected projects");

    const bundle = await buildBundle(prepareBundleInput(read.candidates[0]!.folder, { source: { kind: "directory", name: read.sourceName } }));
    expect(bundle.report.warnings.some((warning) => warning.startsWith("No project settings: bare.kicad_pro is empty"))).toBe(true);
  });
});

