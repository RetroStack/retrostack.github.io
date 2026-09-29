import {
  countActiveProjectFilters,
  createEmptyProjectFilters,
  filterAndSortProjects,
  filterProjects,
  hasActiveProjectFilters,
  sortProjects,
  type ProjectFilterState,
} from "@/tools/schematics/lib/library/filters";
import type { ProjectListItem } from "@/tools/schematics/lib/library/projectItems";

function item(overrides: Partial<ProjectListItem>): ProjectListItem {
  return {
    id: overrides.name ?? "x", name: "x", path: "/KiCad Projects/x.kicad.json", isPinned: false, isBuiltIn: true, createdAt: 1, updatedAt: 1,
    origin: "built-in", projectId: "x", projectName: "X", hasBoard: true, href: "/tools/schematics/x/", ...overrides,
  };
}

const REV_G = item({ name: "TRS-80 Model I Rev G", title: "TRS-80 Model I Rev G", projectName: "TRS80_Model_I_G_E1", revision: "E1C", source: { kind: "git", repository: "RetroStack/TRS-80-Model-I-G-E1", commit: "4f668f4", path: "KiCAD" }, stats: { parts: 230, nets: 373 }, createdAt: 10, updatedAt: 10 });
const XRX = item({ name: "XRX", title: "XRX", projectName: "XRX_Mod", revision: "III", source: { kind: "git", repository: "RetroStack/TRS-80-Model-I-XRX-III", commit: "abc", path: "KiCAD" }, stats: { parts: 40, nets: 90 }, createdAt: 20, updatedAt: 30 });
const MINE = item({ name: "My keyboard", title: "Keyboard", projectName: "kbd", origin: "imported", isBuiltIn: false, hasBoard: false, source: { kind: "directory", name: "kbd.zip" }, stats: { parts: 60, nets: 25 }, createdAt: 30, updatedAt: 20 });
const ALL = [REV_G, XRX, MINE];

const filters = (overrides: Partial<ProjectFilterState>): ProjectFilterState => ({ ...createEmptyProjectFilters(), ...overrides });
const names = (items: readonly ProjectListItem[]) => items.map((entry) => entry.name);

describe("searching the library", () => {
  it.each([
    ["the file name", "my key", ["My keyboard"]],
    ["the title block's title", "keyboard", ["My keyboard"]],
    ["the KiCad project name", "xrx_mod", ["XRX"]],
    ["the revision", "e1c", ["TRS-80 Model I Rev G"]],
    ["the repository", "model-i-xrx", ["XRX"]],
    ["the imported folder or zip", "kbd.zip", ["My keyboard"]],
  ])("finds a project by %s", (_what, query, expected) => {
    expect(names(filterProjects(ALL, filters({ searchQuery: query })))).toEqual(expected);
  });

  it("ignores case and surrounding space, and matches everything when empty", () => {
    expect(names(filterProjects(ALL, filters({ searchQuery: "  REV G " })))).toEqual(["TRS-80 Model I Rev G"]);
    expect(filterProjects(ALL, filters({ searchQuery: "   " }))).toHaveLength(3);
  });
});

describe("filtering the library", () => {
  it("by origin", () => {
    expect(names(filterProjects(ALL, filters({ originFilters: ["imported"] })))).toEqual(["My keyboard"]);
    expect(filterProjects(ALL, filters({ originFilters: ["built-in", "imported"] }))).toHaveLength(3);
  });

  it("by whether there is a board", () => {
    expect(names(filterProjects(ALL, filters({ boardFilters: ["schematic-only"] })))).toEqual(["My keyboard"]);
    expect(names(filterProjects(ALL, filters({ boardFilters: ["with-pcb"] })))).toEqual(["TRS-80 Model I Rev G", "XRX"]);
  });

  it("by pin", () => {
    const pinned = [item({ ...XRX, isPinned: true }), REV_G];
    expect(names(filterProjects(pinned, filters({ isPinnedFilters: ["pinned"] })))).toEqual(["XRX"]);
    expect(names(filterProjects(pinned, filters({ isPinnedFilters: ["not-pinned"] })))).toEqual(["TRS-80 Model I Rev G"]);
  });

  it("combines filters, and counts the dropdowns that are set", () => {
    const state = filters({ searchQuery: "rev", originFilters: ["built-in"], boardFilters: ["with-pcb"] });
    expect(names(filterProjects(ALL, state))).toEqual(["TRS-80 Model I Rev G"]);
    expect(countActiveProjectFilters(state)).toBe(2);
    expect(hasActiveProjectFilters(state)).toBe(true);
    expect(hasActiveProjectFilters(filters({ searchQuery: " " }))).toBe(false);
    expect(hasActiveProjectFilters(filters({ searchQuery: "x" }))).toBe(true);
  });
});

describe("sorting the library", () => {
  it.each([
    ["name", "asc", ["My keyboard", "TRS-80 Model I Rev G", "XRX"]],
    ["name", "desc", ["XRX", "TRS-80 Model I Rev G", "My keyboard"]],
    ["createdAt", "asc", ["TRS-80 Model I Rev G", "XRX", "My keyboard"]],
    ["updatedAt", "desc", ["XRX", "My keyboard", "TRS-80 Model I Rev G"]],
    ["parts", "desc", ["TRS-80 Model I Rev G", "My keyboard", "XRX"]],
    ["nets", "asc", ["My keyboard", "XRX", "TRS-80 Model I Rev G"]],
  ] as const)("by %s, %s", (field, direction, expected) => {
    expect(names(sortProjects(ALL, field, direction))).toEqual(expected);
  });

  it("keeps pinned projects first, whatever the order", () => {
    const pinned = item({ ...MINE, isPinned: true });
    expect(names(sortProjects([REV_G, XRX, pinned], "parts", "desc"))[0]).toBe("My keyboard");
    expect(names(sortProjects([REV_G, XRX, pinned], "name", "desc"))[0]).toBe("My keyboard");
  });

  it("counts a project whose size is unknown as empty, and breaks ties by name", () => {
    const unknown = item({ name: "Unknown", stats: undefined });
    const alsoUnknown = item({ name: "Also unknown", stats: undefined });
    expect(names(sortProjects([REV_G, unknown, alsoUnknown], "parts", "asc"))).toEqual(["Also unknown", "Unknown", "TRS-80 Model I Rev G"]);
  });

  it("orders numbers in names as numbers", () => {
    expect(names(sortProjects([item({ name: "Board 10" }), item({ name: "Board 9" })], "name", "asc"))).toEqual(["Board 9", "Board 10"]);
  });

  it("filters, then sorts", () => {
    expect(names(filterAndSortProjects(ALL, filters({ originFilters: ["built-in"] }), "name", "desc"))).toEqual(["XRX", "TRS-80 Model I Rev G"]);
  });
});
