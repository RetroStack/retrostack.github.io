/** @jest-environment node */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { checkBundleFile, netlistFromFile, type ProjectIndexEntry } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { buildBundle, upsertProjectIndex, type BundleInput } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";

const DIR = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");
const golden: { nets: { name: string }[] } = JSON.parse(readFileSync(path.join(DIR, "mini.golden.json"), "utf8"));
const read = (file: string) => (existsSync(path.join(DIR, file)) ? readFileSync(path.join(DIR, file), "utf8") : undefined);
const input: BundleInput = {
  id: "mini",
  name: "mini",
  source: { kind: "directory", name: "mini" },
  read,
  defaultDrawingSheet: DEFAULT_DRAWING_SHEET,
};
const parsed = (files: Map<string, string>, name: string): unknown => JSON.parse(files.get(name)!);

describe("buildBundle", () => {
  it("writes the bundle files, byte for byte the same on every run", async () => {
    const [first, second] = [await buildBundle(input), await buildBundle(input)];
    expect([...first.files.keys()]).toEqual(["project.json", "lib-symbols.json", "sheets/mini.json", "sheets/sub.json", "netlist.json", "import-report.json"]);
    expect(second.files).toEqual(first.files);
  });

  it("records every input file with its hash and format version", async () => {
    const project = checkBundleFile(parsed((await buildBundle(input)).files, "project.json"), "project");
    const sha = (file: string) => createHash("sha256").update(read(file)!).digest("hex");
    expect(project.files.map((f) => [f.path, f.kind, f.sha256])).toEqual([
      ["mini.kicad_pro", "project", sha("mini.kicad_pro")],
      ["mini.kicad_sch", "schematic", sha("mini.kicad_sch")],
      ["sub.kicad_sch", "schematic", sha("sub.kicad_sch")],
    ]);
    expect(project.files[1]).toMatchObject({ version: 20231120, generator: "eeschema" });
  });

  it("carries each sheet instance and KiCad's nets", async () => {
    const { files, entry } = await buildBundle(input);
    const project = checkBundleFile(parsed(files, "project.json"), "project");
    expect(project.instances.map((i) => i.humanPath)).toEqual(["/", "/ChanA/", "/ChanB/"]);
    expect(project.sheets).toEqual([
      { file: "mini.kicad_sch", slug: "mini" },
      { file: "sub.kicad_sch", slug: "sub" },
    ]);
    const nets = netlistFromFile(checkBundleFile(parsed(files, "netlist.json"), "netlist")).nets.filter((n) => n.nodes.length > 0);
    expect(nets.map((n) => n.name)).toEqual(golden.nets.map((n) => n.name));
    expect(entry.stats).toMatchObject({ sheets: 3, schematicFiles: 2, nets: 21, buses: 1 });
  });

  it("reports missing sheet files and the missing board instead of failing", async () => {
    const { report, files } = await buildBundle({ ...input, read: (file) => (file === "sub.kicad_sch" ? undefined : read(file)) });
    expect(report.hierarchy.map((issue) => issue.code)).toEqual(["missing-file", "missing-file"]);
    expect(report.warnings).toEqual(["mini.kicad_pcb not found; the project has no board view"]);
    expect(files.has("board.json")).toBe(false);
  });
});

describe("upsertProjectIndex", () => {
  it("replaces a project by id and keeps the list sorted", () => {
    const entry = (id: string, name = id): ProjectIndexEntry => ({ id, name, source: { kind: "directory", name: id }, stats: {} });
    const index = upsertProjectIndex(upsertProjectIndex(undefined, entry("zeta")), entry("alpha"));
    expect(upsertProjectIndex(index, entry("zeta", "Zeta 2")).projects.map((p) => [p.id, p.name])).toEqual([
      ["alpha", "alpha"],
      ["zeta", "Zeta 2"],
    ]);
  });
});
