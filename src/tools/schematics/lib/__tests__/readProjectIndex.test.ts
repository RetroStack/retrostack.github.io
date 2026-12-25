/** @jest-environment node */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { readProjectIndex } from "@/tools/schematics/lib/readProjectIndex";

const dir = mkdtempSync(path.join(os.tmpdir(), "project-index-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("readProjectIndex", () => {
  it("lists no projects before the first import", () => {
    expect(readProjectIndex(path.join(dir, "missing.json")).projects).toEqual([]);
  });

  it("reads the imported projects", () => {
    const file = path.join(dir, "index.json");
    const project = { id: "demo", name: "Demo", source: { kind: "directory", name: "demo" }, stats: { sheets: 1 } };
    writeFileSync(file, JSON.stringify({ formatVersion: 1, kind: "index", projects: [project] }));
    expect(readProjectIndex(file).projects).toEqual([project]);
  });

  it("says how to rebuild an index written in another format, which is what a build or an import meets", () => {
    const file = path.join(dir, "old.json");
    writeFileSync(file, JSON.stringify({ formatVersion: 0, kind: "index", projects: [] }));

    expect(() => readProjectIndex(file)).toThrow("Unsupported bundle format 0; this viewer reads version 1. Run npm run schematics:import:all.");
  });
});
