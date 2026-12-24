/** @jest-environment node */
import { projectCandidates } from "@/tools/schematics/lib/kicad/bundle/projectCandidates";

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

describe("paths between sheets", () => {
  it("follows a sheet up and across folders, but never out of the top", () => {
    const [candidate] = projectCandidates(new Map([["repo/boards/main/main.kicad_pro", "{}"], ["repo/boards/shared/io.kicad_sch", "io"], ["top.kicad_sch", "top"]]));
    expect(candidate!.folder.read("../shared/io.kicad_sch")).toBe("io");
    expect(candidate!.folder.read("./../shared/./io.kicad_sch")).toBe("io");
    expect(candidate!.folder.read("../../../top.kicad_sch")).toBe("top");
    expect(candidate!.folder.read("../../../../top.kicad_sch")).toBeUndefined();
  });
});
