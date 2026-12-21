/** @jest-environment node */
import {
  checkHostedProjectId,
  checkProjectId,
  findProjectName,
  prepareBundleInput,
  projectIdFromName,
} from "@/tools/schematics/lib/kicad/bundle/prepareBundleInput";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";

describe("findProjectName", () => {
  it("names the project after its one .kicad_pro", () => {
    expect(findProjectName(["TRS80_Model_I_G_E1.kicad_pro", "TRS80_Model_I_G_E1.kicad_sch", "CPU.kicad_sch"])).toBe("TRS80_Model_I_G_E1");
  });

  it("refuses a folder with no project or with several, saying where", () => {
    expect(() => findProjectName(["a.kicad_sch"], "KiCAD/")).toThrow("Expected one .kicad_pro in KiCAD/, found 0");
    expect(() => findProjectName(["a.kicad_pro", "b.kicad_pro"])).toThrow("found 2");
  });
});

describe("project ids", () => {
  it("derives the id from the name as the committed bundles were", () => {
    expect(projectIdFromName("TRS80_Model_I_G_E1")).toBe("trs80-model-i-g-e1");
    expect(projectIdFromName("XRX_Mod")).toBe("xrx-mod");
    expect(projectIdFromName("__Odd  Name__")).toBe("odd-name");
  });

  it("accepts lowercase letters, digits and dashes only", () => {
    expect(checkProjectId("trs80-model-i-g-e1")).toBe("trs80-model-i-g-e1");
    expect(() => checkProjectId("")).toThrow();
    expect(() => checkProjectId("-lead")).toThrow();
    expect(() => checkProjectId("Upper")).toThrow("lowercase letters, digits and dashes");
  });

  it("keeps a hosted project off the tool's own routes", () => {
    expect(checkHostedProjectId("trs80-model-i-g-e1")).toBe("trs80-model-i-g-e1");
    expect(() => checkHostedProjectId("view")).toThrow("reserved");
    expect(() => checkHostedProjectId("import")).toThrow("reserved");
  });
});

describe("prepareBundleInput", () => {
  const folder = { names: ["mini.kicad_pro", "mini.kicad_sch"], read: (path: string) => (path === "mini.kicad_sch" ? "(kicad_sch)" : undefined) };

  it("derives the name and id, and supplies KiCad's default drawing sheet", () => {
    const input = prepareBundleInput(folder, { source: { kind: "directory", name: "upload.zip" } });
    expect(input).toMatchObject({ id: "mini", name: "mini", source: { kind: "directory", name: "upload.zip" }, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
    expect(input.read("mini.kicad_sch")).toBe("(kicad_sch)");
    expect(input.annotations).toBeUndefined();
  });

  it("takes an explicit id and the annotations to check", () => {
    const input = prepareBundleInput(folder, { source: { kind: "directory", name: "x" }, id: "pinned-id", annotations: "{}" });
    expect(input.id).toBe("pinned-id");
    expect(input.annotations).toBe("{}");
  });

  it("gives a project whose name has no ASCII letter or digit an id all the same", () => {
    // The id is the name in lowercase with dashes for everything else, which
    // for a name written in another script is nothing at all: the import
    // threw on the empty id.
    const named = (name: string) => ({ names: [`${name}.kicad_pro`, `${name}.kicad_sch`], read: () => undefined });

    expect(prepareBundleInput(named("プロジェクト"), { source: { kind: "directory", name: "x" } })).toMatchObject({ id: "project", name: "プロジェクト" });
    expect(prepareBundleInput(named("___"), { source: { kind: "directory", name: "x" } }).id).toBe("project");
  });

  it("takes the project's name when it is given one, in a folder that holds several projects", () => {
    const folder = { names: ["a.kicad_pro", "a.kicad_sch", "b.kicad_pro", "b.kicad_sch"], read: () => undefined };

    expect(prepareBundleInput(folder, { source: { kind: "directory", name: "x" }, name: "b" })).toMatchObject({ id: "b", name: "b" });
    // Without a name there is still no telling which one is meant.
    expect(() => prepareBundleInput(folder, { source: { kind: "directory", name: "x" } })).toThrow("found 2");
  });

  it("rejects an explicit id that is not an id", () => {
    expect(() => prepareBundleInput(folder, { source: { kind: "directory", name: "x" }, id: "Not An Id" })).toThrow();
  });
});
