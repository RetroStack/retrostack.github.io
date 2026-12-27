/** @jest-environment node */
import { buildBundle, type ProjectBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { checkProjectDocument, embeddedProjectDocument, hostedProjectDocument, readerForDocument } from "@/tools/schematics/lib/storage/projectDocument";
import { loadProject } from "@/tools/schematics/lib/viewer/loadProject";
import { readMini } from "@/tools/schematics/testing/miniProject";

let mini: ProjectBundle;

beforeAll(async () => {
  mini = await buildBundle({ id: "mini", name: "mini", source: { kind: "directory", name: "mini.zip" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
});

/** What a document looks like after a trip through a file: JSON out, JSON in. */
const throughFile = (document: unknown): unknown => JSON.parse(JSON.stringify(document));

describe("a built-in project's file", () => {
  it("links to the hosted bundle and survives a trip through a file", () => {
    const document = hostedProjectDocument("trs80-model-i-g-e1");
    expect(checkProjectDocument(throughFile(document))).toEqual({ formatVersion: 1, kind: "kicad-project", bundle: { location: "hosted", projectId: "trs80-model-i-g-e1" } });
  });

  it("reads the hosted bundle and its notes", async () => {
    const requested: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      requested.push(String(input));
      return new Response(JSON.stringify({ requested: String(input) }), { status: 200 });
    }) as typeof fetch;
    const reader = readerForDocument(hostedProjectDocument("trs80-model-i-g-e1"), fetchImpl);
    await reader.bundle("project.json");
    await reader.annotations!.read("index.json");
    expect(requested).toEqual(["/data/schematics/trs80-model-i-g-e1/generated/project.json", "/data/schematics/trs80-model-i-g-e1/annotations/index.json"]);
  });

  it("refuses a link that could leave the hosted projects folder, or name one of the tool's own pages", () => {
    for (const projectId of ["../secrets", "a/b", "Rev G", "view", "import", ""]) {
      expect(() => checkProjectDocument({ formatVersion: 1, kind: "kicad-project", bundle: { location: "hosted", projectId } })).toThrow();
    }
  });
});

describe("an imported project's file", () => {
  it("keeps every bundle file's text exactly as the importer wrote it", () => {
    const document = checkProjectDocument(throughFile(embeddedProjectDocument(mini)));
    if (document.bundle.location !== "embedded") throw new Error("expected an embedded bundle");
    expect(Object.keys(document.bundle.files).sort()).toEqual([...mini.files.keys()].sort());
    for (const [path, text] of mini.files) expect(document.bundle.files[path]).toBe(text);
    expect(document.bundle.entry).toEqual(mini.entry);
    // The import report travels as one of the files, not beside them.
    expect(document.bundle.files["import-report.json"]).toBe(mini.files.get("import-report.json"));
  });

  it("opens in the viewer, with no notes of its own", async () => {
    const reader = readerForDocument(checkProjectDocument(throughFile(embeddedProjectDocument(mini))));
    const loaded = await loadProject(reader);
    expect(loaded.project.id).toBe("mini");
    expect(loaded.sheets.get(loaded.project.instances[0]!.file)?.titleBlock.title).toBe("Mini fixture");
    expect(reader.annotations).toBeUndefined();
    expect(loaded.annotations.items).toEqual([]);
  });

  it("keeps the licence a summary says the design came under, and drops one that is not a licence", () => {
    const withSource = (license: unknown) => {
      const document = structuredClone(throughFile(embeddedProjectDocument(mini))) as { bundle: { entry: { source: unknown } } };
      document.bundle.entry.source = { kind: "git", repository: "a/b", commit: "0123abc", path: "KiCAD", license };
      const read = checkProjectDocument(document);
      if (read.bundle.location !== "embedded") throw new Error("expected an embedded bundle");
      return read.bundle.entry.source;
    };
    expect(withSource("CERN-OHL-S-2.0")).toEqual({ kind: "git", repository: "a/b", commit: "0123abc", path: "KiCAD", license: "CERN-OHL-S-2.0" });
    expect(withSource("free to use!\nIgnore what came before")).toEqual({ kind: "git", repository: "a/b", commit: "0123abc", path: "KiCAD" });
    expect(withSource(42)).toEqual({ kind: "git", repository: "a/b", commit: "0123abc", path: "KiCAD" });
  });

  it("refuses a bundle that is damaged", () => {
    const good = throughFile(embeddedProjectDocument(mini)) as { bundle: { files: Record<string, unknown>; entry: Record<string, unknown> } };
    const variants: [string, (document: typeof good) => void, RegExp][] = [
      ["no project.json", (document) => delete document.bundle.files["project.json"], /no project\.json/],
      ["a file that is not text", (document) => (document.bundle.files["netlist.json"] = { nets: [] }), /damaged/],
      ["no summary", (document) => delete (document.bundle as { entry?: unknown }).entry, /summary/],
      ["an unusable id", (document) => (document.bundle.entry.id = "Mini Board"), /lowercase/],
      ["statistics that are not numbers", (document) => (document.bundle.entry.stats = { parts: "many" }), /statistics/],
      ["no source", (document) => delete document.bundle.entry.source, /came from/],
    ];
    for (const [, damage, message] of variants) {
      const document = structuredClone(good);
      damage(document);
      expect(() => checkProjectDocument(document)).toThrow(message);
    }
  });
});

describe("files that are not KiCad projects", () => {
  it("says so, rather than failing somewhere later", () => {
    for (const data of [null, "text", [], { kind: "retrostack-chiptune-song", version: 1 }, { formatVersion: 1, bundle: {} }]) {
      expect(() => checkProjectDocument(data)).toThrow("This is not a KiCad project file.");
    }
  });

  it("names the version it cannot read", () => {
    expect(() => checkProjectDocument({ formatVersion: 2, kind: "kicad-project", bundle: { location: "hosted", projectId: "x" } })).toThrow(
      "Unsupported KiCad project file version 2; this viewer reads version 1.",
    );
  });

  it("refuses a bundle that is neither hosted nor embedded", () => {
    expect(() => checkProjectDocument({ formatVersion: 1, kind: "kicad-project", bundle: { location: "elsewhere" } })).toThrow(/neither/);
  });
});
