/** @jest-environment node */
import { readFileSync } from "node:fs";
import path from "node:path";
import { checkBundleFile, netlistFromFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { goldenDifferences, readGolden } from "@/tools/schematics/lib/kicad/connectivity/__tests__/goldenNetlist";

const projects: { id: string; repository: string; commit: string; folder: string }[] = JSON.parse(readFileSync(path.join(process.cwd(), "scripts/schematics/projects.json"), "utf8")).projects;
const read = (...parts: string[]): unknown => JSON.parse(readFileSync(path.join(process.cwd(), "public/data/schematics", ...parts), "utf8"));

describe("committed project bundles", () => {
  it("cover every pinned project, imported from its pinned commit", () => {
    const index = checkBundleFile(read("index.json"), "index");
    expect(index.projects.map(({ id, source }) => ({ id, source }))).toEqual(
      projects.map(({ id, repository, commit, folder }) => ({ id, source: { kind: "git", repository, commit, path: folder } })),
    );
  });

  it.each(projects)("hold KiCad's netlist for $id", ({ id }) => {
    const netlist = netlistFromFile(checkBundleFile(read(id, "generated", "netlist.json"), "netlist"));
    expect(goldenDifferences(netlist.nets, readGolden(id))).toEqual([]);
  });
});
