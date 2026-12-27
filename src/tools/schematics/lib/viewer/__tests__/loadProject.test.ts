/** @jest-environment node */
import { buildBundle, type BundleInput } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { loadProject } from "@/tools/schematics/lib/viewer/loadProject";
import { readMini as read } from "@/tools/schematics/testing/miniProject";

const input: BundleInput = {
  id: "mini",
  name: "mini",
  source: { kind: "directory", name: "mini" },
  read,
  defaultDrawingSheet: DEFAULT_DRAWING_SHEET,
};
/** Serves bundle files from memory, as the static site would. */
const served = (files: Map<string, string>) => async (file: string) => {
  const text = files.get(file);
  if (text === undefined) throw new Error(`Could not load ${file} (HTTP 404)`);
  return JSON.parse(text) as unknown;
};
const annotationsFrom = (read: (file: string) => Promise<unknown>) => ({ read, url: (file: string) => `/annotations/${file}` });

describe("loadProject", () => {
  it("restores each schematic file and the netlist from the bundle", async () => {
    const loaded = await loadProject({ bundle: served((await buildBundle(input)).files) });
    expect([...loaded.sheets.keys()]).toEqual(["mini.kicad_sch", "sub.kicad_sch"]);
    expect(loaded.sheets.get("sub.kicad_sch")).toEqual(parseSchematic(read("sub.kicad_sch")!, "sub.kicad_sch"));
    expect(loaded.netlist.nets.find((net) => net.name === "/D0")?.nodes.map((n) => `${n.ref}:${n.pin}`)).toEqual(["J2:1", "R11:1", "R21:1"]);
    expect([loaded.board, loaded.crossRef]).toEqual([undefined, undefined]);
  });

  it("loads the board and cross-reference when the project has a board", async () => {
    const board = `(kicad_pcb (version 20240108) (generator "pcbnew") (net 0 "") (net 1 "GND"))`;
    const loaded = await loadProject({ bundle: served((await buildBundle({ ...input, read: (file) => (file === "mini.kicad_pcb" ? board : read(file)) })).files) });
    expect(loaded.board?.nets.map((net) => net.name)).toEqual(["", "GND"]);
    expect(loaded.crossRef?.issues.some((issue) => issue.kind === "missing-footprint")).toBe(true);
  });

  it("refuses a bundle written in another format version", async () => {
    const files = new Map((await buildBundle(input)).files);
    files.set("project.json", files.get("project.json")!.replace('"formatVersion": 1', '"formatVersion": 2'));
    await expect(loadProject({ bundle: served(files) })).rejects.toThrow(/Unsupported bundle format 2/);
  });

  // A hosted project cannot be re-imported by whoever is looking at it; that was the advice all the same.
  it("says what to do about another format version by where the project came from", async () => {
    const files = new Map((await buildBundle(input)).files);
    files.set("project.json", files.get("project.json")!.replace('"formatVersion": 1', '"formatVersion": 2'));
    const said = "Unsupported bundle format 2; this viewer reads version 1.";

    await expect(loadProject({ bundle: served(files), source: "hosted" })).rejects.toThrow(`${said} Reload the page.`);
    await expect(loadProject({ bundle: served(files), source: "embedded" })).rejects.toThrow(`${said} Import the project again.`);
    await expect(loadProject({ bundle: served(files) })).rejects.toThrow(new RegExp(`^${said.replace(/[.;]/g, "\\$&")}$`));
  });

  it("loads the project's annotations when it has them, and an empty list when not", async () => {
    const files = (await buildBundle(input)).files;
    const note = { id: "n", kind: "note", title: "Clock", anchors: [{ ref: "U1", pin: "5" }] };
    const annotations = async (file: string) => (file === "index.json" ? { formatVersion: 1, kind: "annotations", items: [note] } : undefined);
    expect((await loadProject({ bundle: served(files), annotations: annotationsFrom(annotations) })).annotations.items).toEqual([note]);
    expect((await loadProject({ bundle: served(files), annotations: annotationsFrom(async () => undefined) })).annotations.items).toEqual([]);
  });

  it("still loads the design when the annotations cannot be read, and says why", async () => {
    const loaded = await loadProject({ bundle: served((await buildBundle(input)).files), annotations: annotationsFrom(async () => ({ formatVersion: 7, kind: "annotations", items: [] })) });
    expect(loaded.annotations.items).toEqual([]);
    expect(loaded.annotationsProblem).toMatch(/Unsupported annotations format 7/);
    expect(loaded.netlist.nets.length).toBeGreaterThan(0);
  });

  /*
   * Every bundle carries import-report.json: what the importer skipped, and
   * where the schematic and the board disagree. Nothing read it after the
   * import page.
   */
  it("reads what the import had to say", async () => {
    const board = `(kicad_pcb (version 20240108) (generator "pcbnew") (net 0 "") (net 1 "GND"))`;
    const loaded = await loadProject({ bundle: served((await buildBundle({ ...input, read: (file) => (file === "mini.kicad_pcb" ? board : read(file)) })).files) });

    expect(loaded.importReport).toMatchObject({ kind: "import-report" });
    expect(loaded.importReport!.crossref.some((issue) => issue.kind === "missing-footprint")).toBe(true);
  });

  it("loads the design the same when the bundle has no report, or one it cannot read", async () => {
    const whole = (await buildBundle(input)).files;
    const withReport = await loadProject({ bundle: served(whole) });

    const without = new Map(whole);
    without.delete("import-report.json");
    const bare = await loadProject({ bundle: served(without) });
    expect(bare.importReport).toBeUndefined();
    expect([...bare.sheets.keys()]).toEqual([...withReport.sheets.keys()]);
    expect(bare.netlist).toEqual(withReport.netlist);

    // Another format, or no report at all in the file: the design is what matters.
    const other = new Map(whole);
    other.set("import-report.json", whole.get("import-report.json")!.replace('"formatVersion": 1', '"formatVersion": 2'));
    expect((await loadProject({ bundle: served(other) })).importReport).toBeUndefined();
    const broken = new Map(whole);
    broken.set("import-report.json", '{"formatVersion": 1, "kind": "import-report"}');
    expect((await loadProject({ bundle: served(broken) })).importReport).toBeUndefined();
  });
});
