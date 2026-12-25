import type { VfsNode } from "@/core/vfs/lib/types";
import type { ProjectIndexEntry, ProjectIndexFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { openHrefFor } from "@/core/vfs/lib/fileTypes";
import {
  findHostedProject,
  hostedProblemText,
  hostedProjectHref,
  hostedProjectSummaries,
  IMPORT_HINT,
  importedProjectHref,
  projectItems,
  projectStatsLine,
  SCHEMATICS_IMPORT_PATH,
  SCHEMATICS_PATH,
} from "@/tools/schematics/lib/library/projectItems";
import { importFacets, PROJECT_TYPE_ID } from "@/tools/schematics/lib/storage/projectFiles";

const REV_G: ProjectIndexEntry = {
  id: "trs80-model-i-g-e1",
  name: "TRS80_Model_I_G_E1",
  title: "TRS-80 Model I Rev G",
  revision: "E1C",
  source: { kind: "git", repository: "RetroStack/TRS-80-Model-I-G-E1", commit: "4f668f433abf0a06fecc2df054064d2e61a5aa2a", path: "KiCAD" },
  stats: { sheets: 21, parts: 230, nets: 373, footprints: 230, pads: 1604 },
};
const INDEX: ProjectIndexFile = { formatVersion: 1, kind: "index", projects: [REV_G] };

function node(overrides: Partial<VfsNode>): VfsNode {
  return {
    id: "n1", parentId: "p", kind: "file", name: "TRS-80 Model I Rev G.kicad.json", path: "/KiCad Projects/TRS-80 Model I Rev G.kicad.json",
    ext: "kicad.json", typeId: "kicad-project", toolId: "schematics", size: 100, createdAt: 1, updatedAt: 2, readOnly: true, locked: false,
    origin: "builtin", builtinKey: REV_G.id, builtinVersion: 1, isPinned: false, tags: [], facets: {},
    ...overrides,
  };
}

describe("projectItems", () => {
  it("describes a built-in from the hosted index and opens it at its own address", () => {
    const [item] = projectItems([node({})], INDEX);
    expect(item).toMatchObject({
      id: "n1", name: "TRS-80 Model I Rev G", origin: "built-in", isBuiltIn: true, projectId: REV_G.id, projectName: REV_G.name,
      title: REV_G.title, revision: "E1C", source: REV_G.source, stats: REV_G.stats, hasBoard: true, href: "/tools/schematics/trs80-model-i-g-e1/",
    });
  });

  it("describes an import from its facets and opens it by its file", () => {
    const imported = node({ id: "a b", origin: "user", readOnly: false, builtinKey: "", name: "My board.kicad.json", facets: importFacets({ ...REV_G, id: "my-board", source: { kind: "directory", name: "board.zip" }, stats: { sheets: 1, parts: 5, nets: 9, footprints: 0 } }) });
    const [item] = projectItems([imported], INDEX);
    expect(item).toMatchObject({ name: "My board", origin: "imported", isBuiltIn: false, projectId: "my-board", source: { kind: "directory", name: "board.zip" }, hasBoard: false, href: "/tools/schematics/view/?file=a%20b" });
    expect(item!.stats).toEqual({ sheets: 1, parts: 5, nets: 9, footprints: 0 });
  });

  it("lists a built-in project once, preferring the copy in the projects folder", () => {
    const moved = node({ id: "old", path: "/Boards/TRS-80 Model I Rev G.kicad.json" });
    const current = node({ id: "new" });
    expect(projectItems([moved, current], INDEX).map((item) => item.id)).toEqual(["new"]);
    expect(projectItems([current, moved], INDEX).map((item) => item.id)).toEqual(["new"]);
    // Without a copy in the folder, the first one stands.
    expect(projectItems([moved, node({ id: "other", path: "/Elsewhere/x.kicad.json" })], INDEX).map((item) => item.id)).toEqual(["old"]);
  });

  it("hides a built-in the hosted index no longer lists, once the index is known", () => {
    const gone = node({ id: "gone", builtinKey: "retired-board" });
    expect(projectItems([node({}), gone], INDEX).map((item) => item.id)).toEqual(["n1"]);
    // Until then every built-in is listed, without details.
    const unknown = projectItems([node({}), gone], undefined);
    expect(unknown.map((item) => item.id)).toEqual(["n1", "gone"]);
    expect(unknown[0]).toMatchObject({ projectId: REV_G.id, hasBoard: false });
    expect(unknown[0]!.stats).toBeUndefined();
  });

  it("carries the user's pin", () => {
    expect(projectItems([node({ isPinned: true })], INDEX)[0]!.isPinned).toBe(true);
  });

  it("carries the lock a file was given in Files, and says nothing of it otherwise", () => {
    expect(projectItems([node({ locked: true })], INDEX)[0]!.isLocked).toBe(true);
    expect("isLocked" in projectItems([node({ locked: false })], INDEX)[0]!).toBe(false);
  });
});

describe("projectStatsLine", () => {
  it("counts sheets, parts, nets and, with a board, footprints, in the singular where it is one", () => {
    expect(projectStatsLine({ stats: { sheets: 21, parts: 230, nets: 373, footprints: 230 }, hasBoard: true })).toBe("21 sheets · 230 parts · 373 nets · 230 footprints");
    expect(projectStatsLine({ stats: { sheets: 1, parts: 1, nets: 1, footprints: 1 }, hasBoard: true })).toBe("1 sheet · 1 part · 1 net · 1 footprint");
    expect(projectStatsLine({ stats: { sheets: 2, parts: 5, nets: 9, footprints: 0 }, hasBoard: false })).toBe("2 sheets · 5 parts · 9 nets");
  });

  it("says nothing while the counts are unknown", () => {
    expect(projectStatsLine({ stats: undefined, hasBoard: false })).toBeUndefined();
  });
});

describe("where the viewer's pages are", () => {
  it("spells the library and the import page as the site serves them", () => {
    expect(SCHEMATICS_PATH).toBe("/tools/schematics");
    expect(SCHEMATICS_IMPORT_PATH).toBe("/tools/schematics/import/");
  });

  it("opens a hosted project at its own address, with the trailing slash the static export serves", () => {
    expect(hostedProjectHref("trs80-model-i-g-e1")).toBe("/tools/schematics/trs80-model-i-g-e1/");
  });

  it("opens an imported project by its file, as Files does", () => {
    expect(importedProjectHref("node-7")).toBe("/tools/schematics/view/?file=node-7");
    expect(importedProjectHref("a b/c")).toBe("/tools/schematics/view/?file=a%20b%2Fc");
    expect(importedProjectHref("node-7")).toBe(openHrefFor({ id: "node-7", typeId: PROJECT_TYPE_ID }));
  });
});

describe("the hosted projects, for a page that lists them", () => {
  const titled: ProjectIndexEntry = {
    id: "trs80-model-i-g-e1",
    name: "TRS-80_Model_I_G_E1",
    title: "TRS-80 Model I Rev G",
    revision: "G",
    source: { kind: "git", repository: "RetroStack/TRS-80-Model-I-G-E1", commit: "4f668f433abf0a06fecc2df054064d2e61a5aa2a", path: "KiCAD" },
    stats: { sheets: 21, parts: 230, nets: 373, footprints: 230 },
  };
  const untitled: ProjectIndexEntry = { id: "mini", name: "mini", source: { kind: "directory", name: "mini" }, stats: { sheets: 1, parts: 2, nets: 3 } };
  const hosted: ProjectIndexFile = { formatVersion: 1, kind: "index", projects: [untitled, titled] };

  it("finds a hosted project by its id, and nothing for an id the index does not list", () => {
    expect(findHostedProject(hosted, "mini")).toBe(untitled);
    expect(findHostedProject(hosted, "trs80-model-i-g-e1")).toBe(titled);
    expect(findHostedProject(hosted, "MINI")).toBeUndefined();
  });

  it("summarises each hosted project for a page outside the viewer: title, revision, size and source", () => {
    const summaries = hostedProjectSummaries(hosted);

    expect([...summaries.keys()]).toEqual(["mini", "trs80-model-i-g-e1"]);
    expect(summaries.get("trs80-model-i-g-e1")).toEqual({
      id: "trs80-model-i-g-e1",
      title: "TRS-80 Model I Rev G",
      revision: "G",
      statsLine: "21 sheets · 230 parts · 373 nets · 230 footprints",
      source: {
        label: "RetroStack/TRS-80-Model-I-G-E1 @ 4f668f4",
        href: "https://github.com/RetroStack/TRS-80-Model-I-G-E1/tree/4f668f433abf0a06fecc2df054064d2e61a5aa2a/KiCAD",
      },
    });
    // No revision key at all for a project without one, and no footprints in the line of one without a board.
    expect(summaries.get("mini")).toEqual({ id: "mini", title: "mini", statsLine: "1 sheet · 2 parts · 3 nets", source: { label: "mini" } });
  });
});

// The page's notice and the agent's listing each wrote the sentence out.
describe("what is said when the hosted projects cannot be listed", () => {
  it("gives the cause once, and says the imports are unaffected", () => {
    expect(hostedProblemText("HTTP 503")).toBe("The hosted projects could not be listed (HTTP 503). Projects you imported are still here.");
  });
});

describe("the hint for importing", () => {
  it("names every kind of file the import page takes, a saved .kicad.json among them", () => {
    expect(IMPORT_HINT).toBe("Import a KiCad project from a .zip, a folder or a .kicad.json");
  });
});
