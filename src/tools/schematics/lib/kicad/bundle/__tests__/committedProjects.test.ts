/** @jest-environment node */
import { readFileSync } from "node:fs";
import path from "node:path";
import { checkBundleFile, netlistFromFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { goldenDifferences, readGolden } from "@/tools/schematics/lib/kicad/connectivity/__tests__/goldenNetlist";
import { HOSTED_DATA_DIR, readProjects } from "@/tools/schematics/lib/pinnedProjects";

const projects = readProjects();
const read = (...parts: string[]): unknown => JSON.parse(readFileSync(path.join(HOSTED_DATA_DIR, ...parts), "utf8"));

describe("committed project bundles", () => {
  it("cover every pinned project, imported from its pinned commit", () => {
    const index = checkBundleFile(read("index.json"), "index");
    expect(index.projects.map(({ id, source }) => ({ id, source }))).toEqual(
      projects.map(({ id, repository, commit, folder, license }) => ({ id, source: { kind: "git", repository, commit, path: folder, license } })),
    );
  });

  it.each(projects)("say in $id's own project file what the index says of where it came from, licence included", ({ id }) => {
    const index = checkBundleFile(read("index.json"), "index");
    const project = checkBundleFile(read(id, "generated", "project.json"), "project");
    expect(project.source).toEqual(index.projects.find((entry) => entry.id === id)?.source);
    expect(project.source).toMatchObject({ license: "MIT" });
  });

  it.each(projects)("hold KiCad's netlist for $id", ({ id }) => {
    const netlist = netlistFromFile(checkBundleFile(read(id, "generated", "netlist.json"), "netlist"));
    expect(goldenDifferences(netlist.nets, readGolden(id))).toEqual([]);
  });
});
